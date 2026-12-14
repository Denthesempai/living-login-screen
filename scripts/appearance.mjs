import {t} from "./i18n.mjs?v=0.5.2";
import {artURL, validateCharacters} from "./presence.mjs?v=0.5.2";

const baseURL = new URL("../",import.meta.url);
const entries = roster => [...roster.characters, ...roster.reserve];

// The active images stay in the original fields, so the public roster and old clients
// never need to know about costume management. Only inactive variants carry images.
export function prepareDraft(initial, presets) {
  const draft = structuredClone(initial);
  for (const entry of entries(draft)) {
    if (entry.costumes) continue;
    entry.costumeId = "base";
    const choices = Object.hasOwn(presets.costumes,entry.id) ? presets.costumes[entry.id] : [];
    entry.costumes = [{id:"base",label:t("base")}, ...structuredClone(choices)];
  }
  draft.background ??= presets.backgrounds[0].src;
  draft.customBackgrounds ??= [];
  return draft;
}

export function changeCostume(entry, id) {
  if (id === entry.costumeId) return;
  const from = entry.costumes.find(c=>c.id === entry.costumeId);
  const to = entry.costumes.find(c=>c.id === id);
  if (!from || !to?.art?.length) throw new Error(t("unavailableVariant"));
  from.art = entry.art;
  if (entry.displayScale !== undefined) from.displayScale = entry.displayScale;
  entry.art = to.art;
  if (to.displayScale === undefined) delete entry.displayScale;
  else entry.displayScale = to.displayScale;
  delete to.art;
  delete to.displayScale;
  entry.costumeId = id;
}

export function addCostume(entry) {
  let n = 1;
  while (entry.costumes.some(c=>c.id === "custom-"+n || c.label === t("variant")+" "+n)) n++;
  const variant = {id:"custom-"+n,label:t("variant")+" "+n,art:structuredClone(entry.art),displayScale:entry.displayScale};
  entry.costumes.push(variant);
  changeCostume(entry,variant.id);
}

export function removeCostume(entry) {
  const id = entry.costumeId;
  if (!id.startsWith("custom-")) return;
  changeCostume(entry,"base");
  entry.costumes = entry.costumes.filter(c=>c.id !== id);
}

// A set applies to the current lineup only. Keep other characters and reserves intact.
export function applySet(draft, presets, id) {
  const set = presets.sets.find(s=>s.id === id);
  if (!set) return;
  for (const entry of draft.characters) {
    if (entry.costumes.some(c=>c.id === set.costumeId)) changeCostume(entry,set.costumeId);
  }
  draft.background = set.background;
}

export function validateAppearance(draft) {
  if (draft.background) artURL(draft.background,baseURL);
  for (const src of draft.customBackgrounds ?? []) artURL(src,baseURL);
  for (const e of entries(draft)) {
    if (!e.costumes) continue;
    const ids = new Set(), labels = new Set();
    for (const c of e.costumes) {
      const label = c.label?.trim().toLowerCase();
      if (!label || label.length > 64 || labels.has(label) || !c.id || ids.has(c.id)) {
        throw new Error(t("variantNames",{name:e.label}));
      }
      ids.add(c.id);
      labels.add(label);
      if (c.id !== e.costumeId) validateCharacters([{...e,art:c.art,displayScale:c.displayScale}]);
    }
    if (!ids.has("base") || !ids.has(e.costumeId)) throw new Error(t("missingVariant"));
  }
}
