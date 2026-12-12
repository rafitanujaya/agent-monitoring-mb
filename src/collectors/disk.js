import { statfs } from 'node:fs/promises';
import { calculatePercentage } from '../utils/metrics.js';

export async function collectDisk(path = '/') {
  const stats = await statfs(path);

  const totalBytes = stats.blocks * stats.bsize;
  const freeBytes = stats.bfree * stats.bsize;
  const availableBytes = stats.bavail * stats.bsize;

  const usedBytes = totalBytes - freeBytes;
  const reservedBytes = freeBytes - availableBytes;

  return {
    path,
    totalBytes,
    freeBytes,
    availableBytes,
    usedBytes,
    reservedBytes,
    usagePercent: calculatePercentage(usedBytes, usedBytes + availableBytes),
  };
}
