import {t} from "./i18n.mjs?v=0.6.2";
export const ID = "kailers-living-login";
import {artURL} from "./presence.mjs?v=0.6.2";

export const themes = {
  original:["Original · Kailers", "#10161f","#17212b","#eee9df","#d6bb88",'Georgia, serif','"Segoe UI", sans-serif'],
  dnd:["Dungeons & Dragons", "#200f0e","#341718","#fff0d3","#ffba74",'"Modesto Condensed", "Palatino Linotype", Georgia, serif','Georgia, serif'],
  pf2e:["Pathfinder 2e", "#10172b","#202b46","#fff2d6","#edbd65",'"Amiri", Cambria, serif','"Signika", "Segoe UI", sans-serif'],
  wh40k:["Warhammer 40,000", "#0c100e","#252923","#ede9d4","#d0b576",'"Agency FB", Impact, "Arial Narrow", sans-serif','"Lucida Console", monospace'],
  rcana:["R.Cana", "#101115","#1b1c21","#f2eadc","#ff8966",'"Times New Roman", serif','Cambria, Georgia, serif'],
  draumarheim:["Draumarheim", "#081c26","#142f3a","#e2f5f2","#92d8d1",'Constantia, Palatino, Georgia, serif','"Trebuchet MS", sans-serif'],
  cthulhu:["Call of Cthulhu", "#0b1514","#162b24","#efebd4","#b5cc95",'"Courier New", monospace','"Book Antiqua", Georgia, serif'],
  vampire:["Vampire: The Masquerade", "#0c060c","#230e19","#f8e6e8","#ff7083",'Garamond, "Palatino Linotype", Georgia, serif','Georgia, serif'],
  red:["Cyberpunk RED", "#100b13","#211824","#fff7f9","#ff525f",'"Bruno Ace", "Arial Black", sans-serif','Consolas, monospace']
};
export const palette = s => {
  const [,bg,panel,ink,accent,heading,font]=themes[s.theme];
  return {bg,panel,ink,accent,...s.colors,heading,font};
};
export function worldDefaults(world, legacy) {
  if (legacy && world.id===legacy.worldId) return legacy;
  return {worldId:world.id,title:String(world.title||world.id).slice(0,128),enabled:true,characters:[],background:"",logo:""};
}
export const widgetLimit=15;
export function widgetPresets(config) {
  const site=config?.site;
  if (!site) return [];
  return [
    {type:"announcement",url:site.url+"#next",title:"",label:"",image:"",text:"",hidden:false},
    {type:"link",title:site.name||new URL(site.url).hostname,url:site.url,hidden:false},
    {type:"link",title:"Wiki",url:site.wikiUrl,hidden:false}
  ];
}
export function defaultScreen(config) {
  const legacy=!!config.site;
  return {theme:"original",colors:{},title:config.title,eyebrow:legacy?"FORCE MAJEURE":"",logo:config.logo||"",
    login:{x:legacy?0:50,y:50},schedule:{mode:legacy?"weekly":"off",weekday:0,hour:17,minute:30,
      utcOffsetMinutes:0,date:"",...config.schedule},widgets:widgetPresets(config)};
}
const base=new URL("../",import.meta.url);
function check(ok,msg) {if(!ok) throw new Error(msg);}
function line(value,max=128) {
  check(typeof value==="string" && value.length<=max,t("badLength"));
  return value.trim();
}
function media(src) {
  if (src==="") return "";
  artURL(src,base);
  return src;
}
function link(value) {
  const href=line(value,2048);
  if (!href) return "";
  let url;
  try {url=new URL(href);} catch {}
  check(url && ["https:","http:"].includes(url.protocol) && !url.username && !url.password,t("invalidURL"));
  return href;
}
function integer(n,min,max) {
  check(Number.isInteger(n) && n>=min && n<=max,t("range",{min,max}));
  return n;
}
export function validDate(str) {
  return /^\d{4}-\d\d-\d\d$/.test(str) && Number.isFinite(Date.parse(str)) && new Date(str).toISOString().slice(0,10)===str;
}
// Rebuild the public projection. Never serialize the editor's draft into the page.
export function publicScreen(s,config={}) {
  check(typeof s.theme==="string" && Object.hasOwn(themes,s.theme),t("chooseTheme"));
  const colors={};
  for(const key of ["bg","panel","ink","accent"]) if(s.colors[key]!==undefined) {
    check(typeof s.colors[key]==="string" && /^#[a-f0-9]{6}$/i.test(s.colors[key]),t("badColor"));
    colors[key]=s.colors[key];
  }
  const {mode,weekday,hour,minute,utcOffsetMinutes,date}=s.schedule;
  check(["once","weekly","off"].includes(mode) && (date==="" && mode!=="once" || typeof date==="string" && validDate(date)),t("badDate"));
  const schedule={mode,weekday:integer(weekday,0,6),hour:integer(hour,0,23),minute:integer(minute,0,59),
    utcOffsetMinutes:integer(utcOffsetMinutes,-720,840),date};
  const login={x:integer(s.login.x,0,100),y:integer(s.login.y,0,100)};
  // 0.5.0–0.5.1 stored one switch outside the list. Consume it once, never save it again.
  const source=s.feed===true?[...widgetPresets(config),...s.widgets]:s.widgets;
  check(Array.isArray(source) && source.length<=widgetLimit,t("widgetLimit",{count:widgetLimit}));
  let hasAnnouncement=false;
  const widgets=source.map(w=>{
    const type=w.type??"card",title=line(w.title),url=link(w.url),hidden=w.hidden===true;
    check(["card","link","announcement"].includes(type),t("badType"));
    if(type==="announcement"){
      check(config.site && !hasAnnouncement,t("badFeed"));
      hasAnnouncement=true;
    } else check(title,t("badTitle"));
    if(type==="link") {
      check(url,t("requiredLink"));
      return {type,title,url,hidden};
    }
    return {type,title,label:line(w.label),text:line(w.text,600),image:media(w.image),url,hidden};
  });
  const title=line(s.title);
  check(title,t("badWorld"));
  return {theme:s.theme,colors,title,eyebrow:line(s.eyebrow),logo:media(s.logo),login,schedule,widgets};
}
export function setupKey(worldId) {
  return ID+".setup:"+new URL("../",import.meta.url).pathname+":"+worldId;
}
export async function editorSources(config) {
  if(!config.site) {
    const defaults={backgrounds:[{src:"",label:t("gradient")}],sets:[],costumes:{}};
    // Optional public, world-specific wardrobe. Never publish hidden GM costumes.
    if (!config.characters?.length || !/^[a-zA-Z0-9_-]+$/.test(config.worldId)) return defaults;
    try {
      const res = await fetch(new URL("config/wardrobes.json",base),{cache:"no-store"});
      if (res.ok) {
        const catalog = await res.json();
        const wardrobe = Object.hasOwn(catalog,config.worldId) && catalog[config.worldId];
        if (wardrobe && typeof wardrobe === "object" && !Array.isArray(wardrobe)) defaults.wardrobe=wardrobe;
      }
    } catch { /* Missing optional data leaves the normal picker available. */ }
    return defaults;
  }
  const reply=await fetch(new URL("config/appearance.json",base),{cache:"no-store"});
  if(!reply.ok) throw new Error(t("readVariants"));
  const presets=await reply.json();
  presets.backgrounds.push({src:"",label:t("gradient")});
  return presets;
}
