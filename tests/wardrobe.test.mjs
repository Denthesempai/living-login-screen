import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {editorSources} from "../scripts/screen.mjs";
import {choicesFor, wardrobeFields, dress} from "../scripts/wardrobe.mjs";
test("documented public wardrobe works only in the matching world and does not change the GM roster",async t=>{
  const doc=await readFile(new URL("../docs/wardrobes.md",import.meta.url),"utf8");
  const sample=JSON.parse(doc.split("```json")[1].split("```")[0]);
  t.mock.method(globalThis,"fetch",async url=>{
    assert.ok(url.pathname.endsWith("/config/wardrobes.json"));
    return {ok:true,json:async()=>sample};
  });
  const art={...sample.example.mira.variants[0],src:"@data/hero.png",heightCm:168};
  const config={worldId:"example",characters:[{id:"hero-42",label:"Mira Reed",usernames:["Player"],primaryUsername:"Player",art:[art]}]};
  const fields=wardrobeFields(config,await editorSources(config));
  assert.equal(fields.length,1);
  const key=fields[0].key;
  assert.deepEqual(choicesFor(fields,{[key]:"@data/unknown.png"}),{});
  assert.equal(dress(config,fields,{[key]:"coat"}).characters[0].art[0].src,"@data/shared-art/mira-coat.png");
  assert.equal(config.characters[0].art[0].src,"@data/hero.png");
  assert.deepEqual(wardrobeFields(config,await editorSources({...config,worldId:"other"})),[]);
});
