// Fictional spokes and capacity in Gbit/s. Coordinates belong to the schematic.
export const routes = [
  { name: "Treriksröset", x: 352, y: 58, capacity: 40, base: 22 },
  { name: "Västerås", x: 193, y: 104, capacity: 20, base: 8 },
  { name: "Örebro", x: 76, y: 170, capacity: 20, base: 10 },
  { name: "Nyköping", x: 251, y: 247, capacity: 10, base: 6 },
  { name: "Linköping", x: 104, y: 305, capacity: 20, base: 12 },
  { name: "Visby", x: 465, y: 302, capacity: 10, base: 14 },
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
