// Illustrative links. Atlas coordinates and label anchors use the dashboard projection.
export const routes = [
  { name: "Kiruna", x: 397, y: 71, lx: 485, ly: 71, capacity: 40, base: 22 },
  { name: "Västerås", x: 344, y: 349, lx: 460, ly: 310, capacity: 20, base: 8 },
  { name: "Örebro", x: 333, y: 352, lx: 209, ly: 309, capacity: 20, base: 10 },
  { name: "Nyköping", x: 350, y: 371, lx: 479, ly: 366, capacity: 10, base: 6 },
  {
    name: "Linköping",
    x: 329,
    y: 381,
    lx: 191,
    ly: 376,
    capacity: 20,
    base: 12,
  },
  { name: "Visby", x: 369, y: 402, lx: 467, ly: 423, capacity: 10, base: 14 },
];

export const onset = 30;
export const recovery = 46;
export const end = 60;
export function clock(minute: number) {
  return minute === 60 ? "10:00" : "09:" + String(minute).padStart(2, "0");
}

export function sample(index: number, minute: number) {
  const { base, capacity } = routes[index];
  const surge = index === 0 && minute >= onset && minute < recovery;
  const wave = Math.sin(minute * 1.7 + index) + Math.cos(minute * 0.68 - index);
  const latency = Math.round(base + (surge ? 36 + wave * 6 : wave));
  const loss = surge ? +(2.8 + wave * 0.6).toFixed(1) : 0;
  const load = Math.round(
    surge ? 94 + wave * 2 : 48 + 14 * Math.sin(minute / 7 + index) + 6 * wave,
  );
  return {
    latency,
    loss,
    load,
    traffic: (capacity * load) / 100,
    degraded: loss >= 1 || latency >= 30,
  };
}
