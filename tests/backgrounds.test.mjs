import test from "node:test";
import assert from "node:assert/strict";
import {prepareDraft} from "../scripts/appearance.mjs";
import {putBackground,removeBackground,publicBackgrounds} from "../scripts/backgrounds.mjs";
import {readAppearance} from "../server/early-view.mjs";
import {wardrobeFields,dress} from "../scripts/wardrobe.mjs";
import {verifyDraft} from "../scripts/roster.mjs";
const presets={backgrounds:[{src:"assets/test.png"}],costumes:{},sets:[]};
const selected={characters:[],background:""};
const build=()=>prepareDraft({version:1,characters:[],reserve:[],customBackgrounds:["@data/maps/old.png"]},presets);

test("old backgrounds stay private, new ones can be published, renamed, replaced and removed",async()=>{
 const draft=build();
 assert.deepEqual(publicBackgrounds(draft),[]);
 putBackground(draft,presets,"@data/maps/courtyard.png");
 const choice=draft.backgroundDetails.at(-1), id=choice.id;
 choice.label="Старый двор";
 putBackground(draft,presets,"@data/maps/yard.webp",choice.src);
 assert.equal(choice.id,id);
 draft.background=presets.backgrounds[0].src;
 const saved=verifyDraft(draft);
 const settings={getValue:async key=>key.endsWith("roster")?JSON.stringify(saved):'{"kailers-living-login":true}'};
 const view=(await readAppearance("example",false,settings)).view;
 assert.deepEqual(view.backgrounds,[{id,label:"Старый двор",src:"@data/maps/yard.webp"}]);
 const fields=wardrobeFields({...selected,sharedBackgrounds:view.backgrounds},presets);
 assert.equal(dress(selected,fields,{background:id}).background,choice.src);
 assert.equal(dress(selected,fields,{}).background,selected.background);
 draft.background=choice.src;removeBackground(draft,presets);
 assert.deepEqual(publicBackgrounds(draft),[]);
 assert.deepEqual(draft.customBackgrounds,["@data/maps/old.png"]);
});
test("unsafe paths or duplicate replacements leave the catalog intact",()=>{
 const draft=build();
 const before=structuredClone(draft);
 assert.throws(()=>putBackground(draft,presets,"https://outside.invalid/x.png"));
 assert.throws(()=>putBackground(draft,presets,"@data/maps/../test.png"));
 assert.throws(()=>putBackground(draft,presets,presets.backgrounds[0].src,draft.customBackgrounds[0]));
 assert.deepEqual(draft,before);
});
