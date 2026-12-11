import {clamp,segment,placard,flag,particleBurst,sprite} from './drawing';
const folder='./assets/effects/';
export async function loadArt(){
  const keys=['field','spear','bow','horse','general','foe-spear'];
  const assets={};
  await Promise.all(keys.map(async k=>{const img=new Image();img.src=folder+'chengdu-'+k+'.webp';try{await img.decode();assets[k]=img}catch{}}));
  return assets;
}
const opening=2.2,roundTime=4.5,impact=.53;
export const impactTime=opening+roundTime*impact;
export const duration=r=>opening+r.rounds.length*roundTime+1.3;
export function moment(r,t){
  const elapsed=t-opening;
  const idx=clamp(Math.floor(elapsed/roundTime),0,r.rounds.length-1);
  const phase=clamp((elapsed-idx*roundTime)/roundTime);
  const round=r.rounds[idx],prev=r.rounds[idx-1];
  const landed=elapsed>=0 && phase>=impact;
  return {idx,phase,round,elapsed,landed,ended:elapsed>=roundTime*r.rounds.length,
    ally:landed?round.player:prev?.player??r.count,foe:landed?round.enemy:prev?.enemy??r.opponent.troops,
    before:[prev?.playerUnits||r.army,prev?.enemyUnits||r.enemyArmy],after:[round.playerUnits,round.enemyUnits]};
}
function rosterSlots(report){
 const slots=[];
 for(const [side,roster] of [report.army,report.enemyArmy].entries()){
  const order=side?['horse','spear','engineer','bow']:['spear','bow','horse','engineer'];
  let n=0;
  for(const type of order)for(let j=0;j<roster[type];j++,n++){
   const lane=n%4,rank=Math.floor(n/4);
   slots.push({side,type,j,lane,rank,n,y:.565+lane*.083+rank*.02,x:side?.70+rank*.13+lane*.018:.38-rank*.12-lane*.019});
  }
 }
 return slots;
}
export function createScene(canvas,art,report){
 const ctx=canvas.getContext('2d'),slots=rosterSlots(report);let w,h,dpr;
 function draw(t,reduce=false){
  const rect=canvas.getBoundingClientRect();const scale=Math.min(window.devicePixelRatio||1,2);
  if(w!==rect.width||h!==rect.height||dpr!==scale){w=rect.width;h=rect.height;dpr=scale;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
  const c=ctx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
  const m=moment(report,t),p=m.phase,active=m.elapsed>=0&&!m.ended;
  const motion=reduce?0:1,first=m.idx===0,braced=first && m.round.tactic?.blocked;
  const approach=segment(p,.06,.51),recoil=segment(p,.57,.97),charge=(approach-recoil)*Number(active);
  const contact=clamp((p-impact)/.24);
  const impulse=active&&p>=impact&&p<impact+.08?Math.sin((p-impact)*80)*(1-(p-impact)/.08):0;
  c.save();const zoom=1+motion*(.025*charge+.012*segment(t,0,opening));c.translate(w*.5,h*.62);c.scale(zoom,zoom);c.translate(-w*.5+impulse*1.3*motion,-h*.62);
  if(art.field){const size=Math.max(w/art.field.width,h/art.field.height);c.drawImage(art.field,(w-art.field.width*size)/2,(h-art.field.height*size)*.54,art.field.width*size,art.field.height*size)}
  else{const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#889384');grad.addColorStop(.46,'#bdab72');grad.addColorStop(1,'#997b55');c.fillStyle=grad;c.fillRect(0,0,w,h)}
  const sz=Math.min(h*.19,w*.12);const positions=[];
  flag(c,w*.21,h*.55,sz/74,true,t*motion);flag(c,w*.85,h*.54,sz/74,false,t*motion);
  for(const s of slots){
   const aliveBefore=s.j<m.before[s.side][s.type],aliveAfter=s.j<m.after[s.side][s.type];
   if(!aliveBefore)continue;
   const removed=m.landed&&!aliveAfter,fade=removed?(reduce?0:1-segment(p,impact,impact+.15)):1;
   if(fade<=0)continue;
   const depth=.85+s.lane*.09;
   const join=s.side?(s.type==='horse'?(braced?.252:.37):.14):s.type==='spear'?.092:.024;
   let x=(s.x+(s.side?-1:1)*charge*join)*w;
   let y=s.y*h+motion*charge*(s.side?(braced?(s.lane-1.5)*h*.026:4):0);
   if(!s.side&&!braced)x-=motion*(approach-segment(p,.62,.99))*w*.036;
   const gait=motion*Math.sin(t*(s.type==='horse'?19:12)+s.n*1.5)*charge;
   const isHorse=s.type==='horse',lift=isHorse?4:1.8;
   const deflect=motion*Number(braced&&isHorse)*segment(p,.51,.62)*(1-segment(p,.75,.95));
   x+=deflect*w*.03;y+=(s.lane-1.5)*deflect*h*.055;
   const tilt=deflect*(s.lane-1.5)*.085+motion*((s.side?-.07:.08)*charge+gait*.025)+(removed?(1-fade)*.67:0);
   positions.push({s,x,y:y-Math.abs(gait)*lift,height:sz*depth*(isHorse?1.15:1),tilt,fade,removed});
  }
  const cast=motion*Number(active&&Boolean(m.round.skill))*(segment(p,0,.14)-segment(p,.21,.39));
  const general={x:w*(.15+.026*charge+.05*cast),y:h*.87,height:sz*1.45};
  const people=[...positions,{general:true,...general}].sort((a,b)=>a.y-b.y);
  for(const u of people){
   if(u.general){sprite(c,art.general,u.x,u.y+Math.sin(t*3)*motion,u.height,false,(-.065*charge+.14*cast)*motion,1,'general',false);
    if(cast>.2){c.save();c.strokeStyle='rgba(255,219,125,'+cast*.85+')';c.lineWidth=2.3;c.beginPath();c.ellipse(u.x+u.height*.30,u.y-u.height*.62,u.height*.49,u.height*.22,-.38,-1.55,1.2);c.stroke();c.restore();}
    placard(c,u.x,u.y-u.height-3,cast>.35?'张梁 · 破围':'张梁','#24483ee8');continue}
   const {s,x,y,height,fade,tilt}=u;const key=s.type==='engineer'?'spear':s.type;
   if(active&&s.type==='horse'&&motion)particleBurst(c,x+height*.22,y,((t*2.7+s.n*.23)%1)*charge,height*.49,'dust',s.n+2);
   sprite(c,art[(s.side&&key!=='horse'?'foe-':'')+key]||art[key],x,y,height,s.side===1&&key!=='horse',tilt,fade,s.type,s.side);
   if(motion&&active&&s.type==='spear'&&!s.side&&p>.28&&p<.64){c.strokeStyle='#e9dfbfaa';c.lineWidth=2;c.beginPath();c.moveTo(x+height*.13,y-height*.47);c.lineTo(x+height*(.54+charge*.23),y-height*.53);c.stroke()}
  }
  if(active&&p>=.34&&p<impact && m.before[0].bow && !reduce){
   const a=(p-.34)/(impact-.34);for(let i=0;i<Math.min(m.before[0].bow,5);i++){const sx=w*(.29-i*.009),sy=h*(.61+i*.04),ex=w*(.49+i*.028),ey=h*(.56+i*.045),x=sx+(ex-sx)*a,y=sy+(ey-sy)*a-h*.17*Math.sin(Math.PI*a);c.strokeStyle='#48392a';c.lineWidth=1.7;c.beginPath();c.moveTo(x-9,y-2+4*Math.cos(Math.PI*a));c.lineTo(x,y);c.stroke()}}
  if(active&&p>=impact&&p<impact+.24&&!reduce){
   for(let i=0;i<3;i++){const x=w*((braced?.46:.36)+i*.025),y=h*(.51+i*.102);particleBurst(c,x,y,contact,sz*.58,'spark',i*32+9)}
   if(m.round.skill&&contact<.65){c.strokeStyle='rgba(255,232,158,'+(1-contact)+')';c.lineWidth=3*(1-contact);c.beginPath();c.ellipse(w*.44,h*.64,sz*.85,sz*.32,-.28,-1.3,1.25);c.stroke()}
  }
  if(m.landed&&active&&p<.83){
   for(const [i,hit] of m.round.hits.entries()){const ally=hit.side==='ally';const x=(ally?.65:.32)*w,y=(ally?.44:.51)*h-motion*contact*9;
    placard(c,x,y,(hit.critical?'暴击 ':'')+'−'+hit.loss,ally?'#854230ec':'#304a3ff0')}
  }
  c.restore();
 }
 return draw;
}

