import {t} from "./i18n.mjs?v=0.6.7";
/** One pixel-per-centimetre scale, using visible alpha bounds instead of PNG padding. */
export function calculateLayout(config, width, height, maxScale=Infinity) {
  if (!config.characters.length) return {groups: [], scale: 1, floor: 94};
  const gap = config.layout?.gapCm ?? 10, pairGap = config.layout?.pairGapCm ?? 4;
  const groups = config.characters.map(entry => {
    const groupScale = entry.displayScale ?? 1;
    let cursor = 0;
    const art = entry.art.map(a => {
      const displayHeightCm = a.heightCm * (a.displayScale ?? 1) * groupScale;
      const widthCm = displayHeightCm * (a.widthScale ?? 1) * a.bounds.width / a.bounds.height;
      const positionCm = a.positionCm === undefined ? cursor : a.positionCm * groupScale;
      cursor = positionCm + widthCm + pairGap;
      return {...a, displayHeightCm, widthCm, positionCm};
    });
    return {entry, art, widthCm: Math.max(...art.map(a => a.positionCm + a.widthCm))};
  });
  // Count selectable groups, never alternate accounts or connected sockets.
  const count = groups.length;
  const spacing = gap + Math.max(0, 7 - count) * 0.5;
  const maxHeight = Math.max(...groups.flatMap(g => g.art.map(a => a.displayHeightCm)));
  const availableHeight = Math.max(1, height - 108);
  const heightLimit = availableHeight * (1 - 0.012 * Math.min(count - 1, 6)) / maxHeight;
  const availableWidth = Math.max(1, width - 18);
  const minSlot = Math.min(86, availableWidth * 0.88 / count);
  // Reserve space for captions, including very narrow or manually scaled art.
  // Limit any overlap to both the configured density and the free space in each slot.
  function measure(scale) {
    const slots = groups.map(g => Math.max(minSlot, g.widthCm * scale));
    const gaps = slots.slice(1).map((w, i) => {
      const narrow = Math.min(w, slots[i]);
      return Math.max(spacing * scale, -0.36 * narrow, minSlot * 0.9 - narrow);
    });
    const rowWidth = slots.reduce((s, w, i) => s + w + (gaps[i] ?? 0), 0);
    return {slots, gaps, rowWidth};
  }
  // With minimum slot widths the width function is piecewise linear.
  let scale = Math.min(heightLimit,maxScale);
  if (measure(scale).rowWidth > availableWidth) {
    let high = scale;
    scale = 0;
    for (let i = 0; i < 32; i++) {
      const mid = (scale + high) / 2;
      if (measure(mid).rowWidth <= availableWidth + 1e-6) scale = mid;
      else high = mid;
    }
  }
  const {slots, gaps, rowWidth} = measure(scale);
  const floor = 94 + Math.max(0, availableHeight - maxHeight * scale) * 0.4;
  let left = (width - rowWidth) / 2;
  return {scale, floor, groups: groups.map((group, i) => {
    const inset = (slots[i] - group.widthCm * scale) / 2;
    const figures = group.art.map(art => ({
      left: inset + art.positionCm * scale, width: art.widthCm * scale, height: art.displayHeightCm * scale
    }));
    const captionWidth = Math.min(160, slots[i] + Math.min(0, gaps[i - 1] ?? 0, gaps[i] ?? 0) - 4);
    const result = {id: group.entry.id, left, width: slots[i], captionWidth: Math.max(1, captionWidth),
      height: Math.max(...figures.map(f => f.height)) + floor + 8, figures};
    left += slots[i] + (gaps[i] ?? 0);
    return result;
  })};
}

// Coordinates span the remaining travel of the visible figure. 0 and 100 align its edges.
// The editor uses this same geometry at desktop scale, including the space for the form.
export function sceneLayout(config,width,height,compact=false) {
  const x=config.screen.login.x, list=config.characters;
  const left=compact?0:28+(width-386)*x/100;
  const right=compact?width:width-left-330;
  const split=!compact && Math.min(left,right)>200 && list.length>1;
  const cut=split?Math.max(1,Math.min(list.length-1,Math.round(list.length*left/(left+right)))):0;
  const regions=compact ? [[0,width,list]] : split ?
    [[0,left-12,list.slice(0,cut)],[width-right+12,right-12,list.slice(cut)]] :
    [[right>left?width-right+12:0,Math.max(left,right)-12,list]];
  const groups=[];
  // A central form splits the available width, but the figures still share one ruler and floor.
  const layout=([,w,characters],limit)=>calculateLayout({...config,characters},Math.max(w,1),
    Math.max(120,height-(compact?0:80)),limit);
  const rows=regions.map(region=>layout(region));
  const limit=Math.min(...rows.map(row=>row.scale));
  for (const [i,region] of regions.entries()) {
    if (rows[i].scale>limit) rows[i]=layout(region,limit);
  }
  const floor=Math.min(...rows.map(row=>row.floor));
  for(const [j,[offset,,characters]] of regions.entries()) {
    const row=rows[j];
    for(const [i,g] of row.groups.entries()) {
      const entry=characters[i];
      const figures=g.figures.map((f,k)=>{
        const art=entry.art[k], pos=art.placement;
        if(!pos) return {...f,left:offset+g.left+f.left,bottom:floor+(compact?0:58)};
        const ratio=art.bounds.width/art.bounds.height*(art.widthScale??1);
        const h=Math.min(height, width/ratio, height*.68*art.heightCm/170*(art.displayScale??1)*(entry.displayScale??1));
        return {width:h*ratio,height:h,left:(width-h*ratio)*pos.x/100,bottom:(height-h)*(1-pos.y/100)};
      });
      const first=figures[0], free=!!entry.art[0].placement;
      const captionWidth=free?Math.min(160,width):g.captionWidth;
      const center=free?first.left+first.width/2:offset+g.left+g.width/2;
      groups.push({id:g.id,figures,captionWidth,
        center:Math.min(width-captionWidth/2,Math.max(captionWidth/2,center)),
        bottom:Math.max(compact?0:52,first.bottom-88)});
    }
  }
  return groups;
}
