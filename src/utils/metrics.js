export function roundNumber(value, precision = 2) {
  const multiplier = 10 ** precision;

  return Math.round(value * multiplier) / multiplier;
}

export function calculatePercentage(used, total) {
  if (total <= 0) {
    return 0;
  }

  return roundNumber((used / total) * 100);
}
