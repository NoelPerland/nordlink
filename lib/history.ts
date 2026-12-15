// The SVG spans 500 units with 8 units reserved at each end for point markers.
export function historyPositions(data: { date: string }[]) {
  if (!data.length) return [];
  const first = Date.parse(data[0].date);
  const span = Date.parse(data[data.length - 1].date) - first;
  return data.map(({ date }) =>
    span ? 8 + ((Date.parse(date) - first) / span) * 484 : 250,
  );
}

export function nearestReading(positions: number[], fraction: number) {
  const x = fraction * 500;
  return positions.reduce(
    (best, point, index) =>
      Math.abs(point - x) < Math.abs(positions[best] - x) ? index : best,
    0,
  );
}
