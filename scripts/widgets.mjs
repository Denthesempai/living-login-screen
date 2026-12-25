import {t} from "./i18n.mjs?v=0.7.0";
import {artURL} from "./presence.mjs?v=0.7.0";

function element(tag,cls,text) {
  const node=document.createElement(tag);
  node.className=cls;
  if(text) node.textContent=text;
  return node;
}
function anchor(cls,url,text) {
  const node=element(url?"a":"div",cls,text);
  if(url) {node.href=url;node.target="_blank";node.rel="noopener noreferrer";}
  return node;
}

export function createWidgets(config,baseURL,signal) {
  const cards=[];
  function card(data) {
    const box=element("aside","kll-next-session");
    const link=anchor("kll-session-link",data.url);
    const image=element("img","kll-session-image");
    image.alt=""; image.hidden=!data.image;
    if(data.image) image.src=artURL(data.image,baseURL);
    image.addEventListener("error",()=>{image.hidden=true;},{signal});
    const label=element("span","kll-session-label",data.label);
    const title=element("h3","kll-session-name",data.title);
    link.append(image,label,title);
    if(data.text) link.append(element("p","kll-widget-text",data.text));
    box.append(link);
    cards.push(box);
    return {box,title,label,image};
  }
  let latest=0,feed,source;
  function setNextSession(info) {
    if(!feed || typeof info?.title!=="string" || typeof info.label!=="string"
      || typeof info.image!=="string" || !/^assets\/sessions\/[\w.-]+\.(?:png|webp|jpg)$/i.test(info.image)) return;
    const timestamp=Date.parse(info.fetchedAt)||0;
    if(timestamp<latest) return;
    latest=timestamp;
    feed.title.textContent=source.title || info.title.slice(0,250);
    feed.label.textContent=source.label || info.label.slice(0,100);
    const src=artURL(source.image || info.image,baseURL);
    if(feed.image.src!==src) feed.image.src=src;
    feed.image.alt=feed.label.textContent+" — "+feed.title.textContent;
    feed.image.hidden=false;
  }
  let links;
  for(const w of config.screen.widgets) {
    if(w.hidden) continue;
    if(w.type==="link") {
      if(!links) {
        links=element("nav","kll-site-links");
        cards.push(links);
      }
      links.append(anchor("kll-widget-link",w.url,w.title));
      continue;
    }
    links=null;
    if(w.type==="announcement") {
      source=w;
      feed=card({...w,label:w.label||t("nextSession"),title:w.title||t("loadingFeed")});
    } else card(w);
  }
  if(feed) {
    async function refresh() {
      try {
        const response=await fetch(new URL("config/next-session.json",baseURL),{cache:"no-store",signal});
        if(response.ok && !signal.aborted) setNextSession(await response.json());
      } catch { /* The socket can still supply an announcement. */ }
    }
    void refresh();
    const timer=setInterval(refresh,60000);
    signal.addEventListener("abort",()=>clearInterval(timer),{once:true});
  }
  return {cards,setNextSession};
}
