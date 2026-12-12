import { readFile } from 'node:fs/promises';
import { calculatePercentage } from '../utils/metrics.js';

export function parseMeminfo(content) {
  const metrics = {};

  for (const line of content.split('\n')) {
    const match = line.match(/^(\w+):\s+(\d+)\s+kB$/);

    if (!match) {
      continue;
    }

    const [, key, value] = match;

    metrics[key] = Number(value) * 1024;
  }

  return metrics;
}

export async function collectMemory() {
  const content = await readFile('/proc/meminfo', 'utf8');
  const metrics = parseMeminfo(content);

  const required = ['MemTotal', 'MemAvailable', 'SwapTotal', 'SwapFree'];

  for (const key of required) {
    if (!Number.isFinite(metrics[key])) {
      throw new Error(`Missing memory metric: ${key}`);
    }
  }

  const memoryTotal = metrics.MemTotal;
  const memoryAvailable = metrics.MemAvailable;
  const memoryUsed = memoryTotal - memoryAvailable;

  const swapTotal = metrics.SwapTotal;
  const swapFree = metrics.SwapFree;
  const swapUsed = swapTotal - swapFree;

  return {
    memory: {
      totalBytes: memoryTotal,
      availableBytes: memoryAvailable,
      usedBytes: memoryUsed,
      usagePercent: calculatePercentage(memoryUsed, memoryTotal),
    },
    swap: {
      enabled: swapTotal > 0,
      totalBytes: swapTotal,
      freeBytes: swapFree,
      usedBytes: swapUsed,
      usagePercent: calculatePercentage(swapUsed, swapTotal),
    },
  };
}
