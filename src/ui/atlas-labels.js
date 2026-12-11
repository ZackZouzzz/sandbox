// Place nameplates in screen space. Geography and march endpoints stay in map space.
export function attachAtlasLabels(realm,pins,decoration){
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function layout(){
    if(realm.dataset.mode!=='world'){decoration.replaceChildren();return;}
    const w=realm.clientWidth,h=realm.clientHeight;
    if(!w||!h)return;
    const rect=realm.getBoundingClientRect(),occupied=[];
    for(const item of realm.querySelectorAll('.map-title,.map-modes,#world-origin:not([hidden])')){
      const r=item.getBoundingClientRect();
      occupied.push([r.left-rect.left-3,r.top-rect.top-3,r.right-rect.left+3,r.bottom-rect.top+3]);
    }
    const items=[...pins.querySelectorAll('button:not([hidden])')];
    const ink=[],stamps=[],seen=new Set();
    for(const el of items){
      const x=parseFloat(el.style.left)*w/100,y=parseFloat(el.style.top)*h/100;
      const bw=el.offsetWidth,bh=el.offsetHeight;
      let best=null;
      for(const dy of [21,-28,45,-52,69,-76,92,-100]){
        for(const dx of [0,-bw*.55,bw*.55,-bw,bw]){
          const cx=clamp(x+dx,bw/2+5,w-bw/2-5),cy=clamp(y+dy,bh/2+5,h-bh/2-5);
          const box=[cx-bw/2-2,cy-bh/2-2,cx+bw/2+2,cy+bh/2+2];
          let score=Math.hypot(cx-x,cy-y)+(cy<y?5:0);
          for(const r of occupied)score+=Math.max(0,Math.min(r[2],box[2])-Math.max(r[0],box[0]))*Math.max(0,Math.min(r[3],box[3])-Math.max(r[1],box[1]))*10;
          if(!best||score<best.score)best={cx,cy,box,score};
        }
      }
      occupied.push(best.box);
      el.style.setProperty('--label-x',(best.cx-x)+'px');el.style.setProperty('--label-y',(best.cy-y)+'px');
      ink.push('<line x1="'+x+'" y1="'+y+'" x2="'+best.cx+'" y2="'+best.cy+'"/>');
      const point=x+','+y;
      if(!seen.has(point)){
        stamps.push('<image href="assets/buildings/'+el.dataset.stamp+'.webp" x="'+(x-20)+'" y="'+(y-29)+'" width="40" height="32"/>');
        seen.add(point);
      }
    }
    const svg='<g>'+ink.join('')+'</g>'+stamps.join('');
    if(decoration.innerHTML!==svg)decoration.innerHTML=svg;
  }
  new ResizeObserver(layout).observe(realm);
  return layout;
}

