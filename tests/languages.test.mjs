import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {t,setLanguage,locale,weekdayNames} from "../scripts/i18n.mjs?v=0.5.2";
import {sessionTimeLabel} from "../scripts/schedule.mjs";
const read=async name=>JSON.parse(await readFile(new URL("../"+name,import.meta.url),"utf8"));
test("all declared catalogs have identical keys and formatting arguments",async()=>{
  const keys=(await read("lang/en.json")).LLS;
  const tokens=s=>s.match(/\{\w+\}/g)?.sort()??[];
  for(const entry of (await read("module.json")).languages){
    const data=(await read(entry.path)).LLS;
    assert.deepEqual(Object.keys(data).sort(),Object.keys(keys).sort());
    for(const key of Object.keys(keys)){
      assert.ok(data[key].trim());
      assert.deepEqual(tokens(data[key]),tokens(keys[key]),entry.lang+" "+key);
    }
  }
});
test("pre-login language, Foundry settings, regional variants and English fallback",()=>{
  setLanguage("de-DE");
  assert.equal(t("menu"),"Anmeldung konfigurieren");
  globalThis.game={data:{options:{language:"es_MX"}}};
  try {
    assert.equal(t("sessionTab"),"Sesión y widgets");
    assert.equal(weekdayNames().length,7);
    game.i18n={lang:"ru-RU"};
    assert.equal(t("variant"),"Вариант");
    game.i18n.lang="en-US";
    assert.equal(t("variant"),"Variant");
    assert.match(sessionTimeLabel(new Date("2026-12-09"),{},"UTC"),/^Next session: Sunday/);
    game.i18n.lang="fr-FR";
    assert.equal(t("sessionTab"),"Session & widgets");
    assert.equal(locale(),"fr-FR");
    assert.match(sessionTimeLabel(new Date("2026-12-09"),{},"UTC"),/Dimanche/);
    game.i18n={lang:"fr",translations:{},has:key=>key==="LLS.variant",localize:()=>"Variante"};
    assert.equal(t("variant"),"Variante");
    assert.equal(t("link"),"Link");
  } finally {delete globalThis.game;setLanguage("en");}
});
