import {t} from "./i18n.mjs?v=0.6.2";
import {validateCharacters} from "./presence.mjs?v=0.6.2";
import {prepareBackgrounds,checkBackgrounds} from "./backgrounds.mjs?v=0.6.2";
import {findCollection, wardrobeFields, dress} from "./wardrobe.mjs?v=0.6.2";

const entries = roster => [...roster.characters, ...roster.reserve];

// Add new stock variants to old worlds without replacing the GM's saved edits.
export function addPresets(entry, presets) {
  entry.costumeId ??= "base";
  entry.costumes ??= [{id:"base",label:t("base")}];
  const add = choice => {
    if (entry.costumes.some(c=>c.id === choice.id || c.label.trim().toLowerCase() === choice.label.toLowerCase())) return;
    entry.costumes.push(structuredClone(choice));
  };
  if (Object.hasOwn(presets.costumes,entry.id)) presets.costumes[entry.id].forEach(add);
  if (!presets.wardrobe) return;
  const base = entry.costumes.find(c=>c.id === "base");
  const model = entry.costumeId === "base" || !base?.art ? entry : {...entry,art:base.art,displayScale:base.displayScale};
  if (model.art.length === 1) {
    const key = findCollection(model,0,presets.wardrobe);
    if (!key) return;
    for (const {id,label,src,bounds} of presets.wardrobe[key].variants) {
      if (id === "base" || src === model.art[0].src) continue;
      add({id,label,art:[{...model.art[0],src,bounds}],displayScale:model.displayScale});
    }
  } else if (model.art.length === 2) {
    const config = {characters:[model]};
    const fields = wardrobeFields(config,presets);
    const companion = fields.find(f=>f.index === 0);
    const hero = fields.find(f=>f.index === 1);
    if (!hero || !companion) return;
    for (const {id,label,partnerId} of hero.options) {
      if (!partnerId || !companion.options.some(v=>v.id===partnerId)) continue;
      const {characters} = dress(config,fields,{[hero.key]:id,[companion.key]:partnerId});
      add({id,label,art:characters[0].art,displayScale:model.displayScale});
    }
  }
}

export function prepareDraft(initial, presets) {
  const draft = structuredClone(initial);
  for (const entry of entries(draft)) addPresets(entry,presets);
  prepareBackgrounds(draft,presets);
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
    const target = entry.costumes.find(c=>c.id === set.costumeId) ??
      (set.costumeId==="new-year" && entry.costumes.find(c=>c.label.trim().toLowerCase()==="новый год"));
    if (target) changeCostume(entry,target.id);
  }
  draft.background = set.background;
}

export function validateAppearance(draft) {
  checkBackgrounds(draft);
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
