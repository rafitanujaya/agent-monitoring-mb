import os from 'node:os';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import { roundNumber } from '../utils/metrics.js';

export function parseNetworkStats(content) {
  const interfaces = new Map();

  for (const line of content.split('\n')) {
    const separator = line.indexOf(':');

    if (separator === -1) {
      continue;
    }

    const name = line.slice(0, separator).trim();
    const values = line
      .slice(separator + 1)
      .trim()
      .split(/\s+/)
      .map(Number);

    if (values.length < 16 || values.some((value) => !Number.isFinite(value) || value < 0)) {
      continue;
    }

    interfaces.set(name, {
      receiveBytes: values[0],
      transmitBytes: values[8],
    });
  }

  return interfaces;
}

export async function readNetworkStats() {
  const content = await readFile('/proc/net/dev', 'utf8');

  return parseNetworkStats(content);
}

export function resolveNetworkInterface(interfaces, configured = 'auto') {
  if (configured !== 'auto') {
    if (!interfaces.has(configured)) {
      throw new Error(`Network interface not found: ${configured}`);
    }

    return configured;
  }

  const addresses = os.networkInterfaces();

  for (const name of interfaces.keys()) {
    const entries = addresses[name] ?? [];

    if (entries.some((entry) => !entry.internal && entry.family === 'IPv4')) {
      return name;
    }
  }

  for (const name of interfaces.keys()) {
    const entries = addresses[name] ?? [];

    if (entries.some((entry) => !entry.internal)) {
      return name;
    }
  }

  throw new Error('No suitable network interface found');
}

export function calculateNetworkRate(previous, current, elapsedSeconds) {
  if (elapsedSeconds <= 0 || !Number.isFinite(elapsedSeconds)) {
    return {
      receiveBytesPerSecond: null,
      transmitBytesPerSecond: null,
    };
  }

  const receiveDelta = current.receiveBytes - previous.receiveBytes;
  const transmitDelta = current.transmitBytes - previous.transmitBytes;

  return {
    receiveBytesPerSecond: receiveDelta >= 0 ? roundNumber(receiveDelta / elapsedSeconds) : null,

    transmitBytesPerSecond: transmitDelta >= 0 ? roundNumber(transmitDelta / elapsedSeconds) : null,
  };
}

export async function collectNetwork(configured = 'auto', sampleDuration = 1000) {
  const previousStats = await readNetworkStats();
  const name = resolveNetworkInterface(previousStats, configured);

  const previous = previousStats.get(name);
  const startedAt = performance.now();

  await delay(sampleDuration);

  const currentStats = await readNetworkStats();
  const elapsedSeconds = (performance.now() - startedAt) / 1000;

  const current = currentStats.get(name);

  if (!current) {
    throw new Error(`Network interface disappeared: ${name}`);
  }

  return {
    interface: name,
    receiveTotalBytes: current.receiveBytes,
    transmitTotalBytes: current.transmitBytes,
    ...calculateNetworkRate(previous, current, elapsedSeconds),
  };
}
