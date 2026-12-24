// Reserva sin servidor para GitHub Pages. Arma el mismo panel que las plantillas de Flask
// y guarda los turnos en localStorage. El resto del sitio usa los scripts de siempre.
import { addDays, clock, findOpenings, localNow, toDate, toIso, weekday } from "./availability.js";
import { getBookings, getCatalog, saveBookings } from "./demo-store.js";

const data = getCatalog();
const TAKEN = "Ese horario ya no está disponible. Hay que elegir otro para continuar.";
const ANY_TONE = "Se elige en el salón";
const people = new Map(data.professionals.map((person) => [person.slug, person]));
const services = new Map(data.services.map((service) => [service.slug, service]));

const saved = getBookings;
const save = saveBookings;

const capital = (text) => text[0].toUpperCase() + text.slice(1);
const escapeHTML = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
  );
const longDate = (day) =>
  `${data.weekdays[weekday(day)]} ${toDate(day).getUTCDate()} de ${data.months[toDate(day).getUTCMonth()]}`;
const when = (test, html) => (test ? html : "");
const checked = (test) => when(test, " checked");
const toneLabel = (slug) =>
  data.tones[slug]?.active
    ? `<span class="tone-label"><span class="tone-dot" style="--polish: ${data.tones[slug].color}" aria-hidden="true"></span>${escapeHTML(data.tones[slug].name)}</span>`
    : ANY_TONE;

// Lee la elección de la URL y descarta lo que no corresponde, igual que selection.py.
function readSelection(params) {
  const now = localNow(data);
  const chosen = {
    now,
    tone: data.tones[params.get("tono")]?.active ? params.get("tono") : "",
  };
  chosen.service = services.get(params.get("servicio"));
  if (!chosen.service?.active) chosen.service = undefined;
  chosen.professional = people.get(params.get("profesional"));
  if (!chosen.professional?.active) chosen.professional = undefined;
  chosen.services = data.services.filter((item) => item.active).sort((a, b) => a.position - b.position);
  if (!chosen.service) {
    if (chosen.professional)
      chosen.services = chosen.services.filter((item) =>
        item.professionals.includes(chosen.professional.slug),
      );
    return chosen;
  }
  chosen.team = chosen.service.professionals
    .map((slug) => people.get(slug))
    .filter((person) => person?.active);
  if (!chosen.team.includes(chosen.professional)) chosen.professional = undefined;
  const pool = chosen.professional ? [chosen.professional] : chosen.team;
  chosen.openings = findOpenings(data, saved(), chosen.service, pool, now);
  if (chosen.openings.has(params.get("fecha"))) chosen.day = params.get("fecha");

  const firstMonth = now.day.slice(0, 7);
  const lastMonth = addDays(now.day, data.windowDays).slice(0, 7);
  const wanted = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.get("mes")) ? params.get("mes") : null;
  const month = wanted ?? (chosen.day ?? [...chosen.openings.keys()][0] ?? now.day).slice(0, 7);
  chosen.month = month < firstMonth ? firstMonth : month > lastMonth ? lastMonth : month;
  if (chosen.month > firstMonth) chosen.previous = addDays(`${chosen.month}-01`, -1).slice(0, 7);
  if (chosen.month < lastMonth) chosen.next = addDays(`${chosen.month}-01`, 32).slice(0, 7);

  chosen.times = [...(chosen.openings.get(chosen.day)?.keys() ?? [])];
  chosen.time = chosen.times.find((minutes) => clock(minutes) === params.get("hora"));
  return chosen;
}

const option = (name, value, title, detail, aside, on) => `
  <div class="option">
    <input type="radio" id="${escapeHTML(name)}-${escapeHTML(value || "todas")}" name="${escapeHTML(name)}" value="${escapeHTML(value)}"${checked(on)}>
    <label for="${escapeHTML(name)}-${escapeHTML(value || "todas")}"><span class="option__title">${escapeHTML(title)}</span>
      ${when(aside, `<span class="option__aside">${escapeHTML(aside)}</span>`)}<span class="option__detail">${escapeHTML(detail)}</span></label>
  </div>`;

const step = (title, body, note) => `
  <fieldset class="step"><legend>${title}</legend>${when(note, `<p class="step__note">${note}</p>`)}${body}</fieldset>`;

const query = (values) =>
  `./?${new URLSearchParams(Object.entries(values).filter(([, value]) => value))}`;

function calendar(chosen) {
  const link = (month, label) => {
    if (!month) return "<span></span>";
    const href = query({
      servicio: chosen.service.slug,
      profesional: chosen.professional?.slug,
      fecha: chosen.day,
      hora: chosen.time === undefined ? "" : clock(chosen.time),
      tono: chosen.tone,
      mes: month,
    });
    return `<a data-swap href="${href.replaceAll("&", "&amp;")}">${label}</a>`;
  };
  const first = `${chosen.month}-01`;
  const [year, month] = chosen.month.split("-").map(Number);
  const length = toDate(toIso(new Date(Date.UTC(year, month, 0)))).getUTCDate();
  const cells = Array.from({ length }, (_, index) => {
    const day = addDays(first, index);
    return `<div class="day">
      <input type="radio" name="fecha" id="fecha-${day}" value="${day}"${checked(day === chosen.day)}${when(!chosen.openings.has(day), " disabled")}>
      <label for="fecha-${day}"><span aria-hidden="true">${index + 1}</span><span class="visually-hidden">${longDate(day)}</span></label>
    </div>`;
  });
  return `<div class="calendar">
    <div class="calendar__head">${link(chosen.previous, "Mes anterior")}<h3>${capital(data.months[month - 1])} de ${year}</h3>${link(chosen.next, "Mes siguiente")}</div>
    <input type="hidden" name="mes" value="${chosen.month}">
    ${when(chosen.day && !chosen.day.startsWith(chosen.month), `<input type="hidden" name="fecha" value="${chosen.day}">`)}
    <div class="calendar__grid">
      ${["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((name) => `<span class="calendar__weekday" aria-hidden="true">${name}</span>`).join("")}
      ${"<span></span>".repeat(weekday(first))}${cells.join("")}
    </div></div>`;
}

const slot = (name, value, label, on) =>
  `<div data-tone-item><input type="radio" name="${name}" id="${name}-${value || "salon"}" value="${value}"${checked(on)}><label class="slot" for="${name}-${value || "salon"}">${label}</label></div>`;

function field(name, label, type, extra) {
  return `<div class="field"><label for="${name}">${label}</label>
    <input id="${name}" name="${name}" type="${type}" ${extra} aria-describedby="${name}-ayuda" required>
    <p class="field__help" id="${name}-ayuda"></p></div>`;
}

function panel(params, notice) {
  const chosen = readSelection(params);
  const { service, professional, day, time, tone } = chosen;
  const complete = time !== undefined;
  const rows = [
    ["Servicio", service?.name],
    ["Profesional", professional?.name ?? (service ? "Sin preferencia" : "")],
    ["Día", day && capital(longDate(day))],
    ["Horario", complete && clock(time)],
    ["Tono", tone],
  ];
  return `
  ${when(notice, `<p class="notice" role="alert">${notice}</p>`)}
  ${when(tone, `<p class="tone-saved">${toneLabel(tone)} <span>Este tono queda guardado en la reserva al confirmar el turno.</span></p>`)}
  <div class="booking__grid"><div class="booking__steps">
    <form id="eleccion" action="./" data-choices>
      ${step(
        "Servicio",
        `        ${when(professional && !service, `<input type="hidden" name="profesional" value="${escapeHTML(professional.slug)}"><p class="step__note">Servicios de ${escapeHTML(professional.name)}. <a data-swap href="${query({ tono: tone })}">Ver todos</a></p>`)}
        <div class="options options--two">${chosen.services.map((item) => option("servicio", item.slug, item.name, item.duration, item.price, item === service)).join("")}</div>`,
      )}
      ${when(
        service,
        service &&
          step(
            "Profesional",
            `<div class="options options--two">${option("profesional", "", "Sin preferencia", "Muestra todos los horarios", "", !professional)}${chosen.team.map((person) => option("profesional", person.slug, person.name, person.specialty, "", person === professional)).join("")}</div>`,
          ) + step("Día", chosen.openings.size ? calendar(chosen) : "<p>No quedan turnos con esta combinación. Otra profesional puede tener lugar.</p>"),
      )}
      ${when(day, day && step("Horario", `<div class="times">${chosen.times.map((minutes) => slot("hora", clock(minutes), clock(minutes), minutes === time)).join("")}</div>`, capital(longDate(day))))}
      ${
        complete
          ? step(
              "Tono",
              `<div class="times times--tone">${slot("tono", "", "En el salón", !tone)}${Object.keys(data.tones).filter((slug) => data.tones[slug].active).map((slug) => slot("tono", slug, toneLabel(slug), slug === tone)).join("")}</div>`,
              "Queda guardado en la reserva, junto con el turno. Es opcional y puede cambiarse ese mismo día.",
            )
          : when(tone, `<input type="hidden" name="tono" value="${tone}">`)
      }
    </form>
    ${when(
      complete,
      `<form class="step" id="datos" novalidate data-contact><h2 class="step__title">Datos de contacto</h2>
        ${field("nombre", "Nombre y apellido", "text", 'autocomplete="name" maxlength="80"')}
        <div class="field-pair">${field("email", "Email", "email", 'autocomplete="email" maxlength="120"')}${field("telefono", "Teléfono", "tel", 'autocomplete="tel" inputmode="tel"')}</div>
        <button class="btn btn--primary" type="submit">Confirmar reserva</button></form>`,
    )}
  </div>
  <aside class="booking__summary" aria-label="Resumen del turno"><h2 class="step__title">El turno</h2>
    <dl class="summary">${rows.map(([label, value]) => `<div><dt>${label}</dt><dd${when(!value, ' class="is-pending"')}>${label === "Tono" && value ? toneLabel(value) : escapeHTML(value || "Sin elegir")}</dd></div>`).join("")}</dl>
    ${when(service, `<p class="booking__price figure">${escapeHTML(service.price)}</p><p class="step__note">Se paga en el local.</p>`)}
  </aside></div>`;
}

const RULES = {
  nombre: [/\S/, "Falta el nombre y apellido."],
  email: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "El email parece incompleto. Ejemplo: nombre@example.com."],
  telefono: [/^\+?(?:[\s()-]*\d){8,15}[\s()-]*$/, "El teléfono lleva entre 8 y 15 números. Ejemplo: 11 5555 0100."],
};

function confirm(form, root) {
  const wrong = Object.entries(RULES).filter(([name, [rule, message]]) => {
    const input = form.elements[name];
    const ok = rule.test(input.value.trim());
    ok ? input.removeAttribute("aria-invalid") : input.setAttribute("aria-invalid", "true");
    form.querySelector(`#${name}-ayuda`).textContent = ok ? "" : message;
    return !ok;
  });
  if (wrong.length) return form.elements[wrong[0][0]].focus();

  const params = new URLSearchParams(location.search);
  const { service, day, time, tone, openings } = readSelection(params);
  if (time === undefined) {
    root.innerHTML = panel(params, TAKEN);
    return root.scrollIntoView();
  }
  const bookings = saved();
  // Sin preferencia, atiende quien tenga menos turnos ese día.
  const load = (person) =>
    bookings.filter((item) => !item.cancelled && item.professional === person.slug && item.day === day).length;
  const [person] = openings.get(day).get(time).toSorted((a, b) => load(a) - load(b));
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const code = [...crypto.getRandomValues(new Uint32Array(8))].map((n) => letters[n % letters.length]).join("");
  const email = form.elements.email.value.trim().toLowerCase();
  save([
    ...bookings,
    {
      code,
      email,
      customerName: form.elements.nombre.value.trim(),
      phone: form.elements.telefono.value.trim(),
      service: service.slug,
      serviceName: service.name,
      professional: person.slug,
      professionalName: person.name,
      day,
      start: time,
      minutes: service.minutes,
      price: service.price,
      tone,
      status: "confirmado",
      cancelled: false,
    },
  ]);
  location.assign(`detalle/?codigo=${code}`);
}

function showDetail() {
  const code = new URLSearchParams(location.search).get("codigo");
  const booking = saved().find((item) => item.code === code);
  const main = document.querySelector("#main");
  if (!booking) {
    main.querySelector("h1").textContent = "Reserva no encontrada";
    main.querySelector(".detail").innerHTML =
      '<div><p>No hay una reserva con ese código en este navegador.</p><a class="btn btn--primary" href="../">Reservar un turno</a></div>';
    return;
  }
  if (booking.status === "cancelado")
    main.replaceChildren(document.querySelector("#cancelled").content.cloneNode(true));
  const now = localNow(data);
  if (booking.day < now.day || (booking.day === now.day && booking.start <= now.minutes))
    main.querySelector(".cancel")?.remove();
  const service = services.get(booking.service);
  const values = {
    Servicio: booking.serviceName ?? service.name,
    Profesional: booking.professionalName ?? people.get(booking.professional)?.name ?? "Profesional",
    Día: capital(longDate(booking.day)),
    Horario: `${clock(booking.start)} a ${clock(booking.start + booking.minutes)}`,
    Tono: toneLabel(booking.tone),
    Precio: booking.price ?? service.price,
  };
  main.querySelector(".detail__code").textContent = booking.code;
  main.querySelectorAll(".summary > div").forEach((row) => {
    const label = row.querySelector("dt");
    if (values[label.textContent]) {
      if (label.textContent === "Tono" && booking.tone) row.querySelector("dd").innerHTML = values[label.textContent];
      else row.querySelector("dd").textContent = values[label.textContent];
    }
    if (label.textContent === "Tono" && booking.tone) label.textContent = "Tono guardado";
  });
  document.title = `Reserva ${booking.code}`;
}

function lookUp(form) {
  const code = form.elements.codigo.value.trim().toUpperCase();
  const email = form.elements.email.value.trim().toLowerCase();
  if (saved().some((item) => item.code === code && item.email === email))
    return location.assign(`../detalle/?codigo=${code}`);
  form.querySelector(".notice")?.remove();
  form.insertAdjacentHTML(
    "afterbegin",
    '<p class="notice" role="alert">No hay una reserva con ese código y ese email en este navegador. Conviene revisar ambos.</p>',
  );
}

// La portada se generó en otra fecha: los próximos turnos se calculan al abrirla.
function refreshOpenings(list) {
  const service =
    data.services.find((item) => item.slug === "semipermanente" && item.active)
    ?? data.services.find((item) => item.active);
  if (!service) {
    list.replaceChildren();
    return;
  }
  const team = service.professionals.map((slug) => people.get(slug)).filter((person) => person?.active);
  if (!team.length) {
    list.replaceChildren();
    return;
  }
  const days = [...findOpenings(data, saved(), service, team, localNow(data), 21)].slice(0, 4);
  list.innerHTML = days
    .map(([day, times]) => {
      const all = [...times.keys()];
      const some = all.length > 2 ? [all[0], all.at(-1)] : all;
      const links = some.map((minutes) => {
        const href = `reservas/?servicio=${service.slug}&amp;fecha=${day}&amp;hora=${clock(minutes)}#datos`;
        return `<li><a class="slot" href="${href}">${clock(minutes)}<span class="visually-hidden">, ${longDate(day)}</span></a></li>`;
      });
      return `<li><h3>${capital(data.weekdays[weekday(day)])} ${toDate(day).getUTCDate()}</h3><ul>${links.join("")}</ul></li>`;
    })
    .join("");
}

const root = document.querySelector("[data-booking]");
if (root) {
  root.innerHTML = panel(new URLSearchParams(location.search));
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  // booking.js pide la página en cada cambio: acá la respuesta se arma en el navegador.
  window.fetch = async (url) =>
    new Response(`<div id="${root.id}">${panel(new URL(url, location.href).searchParams)}</div>`);
}
if (document.querySelector("#cancelled")) showDetail();
const openings = document.querySelector(".openings");
if (openings) refreshOpenings(openings);

document.addEventListener(
  "submit",
  (event) => {
    const form = event.target;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (form.matches("[data-contact]")) confirm(form, root);
    if (form.matches(".lookup")) lookUp(form);
    if (form.closest(".cancel")) {
      const code = new URLSearchParams(location.search).get("codigo");
      save(
        saved().map((item) =>
          item.code === code ? { ...item, status: "cancelado", cancelled: true } : item,
        ),
      );
      location.reload();
    }
  },
  true,
);
