import {emblemURL} from "./emblems.mjs?v=0.7.0";
import {artURL} from "./presence.mjs?v=0.7.0";
import {t} from "./i18n.mjs?v=0.7.0";

const baseURL = new URL("../",import.meta.url);
export function backgroundName(src) {
  return decodeURIComponent(src.split("/").pop()).replace(/\.[^.]+$/,"").trim().slice(0,80) || t("background");
}

// Old versions store a string list. Keep it usable for rollback, and store the
// display name, player visibility and stable ID separately.
export function prepareBackgrounds(draft,presets) {
  draft.background ??= availableBackgrounds(draft,presets)[0]?.src ?? "";
  draft.customBackgrounds ??= [];
  const previous = draft.backgroundDetails ?? [];
  draft.backgroundDetails = draft.customBackgrounds.map((src,i)=>{
    const existing = previous.find(b=>b.src === src);
    const builtin = presets.backgrounds.find(b=>b.alias === src);
    return existing ?? {src,id:"custom-legacy-"+i,label:builtin?.label ?? backgroundName(src),shared:false};
  });
}

export function checkBackgrounds(draft) {
  if (draft.background) artURL(draft.background,baseURL);
  const paths = new Set(draft.customBackgrounds ?? []), names = new Set(), ids = new Set();
  for (const src of paths) artURL(src,baseURL);
  for (const b of draft.backgroundDetails ?? []) {
    if (!paths.has(b.src) || names.has(b.src) || typeof b.id !== "string" ||
        !/^custom-[a-zA-Z0-9_-]{1,80}$/.test(b.id) || ids.has(b.id) ||
        typeof b.label !== "string" || !b.label.trim() || b.label.length>80 ||
        typeof b.shared !== "boolean") throw new Error(t("badBackground"));
    names.add(b.src);ids.add(b.id);
  }
}

// Only explicitly published images can appear on the unauthenticated page.
export function publicBackgrounds(draft) {
  const result=[];
  for(const entry of draft?.backgroundDetails ?? []) {
    if(entry?.shared !== true) continue;
    try {
      checkBackgrounds({customBackgrounds:draft.customBackgrounds,backgroundDetails:[entry]});
      if(!result.some(b=>b.id===entry.id || b.src===entry.src))
        result.push({id:entry.id,label:entry.label.trim(),src:entry.src,...(emblemURL(entry.emblem)?{emblem:entry.emblem}:{})});
    } catch { /* An obsolete file or invalid entry must not break login. */ }
  }
  return result;
}

export function putBackground(draft,presets,src,replace) {
  artURL(src,baseURL);
  if (src === replace) return;
  const known = presets.backgrounds.some(b=>b.src===src) || draft.customBackgrounds.includes(src);
  if (replace) {
    const index = draft.customBackgrounds.indexOf(replace);
    if (known || index<0) throw new Error(t("duplicateBackground"));
    draft.customBackgrounds[index]=src;
    draft.backgroundDetails[index].src=src;
  } else if(!known) {
    const id = "custom-"+Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join("-");
    draft.customBackgrounds.push(src);
    draft.backgroundDetails.push({src,id,label:backgroundName(src),shared:true});
  }
  const preset = presets.backgrounds.find(b=>b.src===src || b.alias===src);
  if (preset && draft.removedBackgrounds) draft.removedBackgrounds=draft.removedBackgrounds.filter(x=>x!==preset.src && x!==preset.alias);
  draft.background=src;
}

export function availableBackgrounds(draft,presets) {
  return presets.backgrounds.filter(b=>!draft.removedBackgrounds?.includes(b.src) &&
    (!b.alias || !draft.removedBackgrounds?.includes(b.alias)) &&
    (!b.alias || !draft.customBackgrounds?.includes(b.alias)));
}

export function removeBackground(draft,presets) {
  const src=draft.background;
  if (!src) return false;
  const preset = presets.backgrounds.find(b=>b.src===src || b.alias===src);
  if (!preset && !draft.customBackgrounds.includes(src)) return false;
  if (preset) draft.removedBackgrounds = [...new Set([...(draft.removedBackgrounds ?? []),preset.src,...(preset.alias?[preset.alias]:[])])];
  draft.customBackgrounds=draft.customBackgrounds.filter(s=>s!==src);
  draft.backgroundDetails=draft.backgroundDetails.filter(b=>b.src!==src);
  draft.background=availableBackgrounds(draft,presets)[0]?.src ?? "";
  return true;
}
