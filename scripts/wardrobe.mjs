import {markEmblem, decorateSelect, refreshEmblem} from "./emblems.mjs?v=0.7.0";
import {t} from "./i18n.mjs?v=0.7.0";
import {artURL, validateCharacters} from "./presence.mjs?v=0.7.0";
import {ID} from "./screen.mjs?v=0.7.0";

// Match artwork before falling back to an original slot with a GM-supplied image.
// A second figure under one account keeps its own choices.
export function findCollection(entry, index, wardrobe) {
  const match = Object.keys(wardrobe).find(key =>
    wardrobe[key].variants.some(v => v.src === entry.art[index].src));
  if (match) return match;
  const bound = Object.keys(wardrobe).find(key => {
    const binding = wardrobe[key].binding;
    return binding?.id === entry.id && binding.index === index;
  });
  if (bound) return bound;
  if (index === 0) {
    if (Object.hasOwn(wardrobe, entry.id)) return entry.id;
    if (entry.art.length === 1) {
      const name = entry.label.trim().toLowerCase().split(/\s/)[0];
      return Object.keys(wardrobe).find(key => wardrobe[key].label.toLowerCase() === name);
    }
  }
}

export function wardrobeFields(config, presets) {
  const fields = [];
  const removed = new Set(config.removedBackgrounds ?? []);
  const backgrounds = presets.backgrounds.filter(b => b.id && b.src && !removed.has(b.src) && !removed.has(b.alias));
  for (const choice of config.sharedBackgrounds ?? []) {
    if (removed.has(choice.src)) continue;
    const index = backgrounds.findIndex(b=>b.src === choice.src || b.alias === choice.src);
    if (index < 0) backgrounds.push(choice);
    else backgrounds[index] = {...choice,id:backgrounds[index].id};
  }
  if (backgrounds.length) fields.push({key:"background", label:t("background"), options:backgrounds});
  const catalog = presets.wardrobe ?? {};
  for (const entry of config.characters) {
    for (const [index] of entry.art.entries()) {
      const kind = findCollection(entry, index, catalog);
      if (!kind) continue;
      const {label, variants, sharedHeight} = catalog[kind];
      const byEntry = Object.hasOwn(config.removedWardrobe ?? {},entry.id) ? config.removedWardrobe[entry.id] : {};
      const blocked = Object.hasOwn(byEntry,kind) ? byEntry[kind] : [];
      const options = variants.filter(v=>!blocked.includes(v.id));
      if (!options.length) continue;
      fields.push({key:entry.id + ":" + index + ":" + kind, entryId:entry.id, index, kind,
        label:entry.art.length > 1 ? label : entry.label, options, sharedHeight});
    }
  }
  return fields;
}

// Only known IDs from the public catalog are eligible. Never load a URL from storage.
export function choicesFor(fields, raw) {
  return Object.fromEntries(fields.flatMap(({key,options}) =>
    options.some(v => v.id === raw?.[key]) ? [[key, raw[key]]] : []));
}

// Do not accept extra properties from a catalog's fit object.
export function fitOutfit(art,option,sharedHeight) {
  if (art.src===option.src) return {...art};
  const next={...art,src:option.src,bounds:option.bounds};
  for (const key of ["heightCm","displayScale","widthScale","positionCm","z"]) {
    if (option.fit?.[key] !== undefined) next[key]=option.fit[key];
  }
  if (art.sharedHeight ?? sharedHeight) next.heightCm=art.heightCm;
  return next;
}

export function dress(config, fields, choices) {
  const characters = config.characters.map(entry => ({...entry,art:entry.art.map(a=>({...a}))}));
  let background = config.background;
  for (const field of fields) {
    const option = field.options.find(v => v.id === choices[field.key]);
    if (!option) continue;
    if (field.key === "background") background = option.src;
    else {
      const entry = characters.find(c => c.id === field.entryId);
      entry.art[field.index]=fitOutfit(entry.art[field.index],option,field.sharedHeight);
    }
  }
  // Keep the first figure visible when a paired outfit changes width.
  for (const [i,entry] of characters.entries()) {
    if (entry.art.length !== 2) continue;
    const [companion,hero] = entry.art;
    const pair = fields.filter(f=>f.entryId===entry.id);
    if (!pair[1]?.options.some(v=>v.partnerId)) continue;
    const [first,second]=pair.map(f=>f.options.find(v=>v.id===choices[f.key]) ??
      f.options.find(v=>v.src===entry.art[f.index].src));
    const matched=first && second && (second.partnerId ?? second.id)===first.id;
    if (matched || hero.placement || companion.placement || hero.positionCm === undefined ||
        !entry.art.some((a,k)=>a.src !== config.characters[i].art[k].src)) continue;
    const width = companion.heightCm * (companion.displayScale ?? 1) * (companion.widthScale ?? 1) * companion.bounds.width / companion.bounds.height;
    hero.positionCm = Math.min(600, Math.max(hero.positionCm, (companion.positionCm ?? 0) + width * .81));
  }
  validateCharacters(characters);
  return {characters,background};
}

export function installWardrobe({config, presets, root, plain, baseURL, signal, render}) {
  const fields = wardrobeFields(config, presets);
  if (!fields.length || signal.aborted) return;
  for (const field of fields) for (const v of field.options) artURL(v.src,baseURL);
  const key = ID + ".wardrobe:" + new URL(baseURL).pathname + ":" + config.worldId;
  let saved = {};
  try { saved = choicesFor(fields,JSON.parse(localStorage.getItem(key))); } catch { /* private browsing */ }
  const node = (tag,text) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    return el;
  };
  function button(label, action) {
    const b = node("button",t(label));
    b.type = "button";
    b.addEventListener("click",action,{signal});
    return b;
  }
  const panel = node("dialog");
  panel.className = "kll-wardrobe";
  panel.id = "kll-wardrobe";
  panel.setAttribute("aria-labelledby","kll-wardrobe-title");
  const title = node("h2",t("wardrobe"));
  title.id = "kll-wardrobe-title";
  const note = node("p",t("personalView"));
  note.setAttribute("role","status");
  const controls = new Map();
  function read() {
    return choicesFor(fields,Object.fromEntries([...controls].map(([key,list])=>[key,list.value])));
  }
  function show(choices) {
    render(dress(config,fields,choices));
  }
  function fill(choices) {
    for (const [key,list] of controls) {
      list.value = choices[key] ?? "";
      refreshEmblem(list);
    }
    show(choices);
  }
  const open = button("wardrobe",()=>{
    fill(saved);
    root.classList.add("kll-fitting");
    if (window.matchMedia("(max-width: 1100px)").matches) window.scrollTo({top:0,behavior:"instant"});
    panel.showModal();
  });
  open.className = "kll-wardrobe-open";
  open.setAttribute("aria-haspopup","dialog");
  open.setAttribute("aria-controls",panel.id);
  panel.append(title,note);
  for (const {key,label,options} of fields) {
    const row = node("label");
    const list = node("select");
    list.dataset.slot = key;
    const gm = new Option(t("gmChoice"),"");
    list.add(gm);
    for (const option of options) {
      const name = option.id === "base" ? t("base") : option.id === "new-year" ? t("winter") : option.label;
      const item = new Option(name,option.id);
      markEmblem(item,option.emblem);
      list.add(item);
    }
    decorateSelect(list);
    controls.set(key,list);
    row.append(node("span",label),list);
    panel.append(row);
    list.addEventListener("change",()=>show(read()),{signal});
  }
  function finish() {
    root.classList.remove("kll-fitting");
    panel.close();
    open.focus({preventScroll:true});
  }
  const cancel = () => {show(saved);finish();};
  let temporary = false;
  const save = button("save",()=>{
    saved = read();
    if (temporary) return finish();
    try {
      if (Object.keys(saved).length) localStorage.setItem(key,JSON.stringify(saved));
      else localStorage.removeItem(key);
    } catch {
      temporary = true;
      note.textContent = t("temporaryView");
      save.textContent = t("close");
      return;
    }
    finish();
  });
  const actions = node("footer");
  actions.append(button("resetView",()=>fill({})),button("cancelView",cancel),save);
  panel.append(actions);
  panel.addEventListener("cancel",e=>{e.preventDefault();cancel();},{signal});
  signal.addEventListener("abort",()=>panel.remove(),{once:true});
  if (Object.keys(saved).length) show(saved);
  const bar = node("div");
  bar.className = "kll-view-actions";
  plain.replaceWith(bar);
  bar.append(open,plain);
  document.body.append(panel);
}
