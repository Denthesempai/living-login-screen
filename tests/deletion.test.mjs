
import test from "node:test";
import assert from "node:assert/strict";
import {prepareDraft, removeCostume, removeCharacter, addCostume, changeCostume} from "../scripts/appearance.mjs";
import {availableBackgrounds, removeBackground} from "../scripts/backgrounds.mjs";
import {verifyDraft} from "../scripts/roster.mjs";
import {wardrobeFields, choicesFor} from "../scripts/wardrobe.mjs";
import {readAppearance} from "../server/early-view.mjs";

const figure = name => ({src:"@data/"+name+".png",heightCm:170,bounds:{x:0,y:0,width:20,height:30,imageWidth:20,imageHeight:30}});
const outfit = (id,name,partnerId) => ({...figure(name),id,label:name,...(partnerId?{partnerId}:{})});
function fixture() {
  const entry={id:"hero",label:"Hero",usernames:["Player"],primaryUsername:"Player",art:[figure("bot"),figure("hero")]};
  const presets={
    costumes:{hero:[{id:"disco",label:"disco",art:[figure("bot-disco"),figure("disco")]}]},
    backgrounds:[{src:"assets/one.png",alias:"@data/one.png",id:"one",label:"First"},{src:"assets/two.png",id:"two",label:"Second"},{src:"",label:"Gradient"}],
    wardrobe:{
      bot:{label:"Bot",variants:[outfit("base","bot"),outfit("bot-disco","bot-disco")]},
      hero:{label:"Hero",variants:[outfit("base","hero"),outfit("disco","disco","bot-disco")]}
    }
  };
  return {presets,draft:prepareDraft({version:1,characters:[entry],reserve:[]},presets)};
}
test("deleting an active paired preset returns to base and survives reopening the editor",async () => {
  const {draft,presets}=fixture();
  const entry=draft.characters[0], base=structuredClone(entry.art);
  changeCostume(entry,"disco");
  assert.equal(removeCostume(entry,presets),true);
  assert.deepEqual(entry.art,base);
  assert.equal(entry.costumeId,"base");
  assert.equal(removeCostume(entry,presets),false);
  const reopened=prepareDraft(verifyDraft(draft),presets);
  assert.deepEqual(reopened.characters[0].costumes.map(c=>c.id),["base"]);
  const settings={getValue:k=>k==="core.moduleConfiguration"?{"kailers-living-login":true}:reopened};
  const {view}=await readAppearance("test",false,settings,"Test");
  const fields=wardrobeFields({characters:reopened.characters,removedWardrobe:view.removedWardrobe},presets);
  assert.deepEqual(fields.filter(f=>f.entryId).map(f=>f.options.map(v=>v.id)),[["base"],["base"]]);
  assert.deepEqual(choicesFor(fields,{"hero:0:bot":"bot-disco","hero:1:hero":"disco"}),{});
});
test("deleting a custom variant and then an active or reserved character stays in the draft",()=>{
  const {draft,presets}=fixture();
  const entry=draft.characters[0];
  addCostume(entry);
  assert.equal(removeCostume(entry,presets),true);
  assert.equal(entry.costumes.length,2);
  const reserve={...entry,id:"spare"};
  draft.reserve.push(reserve);
  assert.equal(removeCharacter(draft,entry),reserve);
  assert.equal(removeCharacter(draft,reserve),undefined);
  assert.deepEqual(prepareDraft(verifyDraft(draft),presets).characters,[]);
  assert.deepEqual(prepareDraft(verifyDraft(draft),presets).reserve,[]);
});
test("delete a bundled background or a custom alias, preserve the gradient and other backgrounds",()=>{
  const {draft,presets}=fixture();
  draft.background="@data/one.png";
  draft.customBackgrounds=[draft.background];
  draft.backgroundDetails=[{src:draft.background,id:"custom-one",label:"Custom alias",shared:true}];
  assert.equal(removeBackground(draft,presets),true);
  assert.deepEqual(draft.backgroundDetails,[]);
  assert.equal(draft.background,"assets/two.png");
  assert.deepEqual(availableBackgrounds(draft,presets).map(b=>b.src),["assets/two.png",""]);
  assert.deepEqual(wardrobeFields({characters:[],removedBackgrounds:draft.removedBackgrounds},presets)[0].options.map(b=>b.id),["two"]);
  assert.equal(removeBackground(draft,presets),true);
  assert.equal(draft.background,"");
  assert.equal(removeBackground(draft,presets),false);
});
