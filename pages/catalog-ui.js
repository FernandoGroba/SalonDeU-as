import { getCatalog } from "./demo-store.js";

const escapeHTML = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
  );
const slug = (value) => encodeURIComponent(value);
const duration = (minutes) =>
  minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
const currency = (amount) =>
  new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
const colorValue = (value) =>
  /^#[\da-f]{6}$/i.test(value)
    || /^oklch\(\s*\d+(?:\.\d+)?%\s+[\d.]+\s+[\d.]+\s*\)$/i.test(value)
    ? value
    : "transparent";

const catalog = getCatalog();
if (!document.body.classList.contains("home")) {
  // The static demo's other screens are rendered by demo.js.
} else {
  const activeServices = catalog.services
    .filter((service) => service.active)
    .sort((a, b) => a.position - b.position);
  const categories = [...new Set(activeServices.map((service) => service.category))];
  const menu = document.querySelector(".menu");

  if (menu) {
    if (!activeServices.length) {
      menu.innerHTML = "<p class=\"lead\">Todavía no hay servicios disponibles en esta demo.</p>";
    } else {
      menu.innerHTML = `
        <div class="menu__tabs" role="tablist" aria-label="Tipo de servicio" hidden>
          ${categories.map((category, index) => `
            <button type="button" role="tab" id="tab-${index + 1}" aria-controls="panel-${index + 1}"
              aria-selected="${index === 0}"${index ? ' tabindex="-1"' : ""}>${escapeHTML(category)}</button>
          `).join("")}
        </div>
        ${categories.map((category, index) => `
          <section role="tabpanel" id="panel-${index + 1}" aria-label="${escapeHTML(category)}">
            <ul class="menu__list">
              ${activeServices.filter((service) => service.category === category).map((service) => `
                <li class="service">
                  <h3>${escapeHTML(service.name)}</h3>
                  <p class="service__text">${escapeHTML(service.description)}</p>
                  <p class="service__time">${escapeHTML(duration(service.minutes))}</p>
                  <p class="service__price figure">${escapeHTML(currency(service.priceAmount))}</p>
                  <a class="btn btn--quiet" href="reservas/?servicio=${slug(service.slug)}">Reservar<span class="visually-hidden"> ${escapeHTML(service.name)}</span></a>
                </li>
              `).join("")}
            </ul>
          </section>
        `).join("")}`;
    }
  }

  const activeTones = Object.entries(catalog.tones).filter(([, tone]) => tone.active);
  const picker = document.querySelector("[data-tone-picker]");
  const defaultSlug = activeTones.some(([key]) => key === "granate")
    ? "granate"
    : activeTones[0]?.[0];
  const defaultTone = catalog.tones[defaultSlug];
  if (picker) {
    const scroll = picker.querySelector("[data-tone-scroll]");
    if (scroll) {
      scroll.innerHTML = activeTones.map(([key, tone]) => `
        <button class="swatch" type="button" data-tone-item="${escapeHTML(`${tone.name} ${tone.family}`)}"
          data-pick="${escapeHTML(key)}" data-name="${escapeHTML(tone.name)}"
          aria-pressed="${key === defaultSlug}">
          <span class="swatch__name">${escapeHTML(tone.name)}</span>
          <span class="swatch__lacquer" aria-hidden="true"></span>
        </button>
      `).join("");
      scroll.querySelectorAll("[data-pick]").forEach((button) => {
        button.style.setProperty("--polish", colorValue(catalog.tones[button.dataset.pick].color));
      });
    }
    let search = picker.querySelector("[data-tone-search]");
    if (activeTones.length > 12 && !search) {
      const wrapper = document.createElement("div");
      wrapper.className = "tone-search";
      wrapper.innerHTML = `
        <label for="buscar-tono">Buscar entre ${activeTones.length} tonos</label>
        <input type="search" id="buscar-tono" autocomplete="off" placeholder="Nombre o color, por ejemplo rojo" data-tone-search>
        <p data-tone-empty hidden>No hay tonos con ese nombre.</p>`;
      picker.prepend(wrapper);
      search = wrapper.querySelector("[data-tone-search]");
    } else if (activeTones.length > 12 && search) {
      picker.querySelector("label[for='buscar-tono']").textContent = `Buscar entre ${activeTones.length} tonos`;
      search.parentElement.hidden = false;
    } else if (search) {
      search.parentElement.hidden = true;
    }
  }
  if (defaultTone) {
    document.querySelector("[data-tone-field]")?.style.setProperty("--tone", colorValue(defaultTone.color));
    document.querySelectorAll("[data-tone-name]").forEach((element) => {
      element.textContent = defaultTone.name;
      element.style.setProperty("--letters", String(defaultTone.name.length));
    });
    document.querySelectorAll("[data-tone-link]").forEach((link) => {
      const url = new URL(link.href);
      url.searchParams.set("tono", defaultSlug);
      link.href = url;
    });
  }

  const activePeople = catalog.professionals
    .filter((person) => person.active)
    .sort((a, b) => a.position - b.position);
  const teamTable = document.querySelector(".team");
  if (teamTable) {
    const teamHeading = document.querySelector("#equipo .scene__head h2");
    if (teamHeading) teamHeading.textContent = `${activePeople.length} agendas para elegir`;
    const weekdays = [1, 2, 3, 4, 5];
    teamTable.innerHTML = `
      <thead><tr>
        <th scope="col">Profesional</th>
        ${weekdays.map((day) => `<th scope="col">${escapeHTML(catalog.weekdays[day])}</th>`).join("")}
        <th scope="col"><span class="visually-hidden">Reservar</span></th>
      </tr></thead>
      <tbody>
      ${activePeople.map((person) => `
        <tr>
          <th scope="row"><span class="team__name">${escapeHTML(person.name)}</span><span class="team__skill">${escapeHTML(person.specialty)}</span></th>
          ${weekdays.map((day) => {
            const shift = person.shifts[day] ?? person.shifts[String(day)];
            return `<td${shift ? "" : ' class="is-off"'}>${shift ? `${Math.floor(shift[0] / 60)} a ${Math.floor(shift[1] / 60)}` : '<span class="visually-hidden">No atiende</span>'}</td>`;
          }).join("")}
          <td class="team__action"><a href="reservas/?profesional=${slug(person.slug)}">Reservar<span class="visually-hidden"> con ${escapeHTML(person.name)}</span></a></td>
        </tr>
      `).join("")}
      </tbody>`;
  }

  const spotlight = document.querySelector(".spotlight");
  const featured = activeServices.find((service) => service.slug === "semipermanente") ?? activeServices[0];
  if (spotlight && featured) {
    spotlight.hidden = false;
    const [heading, description, facts, link] = [
      spotlight.querySelector("h2"),
      spotlight.querySelector("p"),
      spotlight.querySelector(".spotlight__facts"),
      spotlight.querySelector("a"),
    ];
    if (heading) heading.textContent = featured.name;
    if (description) description.textContent = featured.description;
    if (facts) facts.textContent = `${currency(featured.priceAmount)}, ${duration(featured.minutes)}`;
    if (link) {
      link.href = `reservas/?servicio=${slug(featured.slug)}`;
      link.innerHTML = `Reservar<span class="visually-hidden"> ${escapeHTML(featured.name)}</span>`;
    }
    const openingCaption = document.querySelector(".times-bar__head p");
    if (openingCaption) openingCaption.textContent = `${featured.name}, ${duration(featured.minutes)}`;
  } else if (spotlight) {
    spotlight.hidden = true;
  }
}
