import os from 'node:os';
import { readFile } from 'node:fs/promises';

export async function readOperatingSystem() {
  try {
    const content = await readFile('/etc/os-release', 'utf8');

    const match = content.match(/^PRETTY_NAME=(.+)$/m);

    if (match) {
      return match[1].replace(/^"|"$/g, '');
    }
  } catch {
    return `${os.type()} ${os.release()}`;
  }

  return `${os.type()} ${os.release()}`;
}

export async function collectSystem() {
  return {
    hostname: os.hostname(),
    platform: os.platform(),
    architecture: os.arch(),
    operatingSystem: await readOperatingSystem(),
    kernelVersion: os.release(),
    uptimeSeconds: Math.floor(os.uptime()),
  };
}

export function collectAgent() {
  const memory = process.memoryUsage();

  return {
    pid: process.pid,
    runtime: process.version,
    uptimeSeconds: Math.floor(process.uptime()),
    memory: {
      rssBytes: memory.rss,
      heapUsedBytes: memory.heapUsed,
      heapTotalBytes: memory.heapTotal,
    },
  };
}
