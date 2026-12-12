import os from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { calculatePercentage, roundNumber } from '../utils/metrics.js';

export function readCpuTimes() {
  return os.cpus().reduce(
    (result, cpu) => {
      const { user, nice, sys, idle, irq } = cpu.times;

      result.idle += idle;
      result.total += user + nice + sys + idle + irq;

      return result;
    },
    {
      idle: 0,
      total: 0,
    },
  );
}

export function calculateCpuUsage(previous, current) {
  const idleDelta = current.idle - previous.idle;
  const totalDelta = current.total - previous.total;

  if (totalDelta <= 0 || idleDelta < 0 || idleDelta > totalDelta) {
    return null;
  }

  return calculatePercentage(totalDelta - idleDelta, totalDelta);
}

export async function collectCpu(sampleDuration = 1000) {
  const previous = readCpuTimes();

  await delay(sampleDuration);

  const current = readCpuTimes();
  const cpus = os.cpus();
  const loadAverage = os.loadavg();

  return {
    model: cpus[0]?.model ?? 'Unknown',
    cores: cpus.length,
    usagePercent: calculateCpuUsage(previous, current),
    loadAverage: {
      oneMinute: roundNumber(loadAverage[0]),
      fiveMinutes: roundNumber(loadAverage[1]),
      fifteenMinutes: roundNumber(loadAverage[2]),
    },
  };
}
