import {t} from "./i18n.mjs?v=0.7.0";
import {editorSources,setupKey} from "./screen.mjs?v=0.7.0";
import {createEditor,verifyDraft} from "./roster.mjs?v=0.7.0";

export function offerSetup(config,users,signal,preview) {
  const css=document.createElement("link");
  css.rel="stylesheet";css.href=new URL("../styles/roster.css?v=0.7.0",import.meta.url);
  document.head.append(css);
  const welcome=document.createElement("section");
  welcome.className="lls-start";
  const title=document.createElement("strong"),info=document.createElement("p");
  const open=document.createElement("button"),close=document.createElement("button");
  title.textContent="Living Login Screen";
  info.textContent=t("firstRun");
  open.textContent=t("configure");
  close.textContent=t("close");
  close.onclick=()=>welcome.remove();
  welcome.append(title,info,open,close);
  const dialog=document.createElement("dialog");
  dialog.className="lls-editor";
  dialog.setAttribute("aria-label",t("setupTitle"));
  const key=setupKey(config.worldId);
  let draft,editor;
  function showDraft(value) {
    draft=value;
    preview(value);
    info.textContent=t("draftReady");
    open.textContent=t("edit");
  }
  try {
    const saved=JSON.parse(sessionStorage.getItem(key));
    if (saved) showDraft(verifyDraft(saved,config));
  } catch { /* Storage may be disabled. Native login remains available. */ }
  document.body.append(welcome,dialog);
  open.onclick=async()=>{
    open.disabled=true;
    try {
      const presets=await editorSources(config);
      if(signal.aborted) return;
      editor=createEditor({config,presets,initial:draft??{version:1,characters:config.characters,reserve:[]},
        accounts:users.map(u=>u.name),cancel:()=>dialog.close(),
        choose:current=>window.prompt(t("pathPrompt"),current),
        save:async value=>{
          sessionStorage.setItem(key,JSON.stringify(value));
          showDraft(value);
          dialog.close();
        }});
      dialog.replaceChildren(editor.root);
      dialog.showModal();
    } catch(e) {info.textContent=e.message;}
    finally {open.disabled=false;}
  };
  dialog.onclose=()=>{editor?.dispose();dialog.replaceChildren();};
  signal.addEventListener("abort",()=>{editor?.dispose();dialog.remove();welcome.remove();css.remove();},{once:true});
}
