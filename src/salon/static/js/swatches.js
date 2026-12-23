// Tono elegido: baña la foto de la sección con el esmalte elegido.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

export function initSwatches() {
  const buttons = document.querySelectorAll("[data-pick]");
  const field = document.querySelector("[data-tone-field]");

  const flood = (button) => {
    const wave = field?.querySelector("[data-tone-wave]");
    if (!wave || reduced.matches) return;
    const box = field.getBoundingClientRect();
    const from = button.getBoundingClientRect();
    const at = `${from.x + from.width / 2 - box.x}px ${from.bottom - box.y}px`;
    // La ola lleva el tono anterior y se retira desde el tono elegido.
    wave.style.backgroundColor = getComputedStyle(field.querySelector("[data-tone-now]")).backgroundColor;
    wave.getAnimations().forEach((item) => item.cancel());
    const mask = (size) => `radial-gradient(circle at ${at}, transparent ${size}px, currentColor ${size + 1}px)`;
    const reach = Math.hypot(box.width, box.height);
    const start = performance.now();
    const run = (wave.dataset.run = String(start));
    const step = (now) => {
      if (wave.dataset.run !== run) return;
      const t = Math.min((now - start) / 1100, 1);
      wave.style.maskImage = mask(reach * (1 - (1 - t) ** 3));
      wave.hidden = t === 1;
      if (t < 1) requestAnimationFrame(step);
    };
    wave.style.maskImage = mask(0);
    wave.hidden = false;
    requestAnimationFrame(step);
  };

  buttons.forEach((button) =>
    button.addEventListener("click", () => {
      const tone = button.dataset.pick;
      if (button.getAttribute("aria-pressed") === "true") return;
      flood(button);
      field?.style.setProperty("--tone", button.style.getPropertyValue("--polish"));
      buttons.forEach((item) => item.setAttribute("aria-pressed", String(item.dataset.pick === tone)));
      document.querySelectorAll("[data-tone-name]").forEach((el) => {
        el.textContent = button.dataset.name;
        el.style.setProperty("--letters", Math.max(...button.dataset.name.split(" ").map((word) => word.length)));
      });
      document.querySelectorAll("[data-tone-link]").forEach((link) => {
        const url = new URL(link.href);
        url.searchParams.set("tono", tone);
        link.href = url;
      });
    }),
  );
}
