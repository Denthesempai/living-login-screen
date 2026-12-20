import {t,locale} from "./i18n.mjs?v=0.6.7";
import {resolveEntry, validateConfig, artURL} from "./presence.mjs?v=0.6.7";
import {defaultScreen,palette,publicScreen,editorSources} from "./screen.mjs?v=0.6.7";
import {installWardrobe} from "./wardrobe.mjs?v=0.6.7";
import {createWidgets} from "./widgets.mjs?v=0.6.7";
import {calculateLayout,sceneLayout} from "./layout.mjs?v=0.6.7";
import {sessionTimeLabel, nextSessionInstant} from "./schedule.mjs?v=0.6.7";

/** Adds artwork around the real form. Does not clone, replace, or submit that form. */
export function mountTheme(config, {baseURL, onSelect, onPlain = () => {}, offlineDelayMs = config.offlineDelayMs ?? 4000} = {}) {
  const screen=publicScreen(config.screen??defaultScreen(config),config);
  config={...config,screen,title:screen.title,logo:screen.logo,schedule:screen.schedule};
  validateConfig(config);
  const scene=screen.login.x!==0 || config.characters.some(c=>c.art.some(a=>a.placement));
  const empty=!config.characters.length;
  if (document.getElementById("kll-root")) throw new Error("Login theme already mounted");
  const controller = new AbortController();
  let backdrop, shell;
  const signal = controller.signal;
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const root = el("section", "kll-root"); root.id = "kll-root";
  root.setAttribute("aria-label", t("login"));
  const body=document.body;
  body.dataset.lls=screen.theme;
  body.classList.toggle("lls-scene",scene);
  body.classList.toggle("lls-empty",empty);
  const vars={...palette(screen),fx:screen.login.x/100,fy:screen.login.y/100,x:screen.login.x+"%",y:screen.login.y+"%"};
  for(const [key,value] of Object.entries(vars)) body.style.setProperty("--lls-"+key,value);
  const heading = el("header", "kll-heading");
  const title = el("h1", "kll-title");
  const logo = el("img", "kll-logo"); if(config.logo) logo.src = artURL(config.logo,baseURL); logo.alt = config.title;
  logo.addEventListener("error", () => {title.textContent = config.title;}, {signal});
  if(config.logo) title.append(logo); else title.textContent=config.title;
  const sessionTime = el("p", "kll-session-time");
  const updateClock = () => {
    const now = new Date(), text = sessionTimeLabel(now, config.schedule);
    if (sessionTime.textContent !== text) sessionTime.textContent = text;
    sessionTime.hidden=!text;
    if(text) sessionTime.title = new Intl.DateTimeFormat(locale(), {dateStyle:'full', timeStyle:'short'}).format(nextSessionInstant(now, config.schedule));
  };
  updateClock();
  const clockTimer = setInterval(updateClock, 30000);
  window.addEventListener("focus", updateClock, {signal});
  const brand = el("div", "kll-brand");
  if(screen.eyebrow) brand.append(el("span","kll-eyebrow",screen.eyebrow));
  brand.append(title);
  heading.append(sessionTime);
  const connection = el("p", "kll-connection", t("checking"));
  connection.setAttribute("role", "status"); connection.setAttribute("aria-live", "polite");
  if(!empty) heading.append(connection);
  const stage = el("div", "kll-stage");
  const items = new Map();
  const hitMasks = new WeakMap();
  const stateText = {online: t("online"), offline: t("offline"), unknown: t("unknown"), unavailable: t("unavailable")};
  const original = config;
  function makeFigure(entry, art, button) {
    const figure = el("span", "kll-figure");
    figure.dataset.heightCm = art.heightCm;
    figure.dataset.displayHeightCm = art.heightCm * (art.displayScale ?? 1) * (entry.displayScale ?? 1);
    figure.dataset.art = art.src;
    figure.style.zIndex = art.z ?? 0;
    const imageURL = artURL(art.src, baseURL);
    for (const cls of ["kll-shadow", "kll-color"]) {
      const img = el("img", cls); img.src = imageURL; img.alt = "";
      img.style.width = art.bounds.imageWidth / art.bounds.width * 100 + "%";
      img.style.height = art.bounds.imageHeight / art.bounds.height * 100 + "%";
      img.style.left = -art.bounds.x / art.bounds.width * 100 + "%";
      img.style.top = -art.bounds.y / art.bounds.height * 100 + "%";
      img.draggable = false; img.decoding = "async";
      img.addEventListener("error", () => {
        if (figure.isConnected) button.classList.add("kll-asset-error");
      }, {once:true});
      if (cls === "kll-color") img.addEventListener("load", () => {
        // Small alpha-only hit map: overlapped PNG rectangles must not select the wrong player.
        try {
          const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = Math.round(256 * img.naturalHeight / img.naturalWidth);
          const context = canvas.getContext('2d', {willReadFrequently:true}); context.drawImage(img, 0, 0, canvas.width, canvas.height);
          hitMasks.set(figure, {pixels:context.getImageData(0,0,canvas.width,canvas.height).data, width:canvas.width, height:canvas.height, bounds:art.bounds});
        } catch { /* Caption and bounding-box selection remain available if a browser blocks canvas. */ }
      }, {once:true});
      figure.append(img);
    }
    return figure;
  }
  for (const entry of config.characters) {
    const button = el("button", "kll-character");
    button.type = "button"; button.dataset.character = entry.id; button.dataset.state = "unknown";
    button.style.setProperty("--accent", entry.accent ?? "#d8b274");
    const figures = entry.art.map(art=>makeFigure(entry,art,button));
    button.append(...figures);
    const caption = el("span", "kll-caption");
    const state = el("span", "kll-state", stateText.unknown);
    const accountLabel = entry.primaryUsername + (entry.usernames.length > 1 ? " / +" + (entry.usernames.length - 1) : "");
    caption.append(el("span", "kll-name", entry.label), el("span", "kll-account", accountLabel), state);
    caption.querySelector(".kll-name").dataset.error=t("noArt");
    button.append(caption);
    button.setAttribute("aria-label", t("selectHero",{name:entry.label,user:entry.primaryUsername}));
    button.addEventListener("click", () => onSelect?.(entry), {signal});
    stage.append(button);
    items.set(entry.id, {entry, button, state, figures, timer: null, target: "unknown"});
  }
  function itemAt(x, y) {
    const contains = r => x >= r.left && x < r.right && y >= r.top && y < r.bottom;
    for (const item of [...items.values()].reverse()) {
      for (const figure of [...item.figures].sort((a,b) => Number(b.style.zIndex)-Number(a.style.zIndex))) {
        const rect = figure.getBoundingClientRect(); if (!contains(rect)) continue;
        const mask = hitMasks.get(figure); if (!mask) return item;
        const sx = mask.bounds.x + (x-rect.left)/rect.width * mask.bounds.width;
        const sy = mask.bounds.y + (y-rect.top)/rect.height * mask.bounds.height;
        const mx = Math.min(mask.width-1, Math.max(0, Math.floor(sx / mask.bounds.imageWidth * mask.width)));
        const my = Math.min(mask.height-1, Math.max(0, Math.floor(sy / mask.bounds.imageHeight * mask.height)));
        if (mask.pixels[(my*mask.width+mx)*4+3] >= 24) return item;
      }
      if (contains(item.button.querySelector('.kll-caption').getBoundingClientRect())) return item;
    }
    return null;
  }
  function preview(item) {
    for (const candidate of items.values()) candidate.button.dataset.preview = String(candidate === item);
    stage.dataset.hovering = String(!!item);
  }
  function setSelectedAccount(username) {
    const name=String(username??'').trim();
    for (const item of items.values()) {
      const selected=item.entry.usernames.includes(name);
      item.button.dataset.selected=String(selected);
      item.button.setAttribute('aria-pressed',String(selected));
    }
  }
  function syncSelectionFromForm() {
    const field = nativeAccountField();
    if (field) setSelectedAccount(selectedUsername(field));
  }
  for (const event of ['input','change','focusin']) document.addEventListener(event,syncSelectionFromForm,{signal});
  window.addEventListener('focus',syncSelectionFromForm,{signal});
  stage.addEventListener('pointermove', event => preview(itemAt(event.clientX,event.clientY)), {signal});
  stage.addEventListener('pointerleave', () => preview(null), {signal});
  stage.addEventListener('click', event => {
    if (event.detail === 0) return; // Keyboard and accessibility activation use the named button.
    const item = itemAt(event.clientX,event.clientY);
    event.preventDefault(); event.stopPropagation();
    if (item) onSelect?.(item.entry);
  }, {capture:true, signal});
  const hint = el("p", "kll-instruction", t("hint"));
  const plain = el("button", "kll-plain", t("plain")); plain.type = "button";
  plain.addEventListener("click", () => {destroy(); onPlain();}, {signal});
  const viewport = el("div", "kll-stage-viewport");
  // Keep the entire five-account party visible on a phone. Scroll only for
  // larger rosters where a caption would no longer be a usable touch target.
  if(!scene) stage.style.minWidth = config.characters.length * 52 + "px";
  viewport.append(stage);
  root.append(viewport, hint, plain);
  // Move the existing logo, leaving the early shell and native login form in place.
  const compact = window.matchMedia("(max-width: 1100px)");
  const placeBrand = () => (compact.matches ? root : heading).prepend(brand);
  placeBrand();
  compact.addEventListener("change",placeBrand,{signal});
  document.body.prepend(root);
  let nativeContainer = document.querySelector('form[name="join"]')?.closest('#join-game');
  if (!nativeContainer) {
    shell = el('aside', ''); shell.id = 'kll-join-shell';
    const loading = el('div', 'application framed kll-form-loading', t("loading"));
    loading.setAttribute('role','status'); shell.append(loading); document.body.append(shell);
  }
  (nativeContainer ?? shell).prepend(heading);
  document.body.classList.add("kll-enabled");
  function alignGround(floor) {
    if (!backdrop?.classList.contains("kll-location") || empty) return;
    // The painted pavement starts at 62–72% of the image. Keep the baseline
    // a little below that, even when the form stacks underneath the lineup.
    const feet = stage.getBoundingClientRect().bottom - floor + (compact.matches ? window.scrollY : 0);
    backdrop.style.setProperty("--kll-scene-height", Math.ceil(feet / .79) + "px");
  }
  function resize() {
    if(scene) {
      const groups=sceneLayout(config,stage.clientWidth,stage.clientHeight,compact.matches);
      for(const [index,g] of groups.entries()) {
        const {button,figures}=items.get(g.id);
        Object.assign(button.style,{inset:"0",width:"100%",height:"100%",zIndex:index});
        button.style.setProperty("--caption-width",g.captionWidth+"px");
        Object.assign(button.querySelector(".kll-caption").style,{left:g.center+"px",bottom:g.bottom+"px"});
        g.figures.forEach((f,i)=>Object.assign(figures[i].style,{
          left:f.left+"px",bottom:f.bottom+"px",width:f.width+"px",height:f.height+"px"
        }));
      }
      alignGround(groups[0]?.figures[0].bottom ?? 0);
      return;
    }
    const layout = calculateLayout(config, stage.clientWidth, stage.clientHeight);
    alignGround(layout.floor);
    stage.style.setProperty("--floor", layout.floor + "px");
    for (const [index, group] of layout.groups.entries()) {
      const item = items.get(group.id);
      item.button.style.left = group.left + "px"; item.button.style.width = group.width + "px"; item.button.style.height = group.height + "px";
      item.button.style.zIndex = index;
      item.button.style.setProperty("--caption-width", group.captionWidth + "px");
      for (let i = 0; i < group.figures.length; i++) {
        const figure = item.figures[i], box = group.figures[i];
        figure.style.left = box.left + "px"; figure.style.width = box.width + "px"; figure.style.height = box.height + "px";
      }
    }
  }
  const observer = new ResizeObserver(resize); observer.observe(stage); observer.observe(brand); resize();

  const {cards,setNextSession}=createWidgets(config,baseURL,signal);
  function attachNativeForm() {
    const form = document.querySelector('form[name="join"]');
    nativeContainer = form?.closest('#join-game');
    if (!nativeContainer) return false;
    nativeContainer.prepend(heading);
    (form.closest('#join-game-form') ?? form).after(...cards);
    shell?.remove(); shell = null;
    syncSelectionFromForm();
    return true;
  }
  if (!attachNativeForm()) shell.append(...cards);
  function setBackdrop(src) {
    if (!src) {
      backdrop?.remove(); backdrop = null;
      root.classList.remove("kll-with-background");
      body.classList.remove("kll-hearth");
      return;
    }
    const url = new URL(artURL(src, baseURL));
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    if (!backdrop) {
      backdrop = el('div', 'kll-backdrop'); backdrop.setAttribute('aria-hidden','true');
      backdrop.style.backgroundImage = `radial-gradient(ellipse at var(--lls-x) var(--lls-y), var(--lls-bg), transparent 49%), linear-gradient(0deg, color-mix(in srgb,var(--lls-bg) 65%,transparent), transparent 60%), var(--kll-background, url(${JSON.stringify(url.href)}))`;
      document.body.prepend(backdrop); root.classList.add('kll-with-background');
    }
    // Override the server's early CSS only for a personal choice.
    if (src === original.background) backdrop.style.removeProperty("--kll-background");
    else backdrop.style.setProperty("--kll-background","url("+JSON.stringify(url.href)+")");
    body.classList.toggle("kll-hearth",src === "assets/backgrounds/hearth.png");
    backdrop.classList.toggle("kll-location",/^assets\/backgrounds\/(?!hearth\.|rift-ui\.)/.test(src));
  }
  setBackdrop(config.background);
  resize();
  function renderAppearance({characters,background}) {
    if (background !== config.background) setBackdrop(background);
    for (const entry of characters) {
      const {button,figures} = items.get(entry.id);
      entry.art.forEach((art,index)=>{
        if (figures[index].dataset.art === art.src) return;
        const figure = makeFigure(entry,art,button);
        button.classList.remove("kll-asset-error");
        figures[index].replaceWith(figure);
        figures[index] = figure;
      });
    }
    config = {...config,characters,background};
    resize();
  }
  // This optional catalog must never block the native form or presence updates.
  if (config.site || config.sharedBackgrounds?.length || config.characters.length) editorSources(config).then(presets=>{
    installWardrobe({config:original,presets,root,plain,baseURL,signal,render:renderAppearance});
  }).catch(error=>{if (!signal.aborted) console.warn("Living Login Screen: wardrobe unavailable",error);});
  let destroyed = false;
  function apply(item, state) {
    item.button.dataset.state = state;
    item.state.textContent = stateText[state];
  }
  function update(snapshot) {
    if (destroyed) return;
    syncSelectionFromForm();
    setNextSession(snapshot?.kailersLivingLogin?.nextSession);
    for (const item of items.values()) {
      const result = resolveEntry(item.entry, snapshot);
      if (result.state === "unknown") {setConnection(false); continue;}
      item.target = result.state;
      if (result.state === "online") {
        clearTimeout(item.timer); item.timer = null; apply(item, "online");
      } else if (item.button.dataset.state === "online" && result.state === "offline" && offlineDelayMs > 0) {
        if (!item.timer) item.timer = setTimeout(() => {
          item.timer = null;
          if (item.target === "offline") apply(item, "offline");
        }, offlineDelayMs);
      } else {clearTimeout(item.timer); item.timer = null; apply(item, result.state);}
    }
    if (Array.isArray(snapshot?.activeUsers) && Array.isArray(snapshot?.users)) {
      const count = config.characters.filter(e => resolveEntry(e, snapshot).state === "online").length;
      setConnection(true, t("count",{count,total:config.characters.length}));
    }
  }
  function setConnection(ok, message) {
    if (destroyed) return;
    root.dataset.connection = ok ? "connected" : "reconnecting";
    connection.textContent = message ?? (ok ? t("connected") : t("reconnecting"));
    // Unknown transport state must not turn a previously connected player offline.
    if (!ok) for (const item of items.values()) {clearTimeout(item.timer); item.timer = null;}
  }
  function destroy() {
    if (destroyed) return; destroyed = true;
    controller.abort();
    clearInterval(clockTimer); observer.disconnect(); cards.forEach(card=>card.remove());
    delete body.dataset.lls;
    body.classList.remove("lls-scene","lls-empty");
    for(const key of Object.keys(vars)) body.style.removeProperty("--lls-"+key);
    heading.remove(); backdrop?.remove();
    for (const item of items.values()) clearTimeout(item.timer);
    root.remove(); shell?.remove(); document.body.classList.remove("kll-enabled", "kll-early", "kll-hearth");
  }
  return {root, update, setConnection, setNextSession, setSelectedAccount, attachNativeForm, destroy};
}

// Older v14 builds use names. The native dropdown in 14.371 posts user IDs.
export function nativeAccountField() {
  return document.querySelector('form[name="join"] :is(select[name="userId"], input[name="username"])');
}

export function selectedUsername(field) {
  if (field.name !== "userId" || !field.value) return field.value;
  return field.selectedOptions[0]?.textContent.trim() ?? "";
}

export function selectNativeAccount(entry) {
  const input = nativeAccountField();
  if (!input || input.disabled) return false;
  let value = entry.primaryUsername;
  if (input.name === "userId") {
    const matches = Array.from(input.options).filter(o => o.value && o.textContent.trim() === value);
    if (matches.length !== 1 || matches[0].disabled) return false;
    value = matches[0].value;
  }
  const password = input.form.querySelector('input[name="password"]');
  if (input.value !== value && password) password.value = "";
  input.value = value;
  input.dispatchEvent(new Event("input", {bubbles: true}));
  input.dispatchEvent(new Event("change", {bubbles: true}));
  password?.focus();
  return true;
}
