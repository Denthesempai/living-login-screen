import {setLanguage,locale} from "./i18n.mjs?v=0.7.0";
/* Starts the artwork independently of Foundry; attaches the original form when ready. */
import {mountTheme, nativeAccountField, selectNativeAccount} from "./theme.mjs?v=0.7.0";
import {worldDefaults,publicScreen} from "./screen.mjs?v=0.7.0";
import {validateCharacters} from "./presence.mjs?v=0.7.0";
const baseURL = new URL("../", import.meta.url);
let cleanup = () => {};

function waitForJoin(signal) {
  return new Promise(resolve => {
    let timer;
    const observer = new MutationObserver(check);
    function finish(value) {clearTimeout(timer); observer.disconnect(); signal.removeEventListener('abort', abort); resolve(value);}
    function abort() {finish(null);}
    function check() {
      if (signal.aborted || (globalThis.game?.view && game.view !== 'join')) return finish(null);
      if (globalThis.game?.view === 'join' && game.socket && nativeAccountField()) finish(game);
    }
    observer.observe(document, {childList:true,subtree:true});
    signal.addEventListener('abort', abort, {once:true});
    timer = setTimeout(() => finish(null), 15000); // Failure recovery only; never delays mounting.
    check();
  });
}
function requestSnapshot(socket) {
  return new Promise((resolve, reject) => {
    if (!socket.connected) return reject(new Error("Disconnected"));
    const timer = setTimeout(() => reject(new Error("Presence request timed out")), 8000);
    socket.emit("getJoinData", data => {clearTimeout(timer); resolve(data);});
  });
}
async function start() {
  if (new URL(location.href).searchParams.get("kll") === "off") return;
  if (document.getElementById('kll-root')) return;
  const controller = new AbortController(), {signal} = controller;
  let stopped = false, inFlight = false, timer, theme, css, pendingSelection;
  const stop = () => {
    stopped = true; clearTimeout(timer); controller.abort(); theme?.destroy(); css?.remove();
    document.body.classList.remove('kll-enabled','kll-early','kll-hearth');
  };
  cleanup = stop;
  const ready = waitForJoin(signal);
  const raw=document.getElementById("kll-screen")?.content?.textContent;
  const view=raw?JSON.parse(raw):null;
  setLanguage(view?.language);
  const earlyLocale=locale();
  let config;
  if (!view || view.legacy) {
  const response = await fetch(new URL("config/kailers.json", baseURL), {cache:"no-store",signal});
  if (!response.ok) throw new Error("Login configuration unavailable");
  config = await response.json();
  } else config=worldDefaults({id:view.worldId,title:view.screen.title});
  if(view) {
    config.screen=publicScreen(view.screen,config);
    config.background=view.background;
    config.sharedBackgrounds=view.backgrounds??[];
    config.removedWardrobe=view.removedWardrobe??{};
    config.removedBackgrounds=view.removedBackgrounds??[];
  }
  const roster = document.getElementById("kll-roster")?.content?.textContent;
  if (roster) {
    try { config.characters = validateCharacters(JSON.parse(roster)); }
    catch { console.warn("Living Login Screen: using the default roster."); }
  }
  if (!config.enabled) {stop(); return;}
  const stylesheetURL = new URL('styles/join.css',baseURL);
  css = [...document.querySelectorAll('link[rel=stylesheet]')].find(link => new URL(link.href).pathname === stylesheetURL.pathname);
  if (!css) {css=document.createElement('link');css.rel='stylesheet';css.href=stylesheetURL.href;document.head.append(css);}
  if (!css.sheet) await new Promise((resolve,reject) => {css.addEventListener('load',resolve,{once:true});css.addEventListener('error',reject,{once:true});});
  const mount = () => {
    theme = mountTheme(config,{baseURL,onSelect:entry=>{
      if (!nativeAccountField()) {
        theme?.setSelectedAccount(entry.primaryUsername);
        pendingSelection=entry;
      } else {
        pendingSelection=undefined;
        selectNativeAccount(entry);
      }
    },onPlain:()=>{stop();const url=new URL(location.href);url.searchParams.set('kll','off');history.replaceState(null,'',url);}});

  };
  if (document.body.classList.contains('kll-early')) mount();
  const foundryGame = await ready;
  if (stopped) return;
  if (!foundryGame || config.worldId !== (foundryGame.world?.id ?? foundryGame.data?.world?.id)) {stop();return;}
  if(theme && locale()!==earlyLocale) {
    const classes=["kll-early","kll-hearth"].filter(name=>document.body.classList.contains(name));
    theme.destroy();theme=null;
    document.body.classList.add(...classes);
  }
  if (!theme) mount();
  theme.attachNativeForm();
  if (pendingSelection) selectNativeAccount(pendingSelection);
  const initial = foundryGame.data;
  if (Array.isArray(initial?.activeUsers)) theme.update(initial);
  if(view?.setup) {
    const {offerSetup}=await import("./setup.mjs?v=0.7.0");
    if(stopped) return;
    offerSetup(config,initial?.users??[],signal,draft=>{
      theme.destroy();
      Object.assign(config,{characters:draft.characters,background:draft.background,screen:draft.screen});
      document.body.classList.remove("kll-early");
      document.body.classList.toggle("kll-hearth",draft.background==="assets/backgrounds/hearth.png");
      mount();theme.update(initial);
    });
  }
  const refresh = async () => {
    if (stopped || inFlight) return;
    clearTimeout(timer); inFlight = true;
    try {
      const data = await requestSnapshot(foundryGame.socket);
      if (stopped) return;
      if (data.world?.id !== config.worldId) {stop();return;}
      if (!Array.isArray(data.users) || !Array.isArray(data.activeUsers)) throw new Error("Invalid presence snapshot");
      theme.update(data);
    } catch {if (!stopped) theme.setConnection(false);}
    finally {
      inFlight = false;
      if (!stopped) timer = setTimeout(refresh, document.hidden ? 10000 : Math.max(1000,config.pollMs ?? 2000));
    }
  };
  window.addEventListener('focus',refresh,{signal});
  window.addEventListener('pagehide',stop,{once:true,signal});
  await refresh();
}
const bootstrapKey=Symbol.for('kailers-living-login.bootstrap');
if (!globalThis[bootstrapKey]) {
  globalThis[bootstrapKey]=true;
  start().catch(error=>{cleanup();console.warn('Living Login Screen: native login preserved.',error);});
}
