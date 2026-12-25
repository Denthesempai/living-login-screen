import {markEmblem, decorateSelect, emblemURL} from "./emblems.mjs?v=0.7.0";
import {t,weekdayNames} from "./i18n.mjs?v=0.7.0";
import {putBackground,removeBackground,availableBackgrounds} from "./backgrounds.mjs?v=0.7.0";
import {artURL, publicRoster, validateCharacters} from "./presence.mjs?v=0.7.0";
import {widgetPresets,widgetLimit,ID,themes,palette,defaultScreen,publicScreen} from "./screen.mjs?v=0.7.0";
import {sceneLayout} from "./layout.mjs?v=0.7.0";
import {findCollection} from "./wardrobe.mjs?v=0.7.0";
import {prepareDraft, addPresets, changeCostume, addCostume, removeCostume, removeCharacter, validateAppearance} from "./appearance.mjs?v=0.7.0";

export {ID};
const base = new URL("../",import.meta.url);
const filePath = src => !src ? '' : src.startsWith("@data/") ? src.slice(6) : "modules/" + ID + "/" + src;
const copy = value => JSON.parse(JSON.stringify(value));

export function verifyDraft(draft,config={}) {
  publicRoster(draft);
  validateCharacters([...draft.characters, ...draft.reserve]);
  validateAppearance(draft);
  const assigned = new Map();
  for (const entry of draft.characters) {
    for (const username of entry.usernames) {
      if (assigned.has(username)) throw new Error(t("duplicateAccount",{account:username,name:assigned.get(username)}));
      assigned.set(username, entry.label);
    }
  }
  const result=copy(draft);
  for(const entry of [...result.characters,...result.reserve]) delete entry.requirePassword;
  if(draft.screen) result.screen=publicScreen(draft.screen,config);
  return result;
}

async function openImage(path) {
  const local = "modules/" + ID + "/";
  const src = path.startsWith(local+"assets/") ? path.slice(local.length) : "@data/" + path;
  const image = new Image();
  image.src = artURL(src, base);
  try { await image.decode(); } catch { throw new Error(t("openFailed")); }
  const imageWidth = image.naturalWidth, imageHeight = image.naturalHeight;
  if (imageWidth * imageHeight > 24000000) throw new Error(t("imageSize"));
  return {image,src,imageWidth,imageHeight};
}

export async function inspectArt(path) {
  const {image,src,imageWidth,imageHeight}=await openImage(path);
  const canvas = document.createElement("canvas");
  canvas.width = imageWidth;
  canvas.height = imageHeight;
  const ctx = canvas.getContext("2d",{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const rgba = ctx.getImageData(0,0,imageWidth,imageHeight).data;
  let x=imageWidth,y=imageHeight,right=-1,bottom=-1;
  for (let py=0, i=3;py<imageHeight;py++) {
    for (let px=0;px<imageWidth;px++,i+=4) {
      if (rgba[i]<24) continue;
      x=Math.min(x,px); y=Math.min(y,py); right=Math.max(right,px); bottom=Math.max(bottom,py);
    }
  }
  if (right < 0) throw new Error(t("blankImage"));
  return {src,bounds:{x,y,width:right-x+1,height:bottom-y+1,imageWidth,imageHeight}};
}

function node(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className=cls;
  if (text !== undefined) n.textContent=text;
  return n;
}
function button(text, fn, cls) {
  const n=node("button",cls,text);
  n.type="button"; n.onclick=fn;
  return n;
}
function field(name, input) {
  const label=node("label","kr-field");
  label.append(node("span","",name), input);
  return label;
}
function select(names, value, onChange) {
  const list=node("select");
  for (const name of names) list.add(new Option(name,name,false,name===value));
  list.onchange=()=>onChange(list.value);
  return list;
}
function renderStage(stage,config,entries,selected,shadow,screen,move) {
  stage.replaceChildren();
  if(!stage.clientWidth || !stage.clientHeight) return;
  const scale=stage.clientWidth/1600, height=stage.clientHeight/scale;
  const groups=sceneLayout({...config,screen,characters:entries},1600,height);
  function draggable(frame,art) {
    frame.onpointerdown=event=>{
      if(event.button!==0) return;
      event.preventDefault();
      const bounds=stage.getBoundingClientRect(), start=frame.getBoundingClientRect();
      const dx=event.clientX-start.left,dy=event.clientY-start.top;
      stage.setPointerCapture(event.pointerId);
      const coord=(d,max)=>Math.round(Math.max(0,Math.min(1,d/Math.max(1,max)))*100);
      let value;
      stage.onpointermove=e=>{
        const w=bounds.width-frame.offsetWidth,h=bounds.height-frame.offsetHeight;
        const x=coord(e.clientX-bounds.left-dx,w),y=coord(e.clientY-bounds.top-dy,h);
        Object.assign(frame.style,{left:x*w/100+"px",top:y*h/100+"px",bottom:"auto",transform:"none"});
        value={x,y};
      };
      stage.onlostpointercapture=()=>{
        stage.onpointermove=stage.onlostpointercapture=null;
        if(value) move(art,value);
      };
    };
  }
  for(const [i,g] of groups.entries()) {
    for(const [k,f] of g.figures.entries()) {
      const art=entries[i].art[k], b=art.bounds;
      const frame=node("div","kr-frame");
      Object.assign(frame.style,{left:f.left*scale+"px",bottom:f.bottom*scale+"px",width:f.width*scale+"px",height:f.height*scale+"px",
        zIndex:String(i*100+(art.z??0)),opacity:g.id===selected?.id?"1":".7"});
      const img=node("img",shadow?"kr-shadow":"");
      img.src=artURL(art.src,base);img.alt=entries[i].label;img.draggable=false;
      Object.assign(img.style,{width:100*b.imageWidth/b.width+"%",height:100*b.imageHeight/b.height+"%",
        left:-100*b.x/b.width+"%",top:-100*b.y/b.height+"%"});
      frame.title=entries[i].label+" · "+t("drag");
      draggable(frame,art);
      frame.append(img);stage.append(frame);
    }
  }
  const p=palette(screen), panel=node("div","kr-mini");
  const {x,y}=screen.login;
  Object.assign(panel.style,{width:330*scale+"px",left:((1600-56)*x/100+28)*scale+"px",
    top:((height-86)*y/100+24)*scale+"px",transform:"translate("+(-x)+"%,"+(-y)+"%)",
    background:p.panel,color:p.ink,borderColor:p.accent,fontFamily:p.font});
  panel.title=t("dragForm");
  const logo=node(screen.logo?"img":"strong","",screen.title);
  if(screen.logo) logo.src=artURL(screen.logo,base);
  logo.style.fontFamily=p.heading;
  const login=node("span","",t("join"));
  Object.assign(login.style,{background:p.accent,color:p.bg});
  panel.append(logo,node("i"),node("i"),login);
  const visible=screen.widgets.filter(w=>!w.hidden);
  for(const w of visible.slice(0,3)) panel.append(node("small","",w.title||t("nextSession")));
  draggable(panel,null);stage.append(panel);
}
export function createEditor({config, presets, initial, accounts, choose, save, review, cancel}) {
  initial=prepareDraft(initial,presets);
  const newScreen=!initial.screen;
  initial.screen=publicScreen(initial.screen??defaultScreen(config),config);
  if(!config.site && newScreen)
    initial.screen.schedule.utcOffsetMinutes=-new Date().getTimezoneOffset();
  let draft=copy(initial);
  if(review) {
    try {draft=prepareDraft(verifyDraft(review,config),presets);}
    catch {review=null;}
  }
  let tab=cancel || review || !config.site?"appearance":"characters";
  let selected=draft.characters[0]??draft.reserve[0], shadows=false;
  const root=node("div","kr-root");
  const main=node("div","kr-main"), side=node("aside","kr-side"), detail=node("div","kr-detail");
  const actions=node("footer","kr-actions"), feedback=node("span","kr-message");
  feedback.setAttribute("role","status");
  const stage=node("div","kr-stage"), controls=node("div","kr-controls");
  const background=node("div","kr-background");
  detail.append(background, stage, controls); main.append(side,detail); const tabs=node("nav","kr-tabs");
  root.append(tabs,main,actions);
  const message=(text,error=false)=>{feedback.textContent=text;feedback.classList.toggle("kr-error",error);};
  const dirty=()=>message(t("unsaved"));
  const redraw=()=>{dirty(); draw();};
  const active=()=>draft.characters.includes(selected);
  const builtins=()=>availableBackgrounds(draft,presets);
  const deletion=(label,name,remove)=>button(label,()=>{
    if (!window.confirm(t("confirmDeleteEntry",{name}))) return;
    remove();
    redraw();
  },"kr-delete");
  async function pickBackground(replace) {
    const current=draft, before=draft.background;
    try {
      const path=await choose(filePath(replace || before));
      if (!path) return;
      const {src}=await openImage(path);
      if (current!==draft || before!==draft.background) return;
      putBackground(draft,presets,src,replace);
      if (!replace && draft.customBackgrounds.includes(src)) tab="backgrounds";
      redraw();
    } catch (e) {message(e.message,true);}
  }
  function drawBackground() {
    const url=draft.background?artURL(draft.background,base):"";
    stage.style.backgroundImage=url?"linear-gradient(90deg,#0d18228a,#20314328),url("+JSON.stringify(url)+")":"none";
    const list=node("select");
    const options=builtins().map(b=>({...b,label:b.src==="assets/backgrounds/rift-ui.png"?t("rift"):b.src==="assets/backgrounds/hearth.png"?t("hearth"):b.label}));
    for (const {src,label,emblem} of [...options,...draft.backgroundDetails]) {
      const option=new Option(label,src,false,draft.background===src);
      markEmblem(option,emblem);
      option.title=filePath(src);list.add(option);
    }
    decorateSelect(list);
    list.title=filePath(draft.background);
    list.onchange=()=>{draft.background=list.value;redraw();};
    background.replaceChildren(field(t("background"),list),button(t("customBg"),()=>pickBackground()));
    if (draft.background) {
      const current = [...options,...draft.backgroundDetails].find(b=>b.src===draft.background);
      if (current) background.append(deletion(t("removeBg"),current.label,()=>removeBackground(draft,presets)));
    }
  }
  function backgrounds() {
    const item=draft.backgroundDetails.find(b=>b.src===draft.background);
    if (item) {
      const card=node("section","kr-art kr-bg-edit");
      const name=node("input");
      name.value=item.label;name.maxLength=80;name.required=true;
      name.oninput=()=>{
        item.label=name.value.trim();
        const label=item.label || t("untitled");
        background.querySelector("select").selectedOptions[0].textContent=label;
        controls.querySelector(".kr-bg-tile[aria-pressed=true] span").textContent=label;
        dirty();
      };
      const checkbox=node("input");checkbox.type="checkbox";checkbox.checked=item.shared;
      checkbox.onchange=()=>{item.shared=checkbox.checked;dirty();};
      const share=node("label","kr-bg-share");
      share.append(checkbox,node("span","",t("shareBackground")));
      const replace=button(t("replaceArt"),()=>pickBackground(item.src));
      const icon=button(item.emblem?t("replaceIcon"):t("chooseIcon"),async()=>{
        const path=await choose(filePath(item.emblem));
        if (!path) return;
        const src="@data/"+path;
        if (!emblemURL(src)) return message(t("invalidIcon"),true);
        item.emblem=src;
        redraw();
      });
      const icons=node("div","kr-row");
      icons.append(icon);
      if (item.emblem) icons.append(button(t("remove"),()=>{delete item.emblem;redraw();}));
      card.append(field(t("name"),name),icons,share,node("small","kr-help",t("backgroundPrivacy")),replace);
      controls.append(card);
    }
    for (const [heading,entries] of [[t("myBackgrounds"),draft.backgroundDetails],[t("builtIn"),builtins()]]) {
      if (!entries.length) continue;
      const grid=node("div","kr-bg-grid");
      for (const {src,label,emblem} of entries) {
        const card=button("",()=>{draft.background=src;redraw();},"kr-bg-tile");
        card.setAttribute("aria-pressed",String(draft.background===src));
        card.title=filePath(src);
        const box=node("div","kr-bg-image");
        if(src) {
          const image=node("img");image.alt="";image.loading="lazy";image.src=artURL(src,base);
          box.append(image);
        }
        const caption=node("span","",label);
        markEmblem(caption,emblem);
        card.append(box,caption);
        grid.append(card);
      }
      controls.append(node("h3","",heading),grid);
    }
  }
  function costumeControls(c) {
    const row=node("div","kr-costume"), list=node("select");
    const catalog=presets.wardrobe??{};
    const key=findCollection(c,c.art.length-1,catalog);
    const variants=catalog[key]?.variants??[];
    for (const variant of c.costumes) {
      const label=variant.id==="base"?t("base"):variant.id==="new-year"?t("winter"):variant.label;
      const option=new Option(label,variant.id,false,variant.id===c.costumeId);
      const stock=variants.find(v=>v.id===variant.id) ?? variants.find(v=>v.label===variant.label);
      markEmblem(option,stock?.emblem);
      list.add(option);
    }
    decorateSelect(list);
    list.onchange=()=>{changeCostume(c,list.value);redraw();};
    list.disabled=c.costumes.length===1;
    const add=button(t("addVariant"),()=>{
      addCostume(c);redraw();controls.querySelector(".kr-costume input").select();
    });
    add.title=t("duplicate");
    row.append(field(t("variant"),list),add);
    if (c.costumeId.startsWith("custom-")) {
      const variant=c.costumes.find(v=>v.id===c.costumeId);
      const name=node("input");name.type="text";name.value=variant.label;name.maxLength=64;
      name.oninput=()=>{variant.label=name.value.trim();list.selectedOptions[0].textContent=variant.label||t("untitled");dirty();};
      row.append(field(t("name"),name));
    }
    if (c.costumeId !== "base") {
      const variant = c.costumes.find(v=>v.id===c.costumeId);
      row.append(deletion(t("removeVariant"),list.selectedOptions[0]?.textContent ?? variant.label,()=>removeCostume(c,presets)));
    }
    return row;
  }
  function paint() {
    const p=palette(draft.screen);
    stage.style.backgroundColor=p.bg;
    if(!draft.background) stage.style.backgroundImage="linear-gradient(145deg,"+p.panel+","+p.bg+")";
    const entries=tab==="characters" && selected && !active()?[selected]:draft.characters;
    renderStage(stage,config,entries,selected,shadows,draft.screen,(art,value)=>{
      if(art) art.placement=value;
      else draft.screen.login=value;
      redraw();
    });
  }
  const resize=new ResizeObserver(paint); resize.observe(stage);
  const submit=button(cancel?t("done"):t("save"),async()=>{
    try {
      if(controls.querySelector("input:invalid")) throw new Error(t("invalid"));
      const next=verifyDraft(draft,config);
      root.inert=true;
      await save(next);
      initial=copy(next);
      message(t("saved"));
    } catch (e) {message(e.message,true);}
    finally {root.inert=false;}
  },"kr-primary");
  actions.append(feedback,button(t("undo"),()=>{
    draft=copy(initial); selected=draft.characters[0]??draft.reserve[0]; message(""); draw();
  }),submit);

  if(cancel) actions.prepend(button(t("close"),cancel));
  if(review) message(t("review"));
  else if(cancel) message(t("paths"));

  async function pick(replace,add=false) {
    const current=selected, currentArt=selected?.art;
    try {
      const path=await choose(replace?filePath(replace.src):"");
      if (!path) return;
      const art=await inspectArt(path);
      if (current!==selected || currentArt!==selected?.art) return;
      if (replace) Object.assign(replace,art);
      else if (add) {
        const name=accounts.find(a=>!draft.characters.some(c=>c.usernames.includes(a)));
        selected={id:"hero-"+Date.now(),label:decodeURIComponent(path.split("/").pop()).replace(/\.[^.]+$/,"").slice(0,128),
          accent:palette(draft.screen).accent,usernames:name?[name]:[],primaryUsername:name??"",art:[{...art,heightCm:170}],
          costumeId:"base",costumes:[{id:"base",label:t("base")}]};
        addPresets(selected,presets);
        draft.characters.push(selected);tab='characters';
      } else selected.art.push({...art,heightCm:170,z:selected.art.length});
      redraw();
    } catch (e) {message(e.message,true);}
  }

  function number(title,object,key,initial,min,max,factor=1,step=1,onChange) {
    const input=node("input");input.type="number";input.min=min;input.max=max;input.step=step;
    input.value=Number(((object[key]??initial)*factor).toFixed(4));
    input.oninput=()=>{
      if (key==="positionCm" && !input.value && !input.validity.badInput) {
        delete object.positionCm;
        submit.disabled=!!controls.querySelector("input:invalid");dirty();paint();return;
      }
      if (!input.validity.valid || input.value==="") {submit.disabled=true;return;}
      object[key]=input.valueAsNumber/factor;
      onChange?.(object[key]);
      submit.disabled=!!controls.querySelector("input:invalid");dirty();paint();
    };
    input.required=true;
    input.onblur=()=>{if (!input.validity.valid) {input.value=Number(((object[key]??initial)*factor).toFixed(4));submit.disabled=!!controls.querySelector("input:invalid");}};
    return field(title,input);
  }
  function navigation() {
    side.replaceChildren();
    for (const [title,list] of [[t("active"),draft.characters],[t("reserve"),draft.reserve]]) {
      side.append(node("h3","",title+" · "+list.length));
      for (const c of list) {
        const b=button("",()=>{selected=c;tab='characters';draw();},"kr-choice");
        b.setAttribute("aria-pressed",String(c===selected));
        const icon=node("img");icon.src=artURL(c.art.at(-1).src,base);icon.alt="";
        const label=node("span","",c.label||t("unnamed"));
        label.append(node("small","",c.usernames.join(" · ")||t("selectAccount")));
        b.append(icon,label);side.append(b);
      }
    }
    side.append(button(t("newHero"),()=>pick(null,true),"kr-add"));
  }
  function choice(options,value,update) {
    const list=node("select");
    for(const [id,title] of options) list.add(new Option(title,id,false,String(id)===String(value)));
    list.onchange=()=>{update(list.value);redraw();};
    return list;
  }
  function input(obj,key,type="text",max=128) {
    const el=node("input");el.type=type;el.value=obj[key];el.maxLength=max;
    el.oninput=()=>{obj[key]=el.value;dirty();paint();};
    return el;
  }
  function imageField(obj,key,label) {
    const row=node("div","kr-row");
    const path=node("strong","",obj[key]?decodeURIComponent(filePath(obj[key])):t("noImage"));
    row.append(path,button(label,async()=>{
      try{
        const file=await choose(obj[key]?filePath(obj[key]):"");
        if(!file) return;
        obj[key]=(await openImage(file)).src;
        redraw();
      } catch(e){message(e.message,true);}
    }));
    if(obj[key]) row.append(button(t("remove"),()=>{obj[key]="";redraw();}));
    return row;
  }
  function coordinates(obj) {
    const row=node("div","kr-params");
    row.append(number("X, %",obj,"x",50,0,100),number("Y, %",obj,"y",50,0,100));
    return row;
  }
  function design(s) {
    const brand=node("div","kr-params");
    brand.append(field(t("theme"),choice(Object.entries(themes).map(([id,t])=>[id,t[0]]),s.theme,id=>{
      s.theme=id;s.colors={};
    })),field(t("worldTitle"),input(s,"title")),field(t("eyebrow"),input(s,"eyebrow")));
    const logoRow=imageField(s,"logo",t("pickLogo"));
    if(config.logo && config.logo!==s.logo) logoRow.append(button(t("original"),()=>{s.logo=config.logo;redraw();}));
    controls.append(brand,logoRow);
    const colors=node("div","kr-params");
    for(const [key,title] of [["bg",t("background")],["panel",t("panel")],["ink",t("text")],["accent",t("accent")]]) {
      const el=node("input");el.type="color";el.value=palette(s)[key];
      el.oninput=()=>{s.colors[key]=el.value;dirty();paint();};
      colors.append(field(title,el));
    }
    colors.append(button(t("resetColors"),()=>{s.colors={};redraw();}));
    controls.append(colors,node("strong","",t("loginPosition")));
    const grid=node("div","kr-grid");
    for(const [i,label] of [t("tl"),t("tc"),t("tr"),t("ml"),t("mc"),t("mr"),t("bl"),t("bc"),t("br")].entries()) {
      const x=i%3*50, y=Math.floor(i/3)*50;
      const b=button(label,()=>{s.login={x,y};redraw();});
      b.setAttribute("aria-pressed",String(s.login.x===x && s.login.y===y));
      grid.append(b);
    }
    controls.append(grid,coordinates(s.login),node("small","kr-help",t("dragHelp")));
  }
  let expandedWidget;
  function widgets(s) {
    const d=s.schedule,row=node("div","kr-params kr-schedule");
    row.append(field(t("nextGame"),choice([["off",t("off")],["once",t("once")],["weekly",t("weekly")]],d.mode,v=>d.mode=v)));
    if(d.mode!=="off") {
      if(d.mode==="weekly") row.append(field(t("weekday"),choice(weekdayNames().map((n,i)=>[i,n]),d.weekday,v=>d.weekday=Number(v))));
      else row.append(field(t("date"),input(d,"date","date")));
      const pad=n=>String(n).padStart(2,"0");
      const time=node("input");time.type="time";time.value=pad(d.hour)+":"+pad(d.minute);time.required=true;
      time.oninput=()=>{if(time.value) [d.hour,d.minute]=time.value.split(":").map(Number);dirty();};
      const offsets=Array.from({length:105},(_,i)=>(i-48)*15).map(m=>[m,"UTC"+(m<0?"−":"+")+pad(Math.floor(Math.abs(m)/60))+":"+pad(Math.abs(m)%60)]);
      row.append(field(t("time"),time),field(t("zone"),choice(offsets,d.utcOffsetMinutes,v=>d.utcOffsetMinutes=Number(v))));
    }
    controls.append(row,node("small","kr-help",t("timeHelp")));
    const options=node("select");
    options.setAttribute("aria-label",t("widgetType"));
    const templates=[
      {type:"card",title:t("nextSession"),label:"",text:"",url:"",image:"",hidden:false},
      {type:"link",title:t("link"),url:"",hidden:false},
      ...widgetPresets(config).filter(w=>w.type!=="announcement" || !s.widgets.some(x=>x.type===w.type))
    ];
    templates.forEach((w,i)=>options.add(new Option(i===0?t("card"):i===1?t("link"):w.title||t("autoFeed"),String(i))));
    const add=button(t("addWidget"),()=>{
      expandedWidget=templates[options.selectedIndex];
      s.widgets.push(expandedWidget);
      redraw();controls.scrollTop=controls.scrollHeight;
    });
    add.disabled=s.widgets.length>=widgetLimit;
    const toolbar=node("div","kr-row");
    toolbar.append(options,add);
    controls.append(toolbar,node("small","kr-help",t("widgetHelp")));
    for(const [i,w] of s.widgets.entries()) {
      const block=node("section","kr-art kr-widget"),head=node("div","kr-row"),fields=node("div","kr-params");
      block.dataset.type=w.type;
      block.classList.toggle("kr-muted",w.hidden);
      const isLink=w.type==="link",auto=w.type==="announcement";
      const heading=node("div","kr-widget-heading"),summary=node("strong");
      const kind=t(auto?"autoFeed":isLink?"link":"card");
      const summarize=()=>{summary.textContent=w.title||kind;summary.title=summary.textContent;};
      summarize();
      const edit=button(expandedWidget===w?t("collapse"):t("edit"),()=>{
        expandedWidget=expandedWidget===w?null:w;
        draw();
        controls.querySelectorAll(".kr-widget")[i]?.scrollIntoView({block:"nearest"});
      });
      edit.setAttribute("aria-expanded",String(expandedWidget===w));
      heading.append(summary,edit);
      head.append(button(w.hidden?t("show"):t("hide"),()=>{w.hidden=!w.hidden;redraw();}));
      for(const [delta,caption] of [[-1,t("up")],[1,t("down")]]) {
        if(s.widgets[i+delta]) head.append(button(caption,()=>{s.widgets.splice(i+delta,0,...s.widgets.splice(i,1));redraw();}));
      }
      head.append(button(t("delete"),()=>{s.widgets.splice(i,1);redraw();}));
      const title=input(w,"title"),url=input(w,"url","url",2048);
      title.addEventListener("input",summarize);
      block.append(heading,head);
      controls.append(block);
      if(expandedWidget!==w) continue;
      if(!isLink) {
        const label=input(w,"label");
        if(auto) {
          title.placeholder=label.placeholder=t("fromSite");
          block.append(node("small","kr-help",t("feedHelp")));
        }
        fields.append(field(t("label"),label));
      }
      fields.append(field(t("title"),title));
      block.append(fields);
      if(!isLink) block.append(field(t("text"),input(w,"text","text",600)));
      block.append(field(t("link"),url));
      if(!isLink) block.append(imageField(w,"image",t("banner")));
    }
  }

  function draw() {
    tabs.replaceChildren();
    for(const name of ["appearance","characters","sessionTab","backgrounds"]) {
      const tabButton=button(t(name),()=>{tab=name;draw();controls.scrollTop=0;});
      tabButton.setAttribute("aria-pressed",String(name===tab));tabs.append(tabButton);
    }
    root.dataset.tab=tab;
    navigation(); drawBackground(); controls.replaceChildren(); submit.disabled=false; paint();
    if(tab==="appearance") return design(draft.screen);
    if(tab==="backgrounds") return backgrounds();
    if(tab==="sessionTab") return widgets(draft.screen);
    if (!selected) {controls.append(button(t("newHero"),()=>pick(null,true)));return;}
    const c=selected, list=active()?draft.characters:draft.reserve, index=list.indexOf(c);
    const tools=node("div","kr-row"), visible=active();
    const mode=button(shadows?t("inColor"):t("shadows"),()=>{shadows=!shadows;mode.textContent=shadows?t("inColor"):t("shadows");paint();});
    tools.append(mode);
    if(visible) for (const [name,delta] of [[t("left"),-1],[t("right"),1]]) {
      const move=button(name,()=>{list.splice(index,1); list.splice(index+delta,0,c);redraw();});
      move.disabled=!list[index+delta];tools.append(move);
    }
    tools.append(button(visible?t("toReserve"):t("toScreen"),()=>{
      list.splice(index,1);
      (visible?draft.reserve:draft.characters).push(c);redraw();
    },"kr-move"));
    tools.append(deletion(t("removeEntry"),c.label,()=>{selected=removeCharacter(draft,c);}));
    const ident=node("div","kr-ident"), name=node("input");
    name.type="text";name.value=c.label;name.maxLength=128;
    name.oninput=()=>{c.label=name.value.trim();navigation();dirty();};
    const names=[...new Set([...accounts,...c.usernames])];
    const account=select(c.primaryUsername?names:["",...names],c.primaryUsername,value=>{
      c.usernames=[...new Set([value,...c.usernames.filter(n=>n!==c.primaryUsername)])];
      c.primaryUsername=value;redraw();
    });
    const accent=node("input");accent.type="color";accent.value=c.accent??"#d8b274";
    accent.oninput=()=>{c.accent=accent.value;dirty();};
    ident.append(field(t("displayName"),name), field(t("primary"),account),field(t("color"),accent));
    const extra=node("div","kr-row");
    for (const n of c.usernames.filter(n=>n!==c.primaryUsername)) {
      extra.append(button(n+" ×",()=>{c.usernames=c.usernames.filter(v=>v!==n);redraw();},"kr-chip"));
    }
    const aliases=select([t("alias"),...accounts.filter(n=>!c.usernames.includes(n))],t("alias"),value=>{
      if(aliases.selectedIndex>0){c.usernames.push(value);redraw();}
    });
    extra.append(aliases);
    const missing=c.usernames.filter(n=>!accounts.includes(n));
    controls.append(costumeControls(c),tools,ident,extra);
    if (missing.length) controls.append(node("small","kr-error",t("missing",{names:missing.join(", ")})));
    const group=node("div","kr-row");
    group.append(number(t("groupScale"),c,"displayScale",1,1,200,100,"any"),
      button(t("addFigure"),()=>pick(null)));
    controls.append(group);
    for(const [i,art] of c.art.entries()) {
      const block=node("section","kr-art"), header=node("div","kr-row");
      const title=node("strong","",decodeURIComponent(art.src.split("/").pop()));
      title.title=filePath(art.src);
      header.append(title,button(t("replaceArt"),()=>pick(art)));
      if(c.art.length>1) header.append(button(t("remove"),()=>{c.art.splice(i,1);if(c.art.length===1)delete c.art[0].positionCm;redraw();}));
      const params=node("div","kr-params");
      const collection=findCollection(c,i,presets.wardrobe??{});
      const sync=node("input");
      sync.type="checkbox";
      sync.checked=art.sharedHeight ?? presets.wardrobe?.[collection]?.sharedHeight === true;
      const syncHeight=cm=>{
        for (const costume of c.costumes) {
          if (costume.art?.length!==c.art.length) continue;
          costume.art[i].sharedHeight=sync.checked;
          if (sync.checked) costume.art[i].heightCm=cm;
        }
      };
      sync.onchange=()=>{
        art.sharedHeight=sync.checked;
        syncHeight(art.heightCm);
        dirty();
      };
      const link=node("label","kr-bg-share");
      link.append(sync,node("span","",t("sharedHeight")));
      params.append(number(t("height"),art,"heightCm",170,20,300,1,"any",syncHeight),
        number(t("scale"),art,"displayScale",1,1,200,100,"any"),
        number(t("width"),art,"widthScale",1,25,300,100,"any"));
      if(c.art.length>1 && !art.placement) {
        const pos=number(t("offset"),art,"positionCm",0,0,600,1,"any");
        const el=pos.querySelector("input");el.required=false;el.placeholder=t("auto");
        if(art.positionCm===undefined)el.value="";
        params.append(pos);
      }
      const mode=button(art.placement?t("toRow"):t("free"),()=>{
        if(art.placement) delete art.placement;
        else art.placement={x:50,y:50};
        redraw();
      });
      block.append(header,params,link,mode);
      if(art.placement) block.append(coordinates(art.placement));
      controls.append(block);
    }
    controls.append(node("small","kr-help",t("artHelp")));
  }
  draw();
  return {root,dispose:()=>resize.disconnect()};
}
