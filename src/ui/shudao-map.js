import {militaryTargets} from '../core/systems/military-news';
import {shudaoSites} from '../core/systems/shudao';

const artRoot='./shudao-art/';
const ink={ally:'#60d6c1',patrol:'#e3986a',other:'#dfb5fa'};
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function loadImage(path){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=reject;
    image.src=new URL(path,new URL(artRoot,location.href)).href;
  });
}

export function createShudaoMap(canvas,onSelect,onProgress){
  const ctx=canvas.getContext('2d'),pointers=new Map(),icons=new Map();
  let art,terrain,loading,snapshot,selected,active=false,raf=0;
  let zoom=1,panX=0,panY=0,scale=1,width=1,height=1,moved=false,origin,lastPaint=0;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const point=([lon,lat])=>{
    const [west,south,east,north]=art.bounds;
    return [width/2+panX+((lon-west)/(east-west)-.5)*art.size[0]*scale,
      height/2+panY+(.5-(lat-south)/(north-south))*art.size[1]*scale];
  };
  function line(coords,color,dash=[],offset=0,width=2){
    ctx.beginPath();
    coords.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.setLineDash(dash);ctx.lineDashOffset=offset;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();ctx.setLineDash([]);ctx.lineDashOffset=0;
  }
  function visibleSites(){
    return {...art.sites,...Object.fromEntries((snapshot?.newsSites||[]).map(id=>[id,{...militaryTargets[id],width:96}]))};
  }
  function marchIcon(x,y,march){
    ctx.save();ctx.translate(x,y);ctx.lineWidth=2;ctx.strokeStyle='#26382e';ctx.fillStyle=ink[march.kind];
    if(march.cart){
      ctx.fillRect(-9,-14,18,9);ctx.strokeRect(-9,-14,18,9);
      for(const wheel of [-6,6]){ctx.beginPath();ctx.arc(wheel,-4,3,0,Math.PI*2);ctx.fill();ctx.stroke();}
    }else{
      ctx.beginPath();ctx.moveTo(-4,0);ctx.lineTo(-4,-22);ctx.lineTo(11,-19);ctx.lineTo(7,-15);ctx.lineTo(11,-12);ctx.lineTo(-4,-12);
      ctx.stroke();ctx.fill();
    }
    ctx.restore();
  }
  function draw(stamp){
    raf=0;
    if(!active||!terrain)return;
    if(stamp-lastPaint<30){repaint();return;}
    lastPaint=stamp;
    width=canvas.clientWidth;height=canvas.clientHeight;
    if(!width||!height)return;
    const dpr=Math.min(devicePixelRatio||1,2);
    const pixelsW=Math.round(width*dpr),pixelsH=Math.round(height*dpr);
    if(canvas.width!==pixelsW||canvas.height!==pixelsH){canvas.width=pixelsW;canvas.height=pixelsH;}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle='#26382e';ctx.fillRect(0,0,width,height);
    scale=Math.min(width/art.size[0],height/art.size[1])*zoom;
    const w=art.size[0]*scale,h=art.size[1]*scale;
    ctx.drawImage(terrain,(width-w)/2+panX,(height-h)/2+panY,w,h);
    line(art.road.map(point),'#f0d29c');
    line(art.patrolRoad.map(point),ink.patrol,[5,6]);
    const sites=visibleSites();
    for(const [id,site] of [['home',art.home],...Object.entries(sites)]){
      const [x,y]=point(site.geo),name=id==='home'?site.name:(shudaoSites[id]||militaryTargets[id]).name;
      const icon=icons.get(id),size=clamp(site.width*scale,29,82);
      if(icon){const h=size*icon.height/icon.width;ctx.drawImage(icon,x-size/2,y-h+7,size,h);}
      ctx.font='bold 13px Georgia, serif';ctx.textAlign='center';
      const label=ctx.measureText(name).width+12;
      ctx.fillStyle=id===selected?'#8a673b':'#24352eea';ctx.fillRect(x-label/2,y+6,label,20);
      ctx.fillStyle='#fff0c7';ctx.fillText(name,x,y+21);
    }
    if(!snapshot)return;
    const now=snapshot.now+performance.now()-snapshot.received;
    for(const march of snapshot.marches){
      if(now>=march.end)continue;
      const road=march.kind==='patrol'?art.patrolRoad:art.road.slice(0,art.road.findIndex(p=>p.join()===sites[march.targetId]?.geo.join())+1);
      if(road.length<2)continue;
      const part=now<march.arrive?(now-march.start)/(march.arrive-march.start):
        now<march.battleEnd?1:1-(now-march.battleEnd)/(march.end-march.battleEnd);
      const route=road.map(point),p=clamp(part,0,1)*(route.length-1),i=Math.min(Math.floor(p),route.length-2);
      const [x,y]=route[i].map((v,j)=>v+(route[i+1][j]-v)*(p-i));
      line(route,'#26382e',[],0,5);
      line(route,ink[march.kind],[5,6],reduce.matches||now>=march.arrive?0:-(now%1100)/100);
      marchIcon(x,y,march);
    }
    if(!reduce.matches&&snapshot.marches.length)raf=requestAnimationFrame(draw);
  }
  function repaint(){if(active&&!raf)raf=requestAnimationFrame(draw);}
  const sizeObserver=new ResizeObserver(repaint);
  function start(){
    if(loading)return loading;
    let progress=10;onProgress(progress);
    const loaded=value=>{progress+=40;onProgress(progress);return value;};
    loading=Promise.all([
      fetch(artRoot+'atlas.json').then(res=>{if(!res.ok)throw Error('atlas');return res.json();}).then(loaded),
      loadImage('corridor-preview.webp').catch(()=>loadImage('corridor-terrain.webp')).then(loaded)
    ]).then(([config,base])=>{
      art=config;terrain=base;onProgress(100);repaint();
      if(base.src.endsWith('/corridor-preview.webp')){
        loadImage('corridor-terrain.webp').then(detail=>{terrain=detail;repaint();},()=>{});
      }
      for(const [id,site] of [['home',art.home],...Object.entries(art.sites)]){
        loadImage(site.image).then(icon=>{icons.set(id,icon);repaint();},()=>{});
      }
    }).catch(()=>{loading=null;onProgress(-1);});
    return loading;
  }
  function zoomAt(factor,x=width/2,y=height/2){
    const next=factor===0?1:clamp(zoom*factor,1,4),ratio=next/zoom;
    panX=factor===0?0:x-width/2-(x-width/2-panX)*ratio;
    panY=factor===0?0:y-height/2-(y-height/2-panY)*ratio;
    zoom=next;repaint();
  }
  canvas.addEventListener('pointerdown',event=>{
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,[event.offsetX,event.offsetY]);
    if(pointers.size===1){origin=[event.offsetX,event.offsetY];moved=false;}else moved=true;
  });
  canvas.addEventListener('pointermove',event=>{
    const from=pointers.get(event.pointerId);if(!from)return;
    const x=event.offsetX,y=event.offsetY,other=[...pointers].find(([id])=>id!==event.pointerId)?.[1];
    if(other)zoomAt(Math.hypot(x-other[0],y-other[1])/Math.max(1,Math.hypot(from[0]-other[0],from[1]-other[1])),(x+other[0])/2,(y+other[1])/2);
    else if(moved||Math.hypot(x-origin[0],y-origin[1])>5){moved=true;panX+=x-from[0];panY+=y-from[1];repaint();}
    pointers.set(event.pointerId,[x,y]);
  });
  canvas.addEventListener('pointerup',event=>{
    pointers.delete(event.pointerId);if(moved||!art)return;
    const hit=Object.entries(visibleSites()).find(([,site])=>{
      const [x,y]=point(site.geo);
      return Math.abs(event.offsetX-x)<Math.max(23,site.width*scale/2)&&event.offsetY>y-clamp(site.width*scale,29,82)&&event.offsetY<y+29;
    });
    if(hit)onSelect(hit[0]);
  });
  canvas.addEventListener('pointercancel',event=>pointers.delete(event.pointerId));
  canvas.addEventListener('wheel',event=>{event.preventDefault();zoomAt(Math.exp(-event.deltaY*.002),event.offsetX,event.offsetY);},{passive:false});
  return {start,zoom:zoomAt,show(){active=true;sizeObserver.observe(canvas);repaint();},
    hide(){active=false;sizeObserver.disconnect();cancelAnimationFrame(raf);raf=0;pointers.clear();},
    update(data,id){snapshot=data?{...data,received:performance.now()}:null;selected=id;repaint();}};
}
