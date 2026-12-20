// No external URLs, markup or bundled icons. Only a local SVG image in Foundry Data.
export function emblemURL(src) {
  if (typeof src!=="string" || !src.startsWith("@data/")) return null;
  try {
    const path=decodeURIComponent(src.slice(6));
    if (!/\.svg$/i.test(path) || /[\\%:?#\x00-\x1f]/.test(path) ||
        path.split("/").some(part=>!part || part==="." || part==="..")) return null;
    const base=new URL("../../../",import.meta.url);
    const url=new URL(path.split("/").map(encodeURIComponent).join("/"),base);
    return url.href.startsWith(base.href) ? url.href : null;
  } catch { return null; }
}

export function markEmblem(element, name) {
  const url=emblemURL(name);
  if (!url) return;
  element.style.setProperty("--kll-icon", "url(" + JSON.stringify(url) + ")");
  element.classList.add("kll-mark");
}

export function refreshEmblem(list) {
  const active = list.selectedOptions[0];
  const icon = active?.style.getPropertyValue("--kll-icon");
  list.style.setProperty("--kll-icon", icon || "none");
  list.classList.toggle("kll-mark", !!icon);
  if (active) list.title = active.title || active.textContent;
}

// Keep native form semantics and keyboard selection in every browser.
export function decorateSelect(list) {
  if (!list.querySelector("option.kll-mark")) return;
  list.classList.add("kll-illustrated");
  list.addEventListener("change", () => refreshEmblem(list));
  refreshEmblem(list);
}
