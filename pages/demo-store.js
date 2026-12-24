import initialData from "./data.js";

const CATALOG_KEY = "nacar-admin-catalog";
const BOOKINGS_KEY = "nacar-reservas";
const STATUSES = new Set(["pendiente", "confirmado", "atendido", "cancelado", "ausente"]);
const validToneColor = (value) =>
  /^#[\da-f]{6}$/i.test(value)
  || /^oklch\(\s*\d+(?:\.\d+)?%\s+[\d.]+\s+[\d.]+\s*\)$/i.test(value);

export function getCatalog() {
  const saved = localStorage.getItem(CATALOG_KEY);
  const data = saved ? JSON.parse(saved) : initialData;
  if (data.version !== undefined && data.version !== 1) {
    throw new Error("Los datos de la demo tienen una versión que no se reconoce. Restablecé la demo.");
  }
  if (!Array.isArray(data.services) || !Array.isArray(data.professionals) || !data.tones) {
    throw new Error("No se pudieron leer los datos del catálogo de la demo.");
  }
  const serviceMap = new Map(data.services.map((service) => [service.slug, service]));
  const professionalMap = new Map(data.professionals.map((person) => [person.slug, person]));
  const baseServices = new Set(initialData.services.map((service) => service.slug));
  const baseProfessionals = new Set(initialData.professionals.map((person) => person.slug));
  const baseTones = new Set(Object.keys(initialData.tones));
  const tones = Object.fromEntries(
    Object.entries(initialData.tones).map(([slug, tone]) => [
      slug,
      { active: true, ...tone, ...data.tones[slug] },
    ]),
  );
  Object.entries(data.tones)
    .filter(([slug]) => !baseTones.has(slug))
    .forEach(([slug, tone]) => {
      tones[slug] = { active: true, ...tone };
    });
  const catalog = {
    ...initialData,
    ...data,
    services: [
      ...initialData.services.map((service) => ({
        active: true,
        ...service,
        ...serviceMap.get(service.slug),
      })),
      ...data.services
        .filter((service) => !baseServices.has(service.slug))
        .map((service, index) => ({
          active: true,
          ...service,
          position: service.position ?? initialData.services.length + index,
        })),
    ],
    professionals: [
      ...initialData.professionals.map((person) => ({
        active: true,
        ...person,
        ...professionalMap.get(person.slug),
      })),
      ...data.professionals
        .filter((person) => !baseProfessionals.has(person.slug))
        .map((person, index) => ({
          active: true,
          ...person,
          position: person.position ?? initialData.professionals.length + index,
        })),
    ],
    tones,
  };
  if (Object.values(catalog.tones).some((tone) => !validToneColor(tone.color))) {
    throw new Error("El catálogo contiene un color inválido. Corregilo o restaurá la demo.");
  }
  return catalog;
}

export function saveCatalog(data) {
  localStorage.setItem(
    CATALOG_KEY,
    JSON.stringify({
      version: 1,
      services: data.services,
      professionals: data.professionals,
      tones: data.tones,
    }),
  );
}

export function getBookings() {
  const saved = localStorage.getItem(BOOKINGS_KEY);
  const bookings = saved ? JSON.parse(saved) : [];
  if (!Array.isArray(bookings)) {
    throw new Error("No se pudieron leer los turnos de la demo.");
  }
  return bookings.map((booking) => {
    const status = STATUSES.has(booking.status)
      ? booking.status
      : booking.cancelled
        ? "cancelado"
        : "confirmado";
    return { ...booking, status, cancelled: status === "cancelado" };
  });
}

export function saveBookings(bookings) {
  localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));
}

export function clearDemoStore() {
  localStorage.removeItem(CATALOG_KEY);
  localStorage.removeItem(BOOKINGS_KEY);
}
