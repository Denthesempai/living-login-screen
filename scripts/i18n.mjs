// The join page is rendered before Foundry initializes module translations.
// Use the same catalogs as the in-world UI, without changing Foundry's own locale.
import en from "../lang/en.json?v=0.5.2" with {type:"json"};
import ru from "../lang/ru.json?v=0.5.2" with {type:"json"};
import es from "../lang/es.json?v=0.5.2" with {type:"json"};
import de from "../lang/de.json?v=0.5.2" with {type:"json"};

const catalogs={en,ru,es,de};
let fallback="en";
export function setLanguage(code) {
  fallback=code||"en";
}
export function locale() {
  const game=globalThis.game;
  const code=game?.i18n?.lang || game?.data?.options?.language || fallback;
  try {return Intl.getCanonicalLocales(String(code).replaceAll("_","-"))[0]||"en";}
  catch {return "en";}
}
export function t(key,params={}) {
  const i18n=globalThis.game?.i18n;
  const fullKey="LLS."+key;
  const lang=locale().split("-")[0];
  const localized=i18n?.translations && i18n.has?.(fullKey,false) ? i18n.localize(fullKey) : undefined;
  const text=localized || catalogs[lang]?.LLS[key] || en.LLS[key] || key;
  return text.replace(/\{(\w+)\}/g,(token,name)=>params[name]??token);
}
export function weekdayNames() {
  const formatter=new Intl.DateTimeFormat(locale(),{weekday:"short",timeZone:"UTC"});
  return Array.from({length:7},(_,i)=>formatter.format(new Date(Date.UTC(2023,0,1+i))));
}
