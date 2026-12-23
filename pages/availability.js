// Horarios libres en el navegador. Mismas reglas que services/availability.py:
// tests/test_demo.py compara los dos resultados.
const DAY = 86_400_000;
const BLOCK = 15;

export const toDate = (iso) => new Date(`${iso}T00:00:00Z`);
export const toIso = (date) => date.toISOString().slice(0, 10);
export const addDays = (iso, days) => toIso(new Date(+toDate(iso) + days * DAY));
export const weekday = (iso) => (toDate(iso).getUTCDay() + 6) % 7; // 0 = lunes
export const clock = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

// Fecha y minutos del día en la zona del salón, sin importar dónde esté el navegador.
export function localNow(data, instant = new Date()) {
  const text = instant.toLocaleString("sv-SE", { timeZone: data.timezone });
  const [hours, minutes, seconds] = text.slice(11).split(":").map(Number);
  return { day: text.slice(0, 10), minutes: hours * 60 + minutes + seconds / 60 };
}

const blocks = (start, length) =>
  Array.from({ length: Math.ceil(length / BLOCK) }, (_, index) => start + index * BLOCK);

// Map de día a Map de hora a profesionales libres.
export function findOpenings(data, bookings, service, people, now, days = data.windowDays) {
  const busy = new Set();
  for (const item of bookings.filter((booking) => !booking.cancelled))
    blocks(item.start, item.minutes).forEach((at) => busy.add(`${item.professional} ${item.day} ${at}`));

  const openings = new Map();
  for (let offset = 0; offset <= Math.min(days, data.windowDays); offset += 1) {
    const day = addDays(now.day, offset);
    if (data.closedDays.includes(day.slice(5))) continue;
    const earliest = now.minutes + data.noticeMinutes - offset * 1440;
    const times = new Map();
    for (const person of people) {
      const [opens, closes] = person.shifts[weekday(day)] ?? [0, 0];
      for (let start = opens; start + service.minutes <= closes; start += data.stepMinutes) {
        if (start < earliest) continue;
        if (blocks(start, service.minutes).some((at) => busy.has(`${person.slug} ${day} ${at}`))) continue;
        times.set(start, [...(times.get(start) ?? []), person]);
      }
    }
    if (times.size) openings.set(day, new Map([...times].sort(([a], [b]) => a - b)));
  }
  return openings;
}
