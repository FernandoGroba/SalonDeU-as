import { addDays, clock, localNow, weekday } from "./availability.js";
import initialData from "./data.js";
import { clearDemoStore, getBookings, getCatalog, saveBookings, saveCatalog } from "./demo-store.js";

const STATUS_LABELS = {
  pendiente: "Pendiente",
  confirmado: "Confirmado",
  atendido: "Atendido",
  cancelado: "Cancelado",
  ausente: "Ausente",
};
const NEXT_STATUS = {
  pendiente: ["confirmado", "cancelado"],
  confirmado: ["atendido", "cancelado", "ausente"],
  atendido: [],
  cancelado: [],
  ausente: [],
};
const TITLES = {
  overview: ["Resumen", "La actividad de la agenda en un vistazo."],
  bookings: ["Turnos", "Revisá la agenda y actualizá el estado de cada reserva."],
  services: ["Servicios", "Administrá la carta, los precios y quién puede atender cada servicio."],
  professionals: ["Profesionales", "Administrá el equipo, sus servicios y horarios."],
  tones: ["Tonos", "Mantené el muestrario de esmaltes de la demo."],
};

const root = document.querySelector(".admin");
const feedback = root.querySelector("[data-feedback]");
const errorBox = root.querySelector("[data-error]");
const dialog = root.querySelector("[data-reset-dialog]");
let catalog;
let bookings;
let feedbackTimer;

const escapeHTML = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
  );
const slugify = (value) =>
  value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const currency = (amount) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
const duration = (minutes) =>
  minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
const bookingDate = (day) =>
  new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${day}T12:00:00Z`));
const fullDate = (day) =>
  new Intl.DateTimeFormat("es-AR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${day}T12:00:00Z`));
const fullDay = () => localNow(initialData).day;
const isInPeriod = (day, start, end = fullDay()) => day >= start && day <= end;
const announceError = (message) => {
  feedback.hidden = true;
  errorBox.textContent = message;
  errorBox.hidden = false;
};
const announce = (message) => {
  errorBox.hidden = true;
  feedback.textContent = message;
  feedback.hidden = false;
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => {
    feedback.hidden = true;
  }, 4500);
};
const stateTag = (status) =>
  `<span class="admin-status admin-status--${status}">${STATUS_LABELS[status] ?? "Sin estado"}</span>`;

try {
  catalog = getCatalog();
  bookings = getBookings();
} catch (error) {
  announceError(`No se pudo abrir la demo: ${error.message}`);
  root.querySelectorAll("button").forEach((button) => {
    button.disabled = true;
  });
}

function showScreen(name) {
  root.querySelectorAll("[data-view]").forEach((view) => {
    view.hidden = view.dataset.view !== name;
  });
  root.querySelectorAll("[data-screen]").forEach((button) => {
    if (button.dataset.screen === name) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  const [title, description] = TITLES[name] ?? TITLES.overview;
  root.querySelector("[data-page-title]").textContent = title;
  root.querySelector("[data-page-description]").textContent = description;
  root.querySelector("[data-period-wrap]").hidden = name !== "overview";
  root.querySelector("#admin-main").focus({ preventScroll: true });
}

function periodStart() {
  const value = root.querySelector("[data-period]").value;
  const today = fullDay();
  if (value === "month") return `${today.slice(0, 7)}-01`;
  return addDays(today, 1 - Number(value));
}

function serviceName(slug) {
  return catalog.services.find((service) => service.slug === slug)?.name ?? slug ?? "Servicio";
}

function professionalName(slug) {
  return catalog.professionals.find((person) => person.slug === slug)?.name ?? slug ?? "Profesional";
}

function bookingServiceName(booking) {
  return booking.serviceName ?? serviceName(booking.service);
}

function bookingProfessionalName(booking) {
  return booking.professionalName ?? professionalName(booking.professional);
}

function appointmentStarted(booking) {
  const now = localNow(initialData);
  return booking.day < now.day || (booking.day === now.day && booking.start <= now.minutes);
}

function canChangeStatus(booking, nextStatus) {
  if (!NEXT_STATUS[booking.status]?.includes(nextStatus)) return false;
  if (nextStatus === "cancelado" && appointmentStarted(booking)) return false;
  if (["atendido", "ausente"].includes(nextStatus) && !appointmentStarted(booking)) return false;
  return true;
}

function renderStats() {
  const today = fullDay();
  const start = periodStart();
  const periodBookings = bookings.filter((booking) => isInPeriod(booking.day, start));
  const counts = {
    pendiente: bookings.filter((booking) => booking.status === "pendiente").length,
    confirmado: bookings.filter(
      (booking) => booking.status === "confirmado" && booking.day >= today,
    ).length,
    atendido: periodBookings.filter((booking) => booking.status === "atendido").length,
    cancelado: periodBookings.filter((booking) => booking.status === "cancelado").length,
    ausente: periodBookings.filter((booking) => booking.status === "ausente").length,
  };
  const stats = [
    ["Pendientes", counts.pendiente],
    ["Confirmados próximos", counts.confirmado],
    ["Atendidos en el período", counts.atendido],
    ["Cancelados en el período", counts.cancelado],
    ["Ausentes en el período", counts.ausente],
    ["Profesionales activos", catalog.professionals.filter((person) => person.active).length],
  ];
  root.querySelector("[data-stats]").innerHTML = stats
    .map(
      ([label, value]) => `
        <article class="admin-stat">
          <span class="admin-stat__label">${label}</span>
          <strong class="admin-stat__value">${value}</strong>
        </article>`,
    )
    .join("");
}

function renderRanking() {
  const start = periodStart();
  const counts = new Map(
    catalog.services.filter((service) => service.active).map((service) => [service.slug, 0]),
  );
  bookings
    .filter((booking) => booking.status !== "cancelado" && isInPeriod(booking.day, start))
    .forEach((booking) => {
      if (counts.has(booking.service)) counts.set(booking.service, counts.get(booking.service) + 1);
    });
  const ranked = catalog.services
    .filter((service) => service.active)
    .map((service) => ({ service, count: counts.get(service.slug) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.service.name.localeCompare(b.service.name, "es"));
  const target = root.querySelector("[data-ranking]");
  if (!ranked.length) {
    target.innerHTML = '<p class="admin-empty">No hay servicios activos para comparar.</p>';
    return;
  }
  const total = ranked.reduce((sum, item) => sum + item.count, 0);
  if (!total) {
    target.innerHTML = `
      <div class="admin-empty">
        <p>Todavía no hay reservas en este período.</p>
        <button class="admin-action" type="button" data-seed-bookings>Cargar turnos ficticios</button>
      </div>`;
    return;
  }
  const max = Math.max(1, ranked[0].count);
  const least = [...ranked].reverse()[0];
  target.innerHTML = `
    <ol class="admin-ranking-list">
      ${ranked.slice(0, 5).map(({ service, count }) => `
        <li class="admin-ranking-item">
          <span class="admin-ranking-item__name">${escapeHTML(service.name)}</span>
          <span class="admin-ranking-item__track" aria-hidden="true">
            <span class="admin-ranking-item__bar" style="width:${Math.round((count / max) * 100)}%"></span>
          </span>
          <strong class="admin-ranking-item__count">${count}</strong>
        </li>`).join("")}
    </ol>
    <div class="admin-ranking-extremes">
      <p>Más reservado<strong>${escapeHTML(ranked[0].service.name)} · ${ranked[0].count}</strong></p>
      <p>Menos reservado<strong>${escapeHTML(least.service.name)} · ${least.count}</strong></p>
    </div>`;
}

function renderUpcoming() {
  const today = fullDay();
  const upcoming = bookings
    .filter(
      (booking) =>
        booking.day >= today && ["pendiente", "confirmado"].includes(booking.status),
    )
    .sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start)
    .slice(0, 5);
  const target = root.querySelector("[data-upcoming]");
  if (!upcoming.length) {
    target.innerHTML = `
      <div class="admin-empty">
        <p>No hay próximos turnos para mostrar.</p>
        <button class="admin-action" type="button" data-seed-bookings>Cargar turnos ficticios</button>
      </div>`;
    return;
  }
  target.innerHTML = `
    <ul class="admin-upcoming-list">
      ${upcoming.map((booking) => `
        <li class="admin-upcoming-item">
          <time datetime="${booking.day}T${clock(booking.start)}">${clock(booking.start)}</time>
          <span class="admin-upcoming-item__details">
            <strong>${escapeHTML(booking.customerName || "Clienta de prueba")}</strong>
            <span>${escapeHTML(bookingServiceName(booking))} · ${escapeHTML(bookingProfessionalName(booking))} · ${escapeHTML(bookingDate(booking.day))}</span>
          </span>
          ${stateTag(booking.status)}
        </li>`).join("")}
    </ul>`;
}

function renderOverview() {
  renderStats();
  renderRanking();
  renderUpcoming();
}

function renderBookings(filter = root.querySelector("[data-booking-search]").value) {
  const target = root.querySelector("[data-bookings]");
  const query = filter.trim().toLocaleLowerCase("es");
  const ordered = [...bookings].sort(
    (a, b) => b.day.localeCompare(a.day) || b.start - a.start,
  );
  const filtered = ordered.filter((booking) =>
    [
      booking.customerName,
      booking.email,
      bookingServiceName(booking),
      bookingProfessionalName(booking),
      STATUS_LABELS[booking.status],
    ]
      .join(" ")
      .toLocaleLowerCase("es")
      .includes(query),
  );
  if (!filtered.length) {
    target.innerHTML = `
      <div class="admin-empty">
        <h3>${bookings.length ? "No encontramos turnos con esa búsqueda." : "Todavía no hay turnos."}</h3>
        ${bookings.length ? "" : '<button class="admin-action" type="button" data-seed-bookings>Cargar turnos ficticios</button>'}
      </div>`;
    return;
  }
  target.innerHTML = `
    <table class="admin-table">
      <thead><tr>
        <th scope="col">Fecha y hora</th><th scope="col">Clienta</th><th scope="col">Servicio</th>
        <th scope="col">Profesional</th><th scope="col">Estado</th><th scope="col">Cambiar estado</th>
      </tr></thead>
      <tbody>
      ${filtered.map((booking) => {
        const next = (NEXT_STATUS[booking.status] ?? []).filter((status) =>
          canChangeStatus(booking, status),
        );
        return `<tr>
          <td><strong>${escapeHTML(bookingDate(booking.day))}</strong><br>${clock(booking.start)}</td>
          <td><strong>${escapeHTML(booking.customerName || "Clienta de prueba")}</strong><br>${escapeHTML(booking.email || "Datos ficticios")}</td>
          <td>${escapeHTML(bookingServiceName(booking))}</td>
          <td>${escapeHTML(bookingProfessionalName(booking))}</td>
          <td>${stateTag(booking.status)}</td>
          <td>${next.length
            ? `<label><span class="visually-hidden">Cambiar estado de ${escapeHTML(booking.customerName || "la reserva")}</span>
                <select class="admin-inline-select" data-booking-status="${escapeHTML(booking.code)}">
                  <option value="">Cambiar…</option>
                  ${next.map((status) => `<option value="${status}">${STATUS_LABELS[status]}</option>`).join("")}
                </select></label>`
            : '<span aria-label="Estado final">—</span>'}</td>
        </tr>`;
      }).join("")}
      </tbody>
    </table>`;
}

function renderServices() {
  const target = root.querySelector("[data-services]");
  if (!catalog.services.length) {
    target.innerHTML = '<p class="admin-empty">Todavía no hay servicios en la carta.</p>';
    return;
  }
  const ordered = [...catalog.services].sort((a, b) => a.position - b.position);
  target.innerHTML = `
    <table class="admin-table">
      <thead><tr><th scope="col">Servicio</th><th scope="col">Categoría</th><th scope="col">Duración</th>
      <th scope="col">Precio</th><th scope="col">Profesionales</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
      <tbody>${ordered.map((service) => `
        <tr>
          <td><strong>${escapeHTML(service.name)}</strong></td>
          <td>${escapeHTML(service.category)}</td>
          <td>${duration(service.minutes)}</td>
          <td>${currency(service.priceAmount)}</td>
          <td>${service.professionals.map(professionalName).map(escapeHTML).join(", ") || "Sin asignar"}</td>
          <td>${service.active ? "Activo" : "Archivado"}</td>
          <td><div class="admin-table__actions">
            <button class="admin-action" type="button" data-edit="service" data-key="${escapeHTML(service.slug)}">Editar</button>
            <button class="admin-action" type="button" data-toggle="service" data-key="${escapeHTML(service.slug)}">${service.active ? "Archivar" : "Reactivar"}</button>
          </div></td>
        </tr>`).join("")}</tbody>
    </table>`;
}

function renderProfessionals() {
  const target = root.querySelector("[data-professionals]");
  if (!catalog.professionals.length) {
    target.innerHTML = '<p class="admin-empty">Todavía no hay profesionales en el equipo.</p>';
    return;
  }
  const ordered = [...catalog.professionals].sort((a, b) => a.position - b.position);
  target.innerHTML = `
    <table class="admin-table">
      <thead><tr><th scope="col">Profesional</th><th scope="col">Servicios</th><th scope="col">Horarios</th>
      <th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
      <tbody>${ordered.map((person) => {
        const offered = catalog.services.filter((service) => service.professionals.includes(person.slug));
        const shifts = Object.entries(person.shifts)
          .map(([day, times]) => `${initialData.weekdays[Number(day)]} ${clock(times[0])}–${clock(times[1])}`)
          .join(", ");
        return `<tr>
          <td><strong>${escapeHTML(person.name)}</strong><br>${escapeHTML(person.specialty)}</td>
          <td>${offered.map((service) => service.name).map(escapeHTML).join(", ") || "Sin servicios"}</td>
          <td>${escapeHTML(shifts || "Sin horarios")}</td>
          <td>${person.active ? "Activa" : "Archivada"}</td>
          <td><div class="admin-table__actions">
            <button class="admin-action" type="button" data-edit="professional" data-key="${escapeHTML(person.slug)}">Editar</button>
            <button class="admin-action" type="button" data-toggle="professional" data-key="${escapeHTML(person.slug)}">${person.active ? "Archivar" : "Reactivar"}</button>
          </div></td>
        </tr>`;
      }).join("")}</tbody>
    </table>`;
}

function renderTones() {
  const target = root.querySelector("[data-tones]");
  const tones = Object.entries(catalog.tones);
  if (!tones.length) {
    target.innerHTML = '<p class="admin-empty">Todavía no hay tonos en el muestrario.</p>';
    return;
  }
  target.innerHTML = tones.map(([slug, tone]) => `
    <article class="admin-tone">
      <span class="admin-tone__swatch" style="background-color:${escapeHTML(tone.color)}" aria-hidden="true"></span>
      <span class="admin-tone__details">
        <strong>${escapeHTML(tone.name)}${tone.active ? "" : " · Archivado"}</strong>
        <span>${escapeHTML(tone.family)}</span>
      </span>
      <span class="admin-table__actions">
        <button class="admin-action" type="button" data-edit="tone" data-key="${escapeHTML(slug)}">Editar</button>
        <button class="admin-action" type="button" data-toggle="tone" data-key="${escapeHTML(slug)}">${tone.active ? "Archivar" : "Reactivar"}</button>
      </span>
    </article>`).join("");
}

function renderAll() {
  renderOverview();
  renderBookings();
  renderServices();
  renderProfessionals();
  renderTones();
}

function field(name, label, value = "", type = "text", options = {}) {
  const wide = options.wide ? " admin-field--wide" : "";
  const input = type === "textarea"
    ? `<textarea id="${name}" name="${name}" ${options.required ? "required" : ""}>${escapeHTML(value)}</textarea>`
    : `<input id="${name}" name="${name}" type="${type}" value="${escapeHTML(value)}" ${options.required ? "required" : ""} ${options.attrs ?? ""}>`;
  return `<label class="admin-field${wide}" for="${name}"><span>${label}</span>${input}${options.help ? `<small>${options.help}</small>` : ""}</label>`;
}

function checkbox(name, label, checked = false, value = "true") {
  return `<label class="admin-check"><input type="checkbox" name="${name}" value="${escapeHTML(value)}"${checked ? " checked" : ""}>${label}</label>`;
}

function actionButtons(title, submit = "Guardar cambios") {
  return `<div class="admin-form-actions">
    <button class="btn btn--primary" type="submit">${submit}</button>
    <button class="btn btn--quiet" type="button" data-cancel-form>Cancelar</button>
  </div>
  <p class="admin-form-error" role="alert" data-form-error hidden></p>`;
}

function renderServiceForm(service = null) {
  const target = root.querySelector("[data-service-form]");
  const pros = catalog.professionals.filter((person) => person.active);
  if (service && !service.active) {
    announceError("Reactivá el servicio antes de editarlo.");
    return;
  }
  target.innerHTML = `
    <form class="admin-form" data-form="service" data-editing="${escapeHTML(service?.slug ?? "")}">
      <h3>${service ? "Editar servicio" : "Nuevo servicio"}</h3>
      <div class="admin-form-grid">
        ${field("service-name", "Nombre", service?.name ?? "", "text", { required: true })}
        ${field("service-category", "Categoría", service?.category ?? "", "text", { required: true })}
        ${field("service-description", "Descripción", service?.description ?? "", "textarea", { required: true, wide: true })}
        ${field("service-duration", "Duración en minutos", service?.minutes ?? 60, "number", { required: true, attrs: 'min="15" max="720" step="15"' })}
        ${field("service-price", "Precio en pesos", service?.priceAmount ?? "", "number", { required: true, attrs: 'min="1" step="1"' })}
        ${field("service-position", "Orden en la carta", service ? service.position + 1 : catalog.services.length + 1, "number", { required: true, attrs: 'min="1" step="1"' })}
        <fieldset class="admin-field admin-field--wide">
          <legend>Profesionales que ofrecen este servicio</legend>
          <div class="admin-check-list">
            ${pros.map((person) => checkbox(
              "service-professionals",
              escapeHTML(person.name),
              service?.professionals.includes(person.slug) ?? false,
              person.slug,
            )).join("") || "<p>No hay profesionales activos. Agregá o reactivá una profesional primero.</p>"}
          </div>
        </fieldset>
        <div class="admin-field">${checkbox("service-active", "Disponible para nuevas reservas", service?.active ?? true)}</div>
      </div>
      ${actionButtons("service", service ? "Guardar servicio" : "Agregar servicio")}
    </form>`;
}

function renderProfessionalForm(person = null) {
  const target = root.querySelector("[data-professional-form]");
  const offered = new Set(
    catalog.services
      .filter((service) => service.professionals.includes(person?.slug))
      .map((service) => service.slug),
  );
  const shifts = person?.shifts ?? {};
  target.innerHTML = `
    <form class="admin-form" data-form="professional" data-editing="${escapeHTML(person?.slug ?? "")}">
      <h3>${person ? "Editar profesional" : "Nueva profesional"}</h3>
      <div class="admin-form-grid">
        ${field("professional-name", "Nombre y apellido", person?.name ?? "", "text", { required: true })}
        ${field("professional-specialty", "Especialidad", person?.specialty ?? "", "text", { required: true })}
        ${field("professional-position", "Orden en el equipo", person ? person.position + 1 : catalog.professionals.length + 1, "number", { required: true, attrs: 'min="1" step="1"' })}
        <fieldset class="admin-field admin-field--wide">
          <legend>Servicios que atiende</legend>
          <div class="admin-check-list">
            ${catalog.services.filter((service) => service.active).map((service) => checkbox(
              "professional-services",
              escapeHTML(service.name),
              offered.has(service.slug),
              service.slug,
            )).join("") || "<p>No hay servicios activos en la carta.</p>"}
          </div>
        </fieldset>
        <fieldset class="admin-field admin-field--wide">
          <legend>Jornada semanal</legend>
          <div class="admin-schedule">
            ${initialData.weekdays.map((day, index) => {
              const time = shifts[index] ?? shifts[String(index)];
              return `<div class="admin-schedule-row" data-weekday="${index}">
                <label><input type="checkbox" name="working-day" value="${index}"${time ? " checked" : ""}>${escapeHTML(day)}</label>
                <label><span class="visually-hidden">Desde, ${escapeHTML(day)}</span><input type="time" name="starts" value="${time ? clock(time[0]) : "10:00"}" aria-label="Desde, ${escapeHTML(day)}"></label>
                <label><span class="visually-hidden">Hasta, ${escapeHTML(day)}</span><input type="time" name="ends" value="${time ? clock(time[1]) : "18:00"}" aria-label="Hasta, ${escapeHTML(day)}"></label>
              </div>`;
            }).join("")}
          </div>
        </fieldset>
        <div class="admin-field">${checkbox("professional-active", "Activa para nuevas reservas", person?.active ?? true)}</div>
      </div>
      ${actionButtons("professional", person ? "Guardar profesional" : "Agregar profesional")}
    </form>`;
}

function renderToneForm(tone = null, slug = "") {
  const target = root.querySelector("[data-tone-form]");
  target.innerHTML = `
    <form class="admin-form" data-form="tone" data-editing="${escapeHTML(slug)}">
      <h3>${tone ? "Editar tono" : "Nuevo tono"}</h3>
      <div class="admin-form-grid">
        ${field("tone-name", "Nombre", tone?.name ?? "", "text", { required: true })}
        ${field("tone-family", "Familia de color", tone?.family ?? "", "text", { required: true })}
        ${field("tone-color", "Color CSS", tone?.color ?? "#b36b7a", "text", { required: true, attrs: 'placeholder="#b36b7a" maxlength="48"' })}
        <div class="admin-field">${checkbox("tone-active", "Disponible para nuevas reservas", tone?.active ?? true)}</div>
      </div>
      ${actionButtons("tone", tone ? "Guardar tono" : "Agregar tono")}
    </form>`;
}

function setFormError(form, message) {
  const target = form.querySelector("[data-form-error]");
  target.textContent = message;
  target.hidden = false;
}

function uniqueSlug(name, existing, editing = "") {
  const base = slugify(name);
  if (!base) return "";
  let slug = base;
  let suffix = 2;
  while (existing.some((item) => item.slug === slug && item.slug !== editing)) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }
  return slug;
}

function saveService(form) {
  const editing = form.dataset.editing;
  const old = catalog.services.find((service) => service.slug === editing);
  const name = form.elements["service-name"].value.trim();
  const category = form.elements["service-category"].value.trim();
  const description = form.elements["service-description"].value.trim();
  const minutes = Number(form.elements["service-duration"].value);
  const priceAmount = Number(form.elements["service-price"].value);
  const position = Number(form.elements["service-position"].value) - 1;
  const professionals = [...form.querySelectorAll('[name="service-professionals"]:checked')].map((input) => input.value);
  if (!name || !category || !description) return setFormError(form, "Completá nombre, categoría y descripción.");
  if (!Number.isInteger(minutes) || minutes < 15 || minutes > 720 || minutes % 15)
    return setFormError(form, "La duración debe ser de 15 a 720 minutos, en bloques de 15.");
  if (!Number.isSafeInteger(priceAmount) || priceAmount <= 0)
    return setFormError(form, "Ingresá un precio mayor que cero, en pesos enteros.");
  if (!Number.isInteger(position) || position < 0)
    return setFormError(form, "El orden en la carta debe ser un entero positivo.");
  if (!professionals.length) return setFormError(form, "Asigná al menos una profesional activa.");
  const slug = old?.slug ?? uniqueSlug(name, catalog.services);
  if (!slug) return setFormError(form, "El nombre no genera una clave válida.");
  const service = {
    ...(old ?? {}),
    slug,
    name,
    category,
    description,
    minutes,
    duration: duration(minutes),
    priceAmount,
    price: currency(priceAmount),
    position,
    professionals,
    active: form.elements["service-active"].checked,
  };
  const next = {
    ...catalog,
    services: old
      ? catalog.services.map((item) => item.slug === old.slug ? service : item)
      : [...catalog.services, service],
  };
  try {
    saveCatalog(next);
  } catch {
    return setFormError(form, "No se pudieron guardar los cambios en este navegador.");
  }
  catalog = next;
  root.querySelector("[data-service-form]").replaceChildren();
  renderAll();
  announce(old ? "Servicio actualizado." : "Servicio agregado a la demo.");
}

function saveProfessional(form) {
  const editing = form.dataset.editing;
  const old = catalog.professionals.find((person) => person.slug === editing);
  const name = form.elements["professional-name"].value.trim();
  const specialty = form.elements["professional-specialty"].value.trim();
  const position = Number(form.elements["professional-position"].value) - 1;
  const serviceSlugs = [...form.querySelectorAll('[name="professional-services"]:checked')].map((input) => input.value);
  const shifts = {};
  for (const row of form.querySelectorAll("[data-weekday]")) {
    if (!row.querySelector('[name="working-day"]').checked) continue;
    const start = row.querySelector('[name="starts"]').value;
    const end = row.querySelector('[name="ends"]').value;
    if (!start || !end || start >= end)
      return setFormError(form, `Revisá el horario del ${initialData.weekdays[Number(row.dataset.weekday)]}.`);
    const minutes = (value) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
    shifts[row.dataset.weekday] = [minutes(start), minutes(end)];
  }
  if (!name || !specialty) return setFormError(form, "Completá nombre y especialidad.");
  if (!Number.isInteger(position) || position < 0)
    return setFormError(form, "El orden en el equipo debe ser un entero positivo.");
  if (!serviceSlugs.length) return setFormError(form, "Asigná al menos un servicio activo.");
  if (!Object.keys(shifts).length) return setFormError(form, "Seleccioná al menos un día de trabajo.");
  const slug = old?.slug ?? uniqueSlug(name, catalog.professionals);
  if (!slug) return setFormError(form, "El nombre no genera una clave válida.");
  const person = {
    ...(old ?? {}),
    slug,
    name,
    specialty,
    position,
    shifts,
    active: form.elements["professional-active"].checked,
  };
  const next = {
    ...catalog,
    professionals: old
      ? catalog.professionals.map((item) => item.slug === old.slug ? person : item)
      : [...catalog.professionals, person],
    services: catalog.services.map((service) => ({
      ...service,
      professionals: serviceSlugs.includes(service.slug)
        ? [...new Set([...service.professionals.filter((item) => item !== slug), slug])]
        : service.professionals.filter((item) => item !== slug),
    })),
  };
  try {
    saveCatalog(next);
  } catch {
    return setFormError(form, "No se pudieron guardar los cambios en este navegador.");
  }
  catalog = next;
  root.querySelector("[data-professional-form]").replaceChildren();
  renderAll();
  announce(old ? "Profesional actualizada." : "Profesional agregada a la demo.");
}

function validToneColor(value) {
  return /^#[\da-f]{6}$/i.test(value)
    || /^oklch\(\s*\d+(?:\.\d+)?%\s+[\d.]+\s+[\d.]+\s*\)$/i.test(value);
}

function saveTone(form) {
  const editing = form.dataset.editing;
  const name = form.elements["tone-name"].value.trim();
  const family = form.elements["tone-family"].value.trim();
  const color = form.elements["tone-color"].value.trim();
  if (!name || !family) return setFormError(form, "Completá el nombre y la familia del tono.");
  if (!validToneColor(color))
    return setFormError(form, "Usá un color hexadecimal como #b36b7a u oklch(h% c h).");
  const slug = editing || uniqueSlug(name, Object.keys(catalog.tones).map((key) => ({ slug: key })));
  if (!slug) return setFormError(form, "El nombre no genera una clave válida.");
  const tones = {
    ...catalog.tones,
    [slug]: {
      ...(catalog.tones[slug] ?? {}),
      name,
      family,
      color,
      active: form.elements["tone-active"].checked,
    },
  };
  const next = { ...catalog, tones };
  try {
    saveCatalog(next);
  } catch {
    return setFormError(form, "No se pudieron guardar los cambios en este navegador.");
  }
  catalog = next;
  root.querySelector("[data-tone-form]").replaceChildren();
  renderAll();
  announce(editing ? "Tono actualizado." : "Tono agregado al muestrario.");
}

function toggleActive(kind, key) {
  const next = structuredClone(catalog);
  if (kind === "service") {
    const service = next.services.find((item) => item.slug === key);
    service.active = !service.active;
  } else if (kind === "professional") {
    const person = next.professionals.find((item) => item.slug === key);
    person.active = !person.active;
  } else {
    next.tones[key].active = !next.tones[key].active;
  }
  try {
    saveCatalog(next);
  } catch {
    announceError("No se pudieron guardar los cambios en este navegador.");
    return;
  }
  catalog = next;
  renderAll();
  announce("Estado actualizado. El elemento queda conservado para las reservas anteriores.");
}

function changeBookingStatus(code, status) {
  const booking = bookings.find((item) => item.code === code);
  if (!booking || !canChangeStatus(booking, status)) {
    announceError("Ese cambio de estado no está permitido.");
    renderBookings();
    return;
  }
  const next = bookings.map((item) =>
    item.code === code
      ? { ...item, status, cancelled: status === "cancelado" }
      : item,
  );
  try {
    saveBookings(next);
  } catch {
    announceError("No se pudo guardar el cambio en este navegador.");
    renderBookings();
    return;
  }
  bookings = next;
  renderAll();
  announce(`Turno actualizado: ${STATUS_LABELS[status].toLowerCase()}.`);
}

function seedExampleBookings() {
  if (bookings.length) {
    announce("La demo ya tiene turnos; no se reemplazaron.");
    return;
  }
  const now = localNow(initialData);
  const options = [-21, -16, -12, -9, -6, -3, 1, 3, 5, 7, 9, 12, 14, 16, 19, 21];
  const pastStatuses = ["atendido", "atendido", "ausente", "cancelado", "atendido", "atendido"];
  const futureStatuses = ["pendiente", "confirmado", "confirmado", "pendiente"];
  const seeded = [];
  const occupied = new Set();
  let pastIndex = 0;
  let futureIndex = 0;
  for (const offset of options) {
    const day = addDays(now.day, offset);
    if (initialData.closedDays.includes(day.slice(5))) continue;
    let booked = false;
    for (const person of catalog.professionals.filter((item) => item.active)) {
      const shift = person.shifts[weekday(day)] ?? person.shifts[String(weekday(day))];
      if (!shift) continue;
      const offered = catalog.services.filter(
        (item) => item.active && item.professionals.includes(person.slug),
      );
      if (!offered.length) continue;
      const service = offered[seeded.length % offered.length];
      const first = Math.ceil(Math.max(shift[0], 10 * 60) / initialData.stepMinutes) * initialData.stepMinutes;
      for (let start = first; start + service.minutes <= shift[1]; start += initialData.stepMinutes) {
        const key = `${person.slug}:${day}:${start}`;
        if (occupied.has(key)) continue;
        const status = offset < 0
          ? pastStatuses[pastIndex++ % pastStatuses.length]
          : futureStatuses[futureIndex++ % futureStatuses.length];
        const sequence = seeded.length + 1;
        seeded.push({
          code: `DEMO-${String(sequence).padStart(4, "0")}`,
          email: `clienta${sequence}@example.com`,
          customerName: ["Ana Demo", "Mora Prueba", "Luz Modelo", "Sol Ficticia"][sequence % 4],
          phone: "11 5555 0100",
          service: service.slug,
          serviceName: service.name,
          professional: person.slug,
          professionalName: person.name,
          day,
          start,
          minutes: service.minutes,
          price: service.price,
          tone: null,
          status,
          cancelled: status === "cancelado",
          sample: true,
        });
        occupied.add(key);
        booked = true;
        break;
      }
      if (booked) break;
    }
    if (seeded.length >= 8) break;
  }
  if (!seeded.length) {
    announceError("No hay suficientes horarios activos para crear turnos de ejemplo.");
    return;
  }
  try {
    saveBookings(seeded);
  } catch {
    announceError("No se pudieron guardar los turnos de ejemplo en este navegador.");
    return;
  }
  bookings = seeded;
  renderAll();
  announce(`${seeded.length} turnos ficticios cargados. Podés cambiar sus estados y restaurar la demo.`);
}

root.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.screen || button.dataset.screenLink) {
    showScreen(button.dataset.screen ?? button.dataset.screenLink);
  } else if (button.dataset.create === "service") {
    renderServiceForm();
    root.querySelector("[data-service-form]").scrollIntoView({ block: "start", behavior: "smooth" });
  } else if (button.dataset.create === "professional") {
    renderProfessionalForm();
    root.querySelector("[data-professional-form]").scrollIntoView({ block: "start", behavior: "smooth" });
  } else if (button.dataset.create === "tone") {
    renderToneForm();
    root.querySelector("[data-tone-form]").scrollIntoView({ block: "start", behavior: "smooth" });
  } else if (button.dataset.edit === "service") {
    renderServiceForm(catalog.services.find((item) => item.slug === button.dataset.key));
  } else if (button.dataset.edit === "professional") {
    renderProfessionalForm(catalog.professionals.find((item) => item.slug === button.dataset.key));
  } else if (button.dataset.edit === "tone") {
    renderToneForm(catalog.tones[button.dataset.key], button.dataset.key);
  } else if (button.dataset.toggle) {
    toggleActive(button.dataset.toggle, button.dataset.key);
  } else if (button.hasAttribute("data-cancel-form")) {
    button.closest("form").remove();
  } else if (button.hasAttribute("data-seed-bookings")) {
    seedExampleBookings();
  } else if (button.hasAttribute("data-reset-open")) {
    dialog.showModal();
  }
});

root.addEventListener("submit", (event) => {
  const form = event.target.closest("[data-form]");
  if (!form) return;
  event.preventDefault();
  if (form.dataset.form === "service") saveService(form);
  if (form.dataset.form === "professional") saveProfessional(form);
  if (form.dataset.form === "tone") saveTone(form);
});

root.addEventListener("change", (event) => {
  if (event.target.matches("[data-period]")) renderOverview();
  if (event.target.matches("[data-booking-status]") && event.target.value) {
    changeBookingStatus(event.target.dataset.bookingStatus, event.target.value);
  }
});

root.addEventListener("input", (event) => {
  if (event.target.matches("[data-booking-search]")) renderBookings(event.target.value);
});

dialog.addEventListener("close", () => {
  if (dialog.returnValue !== "confirm") return;
  clearDemoStore();
  location.reload();
});

if (catalog && bookings) renderAll();
