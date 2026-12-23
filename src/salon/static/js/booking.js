import { readPicker, restorePicker } from "./tones.js";

// Actualiza la reserva sin recargar: pide la misma página y reemplaza el panel.
// Sin JavaScript, el botón "Continuar" envía el mismo formulario.
export function initBooking(root) {
  let request;

  const load = async (url, focusId) => {
    request?.abort();
    request = new AbortController();
    root.setAttribute("aria-busy", "true");
    try {
      const response = await fetch(url, { signal: request.signal });
      if (!response.ok) throw new Error(response.status);
      const page = new DOMParser().parseFromString(await response.text(), "text/html");
      const contact = readContact();
      const picker = readPicker(root);
      root.replaceChildren(...page.getElementById(root.id).childNodes);
      writeContact(contact);
      restorePicker(root, picker);
      history.replaceState(null, "", url);
      document.getElementById(focusId)?.focus({ preventScroll: true });
      root.removeAttribute("aria-busy");
    } catch (error) {
      if (error.name !== "AbortError") location.assign(url);
    }
  };

  const contactInputs = () => root.querySelectorAll("[data-contact] input:not([type=hidden])");
  const readContact = () => new Map([...contactInputs()].map((input) => [input.name, input.value]));
  const writeContact = (values) =>
    contactInputs().forEach((input) => (input.value = values.get(input.name) ?? input.value));

  root.addEventListener("change", (event) => {
    const form = event.target.closest("[data-choices]");
    if (!form || !event.target.name) return;
    const params = new URLSearchParams(new FormData(form));
    if (event.target.name === "fecha") params.set("fecha", event.target.value);
    load(`${form.action.split("?")[0]}?${params}`, event.target.id);
  });

  root.addEventListener("click", (event) => {
    const link = event.target.closest("[data-swap]");
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    load(link.href);
  });

  root.addEventListener("submit", (event) => {
    if (!event.target.matches("[data-contact]")) return;
    event.target.querySelector("[type=submit]").setAttribute("aria-busy", "true");
    if (event.target.dataset.sent) event.preventDefault();
    event.target.dataset.sent = "true";
  });

  restorePicker(root);
  root.querySelector("[aria-invalid]")?.focus();
}
