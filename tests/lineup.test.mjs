import test from "node:test";
import assert from "node:assert/strict";
import {sceneLayout,calculateLayout} from "../scripts/layout.mjs";
import {emblemURL} from "../scripts/emblems.mjs";
import {publicBackgrounds} from "../scripts/backgrounds.mjs";
import {publicRoster} from "../scripts/presence.mjs";
import {addPresets,changeCostume} from "../scripts/appearance.mjs";
import {dress,wardrobeFields} from "../scripts/wardrobe.mjs";

const bounds={x:0,y:0,width:80,height:180,imageWidth:80,imageHeight:180};
const figure=(id,heightCm)=>({id,label:id,usernames:[id],primaryUsername:id,
  art:[{src:"@data/"+id+".png",heightCm,bounds}]});

test("characters across a centered login keep one scale and ground line",()=>{
  const config={screen:{login:{x:50}},characters:[figure("small",90),figure("tall",180)]};
  for (const width of [1150,1440,2560]) {
    const [a,b]=sceneLayout(config,width,900).map(g=>g.figures[0]);
    assert.equal(a.bottom,b.bottom);
    assert.equal(a.height*2,b.height);
    assert.ok(a.left+a.width<=width/2-165 && b.left>=width/2+165);
  }
});

test("paired art is one slot and automatic groups stay apart",()=>{
  for (const width of [360,960,1920]) {
    const characters=Array.from({length:6},(_,i)=>figure("test"+i,150+i*5));
    characters[1].art.push({...characters[1].art[0],positionCm:40});
    const {groups}=calculateLayout({characters},width,720);
    assert.equal(groups.length,6);
    assert.equal(groups[1].figures.length,2);
    for(const [i,g] of groups.entries()){
      assert.ok(g.left>=0 && g.left+g.width<=width);
      if (i) assert.ok(groups[i-1].left+groups[i-1].width<g.left);
    }
  }
});

test("editor and player use the same outfit fit while respecting linked heights",()=>{
  const entry=figure("hero",174);
  const option={id:"coat",src:"@data/coat.png",label:"Coat",bounds,
    fit:{heightCm:190,displayScale:1.04,widthScale:.94,unknown:1}};
  const presets={costumes:{},backgrounds:[],wardrobe:{hero:{sharedHeight:true,label:"Hero",variants:[option]}}};
  const config={characters:[entry]};
  const fields=wardrobeFields(config,presets);
  const pick=()=>dress(config,fields,{[fields[0].key]:"coat"}).characters[0].art[0];
  const art=pick();
  assert.equal(art.heightCm,174);
  assert.equal(art.displayScale,1.04);
  assert.equal(art.widthScale,.94);
  assert.equal(art.unknown,undefined);
  addPresets(entry,presets);
  changeCostume(entry,"coat");
  assert.deepEqual(entry.art[0],art);
  changeCostume(entry,"base");
  entry.art[0].sharedHeight=false;
  assert.equal(pick().heightCm,190);
  const roster=publicRoster({version:1,characters:[entry]});
  assert.equal(roster[0].art[0].sharedHeight,false);
  assert.equal(JSON.stringify(roster).includes("coat.png"),false);
});

test("local SVGs are optional and only shared backgrounds publish them",()=>{
  for (const src of ["https://example.org/a.svg","@data/../a.svg","@data/%2e%2e/a.svg",
      "@data/dir/a.svg?x=.svg","@data/a.png","@data//a.svg","@data/%zz.svg",null]) {
    assert.equal(emblemURL(src),null);
  }
  assert.ok(emblemURL("@data/local art/star.svg").endsWith("/local%20art/star.svg"));
  const bg={src:"@data/sky.jpg",label:"Sky",id:"custom-sky",emblem:"@data/star.svg",shared:false};
  const draft={customBackgrounds:[bg.src],backgroundDetails:[bg]};
  assert.deepEqual(publicBackgrounds(draft),[]);
  bg.shared=true;
  assert.equal(publicBackgrounds(draft)[0].emblem,bg.emblem);
  bg.emblem="https://example.org/a.svg";
  assert.equal(publicBackgrounds(draft)[0].emblem,undefined);
});
