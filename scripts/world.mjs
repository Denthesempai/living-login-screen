import {t} from "./i18n.mjs?v=0.5.2";
import {ID,createEditor,verifyDraft} from "./roster.mjs?v=0.5.2";

import {worldDefaults,editorSources,setupKey} from "./screen.mjs?v=0.5.2";

function pending() {
  try {return JSON.parse(sessionStorage.getItem(setupKey(game.world.id)));}
  catch {return null;}
}

async function load(file) {
  const response=await fetch(new URL("../config/"+file,import.meta.url),{cache:"no-store"});
  if(!response.ok) throw new Error(t("loadFailure",{file}));
  return response.json();
}

class RosterMenu extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS={
    id:"kll-roster-editor",window:{title:"Living Login Screen",icon:"fa-solid fa-palette",resizable:true},
    position:{width:1020,height:800}
  };

  async _renderHTML() {
    if (!game.user.isGM) throw new Error(t("gmOnly"));
    const world=game.world;
    const config=worldDefaults(world,world.id==="kailers"?await load("kailers.json"):null);
    const presets=await editorSources(config);
    const get=()=>game.settings.get(ID,"roster");
    let last=JSON.stringify(get());
    const initial=get()?.version?get():{version:1,characters:config.characters,reserve:config.site?await load("reserve.json"):[]};
    return createEditor({
      config,presets,initial,review:!get()?.version && pending(),accounts:game.users.contents.map(u=>u.name),
      choose:current=>new Promise((resolve,reject)=>{
        const picker=new CONFIG.ux.FilePicker({type:"image",current,callback:resolve});
        picker.render({force:true}).catch(reject);
      }),
      save:async draft=>{
        if(!game.user.isGM || game.world.id!==world.id) throw new Error(t("cannotSave"));
        if(JSON.stringify(get())!==last) throw new Error(t("conflict"));
        await game.settings.set(ID,"roster",verifyDraft(draft,config));
        try { sessionStorage.removeItem(setupKey(world.id)); } catch {}
        last=JSON.stringify(get());
      }
    });
  }

  _replaceHTML(result,content) {
    this.editor?.dispose?.();
    this.editor=result;
    content.replaceChildren(result.root);
  }

  _tearDown(options) {
    this.editor?.dispose?.();
    super._tearDown(options);
  }
}

Hooks.once("init",()=>{
  game.settings.register(ID,"roster",{scope:"world",config:false,type:Object,default:{}});
  game.settings.registerMenu(ID,"characters",{
    name:"Living Login Screen",label:"LLS.menu",icon:"fa-solid fa-palette",
    hint:"LLS.menuHint",
    type:RosterMenu,restricted:true
  });
  Hooks.once("ready",()=>{
    if(!pending()) return;
    if(!game.user.isGM || game.settings.get(ID,"roster")?.version) {
      sessionStorage.removeItem(setupKey(game.world.id));
      return;
    }
    new RosterMenu().render({force:true});
  });
});
