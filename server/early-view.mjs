import {readFileSync} from 'node:fs';
import {artURL,publicRoster} from '../scripts/presence.mjs';
import {ID,publicScreen,defaultScreen,worldDefaults} from '../scripts/screen.mjs';
import {publicBackgrounds} from '../scripts/backgrounds.mjs';
const root=new URL('../',import.meta.url);
const readJSON=(name,fallback)=>{try{return JSON.parse(readFileSync(new URL(name,root),'utf8'));}catch{return fallback;}};

const parse=value=>typeof value==="string"?JSON.parse(value):value;
export async function readAppearance(worldId, plain, settings = globalThis.db?.Setting, title = globalThis.game?.world?.title) {
  if (!settings || plain || !worldId) return {};
  const legacy=readJSON("config/kailers.json",{});
  const config=worldDefaults({id:worldId,title},legacy);
  if (!config.enabled) return {};
  try {
    const enabled=parse(await settings.getValue("core.moduleConfiguration"))?.[ID];
    // Preserve the installed pre-0.5 standalone Kailers view unless explicitly disabled.
    if (enabled!==true && (!config.site || enabled===false)) return {};
    const saved=parse(await settings.getValue(ID+".roster"));
    const configured=saved?.version===1;
    const screen=publicScreen(configured && saved.screen || defaultScreen(config),config);
    screen.widgets=screen.widgets.filter(w=>!w.hidden);
    const background=configured && typeof saved.background==="string"?saved.background:config.background;
    if(background) artURL(background,root);
    const roster=JSON.stringify(configured?publicRoster(saved):config.characters);
    const setup=enabled===true && !configured;
    const backgrounds=configured?publicBackgrounds(saved):[];
    // Publish only selection IDs, never private roster entries or deleted asset paths.
    const removedWardrobe=Object.fromEntries((configured?saved.characters:[]).filter(e=>e.removedWardrobe)
      .map(e=>[e.id,e.removedWardrobe]));
    const removedBackgrounds=(configured?saved.removedBackgrounds??[]:[]).filter(src=>typeof src==="string" && !src.startsWith("@data/"));
    return {roster,background,view:{worldId,screen,background,backgrounds,removedWardrobe,removedBackgrounds,setup,legacy:!!config.site,language:globalThis.config?.options?.language??"en"}};
  } catch {return {};}
}

// Compatibility with the 0.3 adapter during upgrades.
export async function readRoster(...args) {
  return (await readAppearance(...args)).roster;
}

function backgroundStyle(src,base) {
  if (!src) return "";
  try {
    const url=new URL(artURL(src,"http://kll.invalid"+base));
    return "url("+JSON.stringify(url.pathname)+")";
  } catch { return ""; }
}

/** Prepare only the enabled world's join view; authentication remains in core. */
export function decorateJoinView(options,{worldId,routePrefix='',plain=false,background,view,config=readJSON('config/kailers.json',{}),version=readJSON('module.json',{}).version??'0.2.2'}={}) {
  if(plain || (view ? view.worldId!==worldId : !config.enabled || config.worldId!==worldId))return options;
  if(view) config={background:view.background};
  const prefix='/'+routePrefix.split('/').filter(Boolean).join('/');
  const base=(prefix==='/'?'':prefix)+'/modules/kailers-living-login/';
  const script=base+'scripts/join-bootstrap.mjs?v='+encodeURIComponent(version);
  const css=base+'styles/join.css?v='+encodeURIComponent(version);
  const image = backgroundStyle(background,base) || backgroundStyle(config.background,base) || "none";
  return {...options,...(view?{kllScreen:JSON.stringify(view)}:{}),
    bodyClass:(options.bodyClass??'')+' kll-enabled kll-early'+(image.includes('/assets/backgrounds/hearth.png')?' kll-hearth':''),
    scripts:[{src:script,type:'module',isModule:true,priority:-1},...(options.scripts??[])],
    styles:{...options.styles,core:[...(options.styles?.core??[]),{src:css,type:'style'}]},
    inlineStyles:(options.inlineStyles??'')+`\nbody.kll-early {--kll-background:${image}; background: #10161f var(--kll-background) var(--kll-position,center) / var(--kll-size,cover) fixed !important;} body.kll-early #main-background {display:none !important;}`
  };
}
