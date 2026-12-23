// Buscador de tonos: filtra por nombre o familia, sin distinguir tildes.
const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

function filter(picker) {
  const words = plain(picker.querySelector("[data-tone-search]").value).split(/\s+/);
  let found = 0;
  picker.querySelectorAll("[data-tone-item]").forEach((item) => {
    const text = plain(item.dataset.toneItem);
    item.hidden = !words.every((word) => text.includes(word));
    found += !item.hidden;
  });
  picker.querySelector("[data-tone-empty]").hidden = found > 0;
}

export function initToneSearch() {
  document.addEventListener("input", (event) => {
    if (event.target.matches("[data-tone-search]")) filter(event.target.closest("[data-tone-picker]"));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target.matches("[data-tone-search]")) event.preventDefault();
  });
}

// La reserva reemplaza su panel en cada paso: se conservan la búsqueda y la posición.
export function readPicker(root) {
  return {
    query: root.querySelector("[data-tone-search]")?.value,
    top: root.querySelector("[data-tone-scroll]")?.scrollTop,
  };
}

export function restorePicker(root, { query, top } = {}) {
  const scroll = root.querySelector("[data-tone-scroll]");
  if (!scroll) return;
  if (query) {
    root.querySelector("[data-tone-search]").value = query;
    filter(root.querySelector("[data-tone-picker]"));
  }
  const chosen = scroll.querySelector(":checked")?.closest("[data-tone-item]");
  scroll.scrollTop = top ?? (chosen ? chosen.offsetTop - scroll.clientHeight / 2 : 0);
}
