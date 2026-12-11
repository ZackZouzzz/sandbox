import {battleParties,castIdentity,battleCue,skillVisual,beats} from '../core/systems/battle-presentation';
import {brushNumber,campSilhouette,engineerDebris} from './impact-art';
import {drawSignal} from './battle-signals';
import {fireSkiffScene} from './fire-skiff';
import {drawFireSkiff} from './fire-skiff-paint';
import {redCharge} from './red-charge';
import {drawRedCharge} from './red-charge-paint';
import {frontField} from '../render/campaign-art';
import {clamp,flag,particleBurst,placard,segment,sprite} from './drawing';

const cache=new Map();
function bitmap(path){
  if(!cache.has(path)){
    const image=new Image();image.src=path;
    cache.set(path,image.decode().then(()=>image).catch(()=>{cache.delete(path);return null}));
  }
  return cache.get(path);
}
const terrainFile={food:'chengdu-field.webp',wood:'forest-field.webp',stone:'quarry-field.webp'};
const soldierFile={spear:'chengdu-spear',bow:'chengdu-bow',horse:'allied-horse',engineer:'chengdu-spear',
  'foe-spear':'chengdu-foe-spear','foe-engineer':'chengdu-foe-spear','foe-horse':'chengdu-horse','foe-bow':'foe-bow'};
export function loadEncounterArt(report,target,media,onReady){
  const dir='./assets/effects/';
  const terrain=report.convoy?(report.convoy.route==='valley'?'wood':'stone'):target.land;
  const field=(!report.convoy&&frontField(target))||terrainFile[terrain];
  const files={cloud:dir+'battle-cloud.webp',field:field?dir+field:media.effects.battlefield,
    'ally-general':dir+'ally-commander.webp','enemy-general':dir+'enemy-commander.webp'};
  if(target.veteran==='huochuan'){
    files.skiff=dir+'fire-skiff.webp';
    for(const prop of ['pier','flame','steam','splash'])files['hengjiang-'+prop]=dir+'hengjiang-'+prop+'.webp';
  }
  const fallback={};
  const rosterChanges=report.rounds.some(r=>r.playersLost||r.enemiesLost);
  for(const [side,army] of [['ally',report.army],['enemy',report.enemyArmy]]){
    for(const type of ['horse','spear','bow','engineer']){
      if(army&&!army[type])continue;
      const sheet=side+'-'+type+'-poses',key=(side==='enemy'?'foe-':'')+type;
      files[sheet]=dir+sheet+'.webp';
      if(type==='horse')files[side+'-horse-gallop']=dir+side+'-horse-gallop.webp';
      if(rosterChanges)files[side+'-'+type+'-fall']=dir+side+'-'+type+'-fall.webp';
      fallback[sheet]=[key,dir+soldierFile[key]+'.webp'];
    }
  }
  const parties=battleParties(report);
  const actors=[...parties.ally,...parties.enemy];
  for(const r of report.rounds)for(const e of r.effects||[]){
    const actor=castIdentity(parties,{...e,kind:'skill'});actors.push(actor);
    const key=skillVisual({...e,kind:'skill'}).signature;
    if(key)files['spell-'+key]=dir+'spell-'+key+'.webp';
    if(actor?.castFigure)files['cast-'+actor.asset]=dir+actor.castFigure;
  }
  for(const h of actors)if(h?.asset){
    const portrait='portrait-'+h.asset,figure='figure-'+h.asset;
    if(h.figure){files[figure]=dir+h.figure;fallback[figure]=[portrait,media.portraits[h.asset]];}
    else files[portrait]=media.portraits[h.asset];
  }
  for(const [key,path] of Object.entries(files)){
    if(path)bitmap(path).then(image=>{
      if(image)onReady(key,image);
      else if(fallback[key]){
        const [backup,url]=fallback[key];bitmap(url).then(img=>{if(img)onReady(backup,img)});
      }
    });
  }
}

const timing=beats.troops;
function infantryPose(type,p){
  if(p>=timing.home)return 0;
  if(p>=timing.recover)return 3;
  if(type==='bow')return p>=timing.loose?2:p>=timing.bowDraw?1:0;
  return p>=beats.impact?2:p>=timing.brace?1:0;
}
function advance(type,p){
  const pullback=segment(p,timing.recover,timing.home);
  if(type==='spear')return (.68*segment(p,.02,.32)+.32*segment(p,.38,beats.impact))*(1-pullback);
  return segment(p,0,beats.impact)*(1-pullback);
}
const maxPieces=16;
function inferredRoster(opening,remaining){
  const counts={spear:0,horse:0,engineer:0,bow:0};
  const types=Object.keys(counts).filter(kind=>opening[kind]>0);
  for(let i=0;types.length&&i<remaining;i++){
    const next=types.reduce((best,kind)=>opening[kind]/(1+counts[kind])>opening[best]/(1+counts[best])?kind:best);
    counts[next]++;
    if(counts[next]===opening[next])types.splice(types.indexOf(next),1);
  }
  return counts;
}
// Keep small parties one-to-one. Large formations retain every represented unit type.
function ranks(opening,side,formation){
  const entries=Object.entries(opening).filter(([,n])=>n>0);
  const total=entries.reduce((s,[,n])=>s+n,0);
  const sizes=entries.map(()=>1);
  while(sizes.reduce((a,b)=>a+b,0)<Math.min(maxPieces,total)){
    let best=0;
    for(let i=1;i<sizes.length;i++)if(entries[i][1]/sizes[i]>entries[best][1]/sizes[best])best=i;
    sizes[best]++;
  }
  const pieces=[];const nSlots=sizes.reduce((a,b)=>a+b,0);
  const lanes=nSlots<=6?3:4,columns=Math.ceil(nSlots/lanes);
  for(const [i,[type,count]] of entries.entries()){
    for(let j=0;j<sizes[i];j++){
      const n=pieces.length,lane=n%lanes,col=Math.floor(n/lanes);
      const cross=lanes===1?0:(lane/(lanes-1)-.5);
      const shape=formation==='wedge'?.09*(1-Math.abs(cross)*2):formation==='crane'?.10*Math.abs(cross)*2:0;
      const x=.35-col*(.16/Math.max(1,columns-1))+shape;
      pieces.push({side,type,min:Math.floor(j*count/sizes[i])+1,n,x:side?1-x:x,y:.60+cross*.26+col*.019,lane:cross});
    }
  }
  return pieces;
}
function arrow(c,x,y,toX,toY,p,h){
  const dx=toX-x,dy=toY-y;
  const ax=x+dx*p,ay=y+dy*p-4*p*(1-p)*h*.30;
  const angle=Math.atan2(dy-4*(1-2*p)*h*.30,dx);
  c.save();c.translate(ax,ay);c.rotate(angle);c.strokeStyle='#37291d';c.lineWidth=2;c.beginPath();c.moveTo(-12,0);c.lineTo(1,0);c.stroke();c.fillStyle='#e7dec5';c.beginPath();c.moveTo(3,0);c.lineTo(-2,-2);c.lineTo(-2,2);c.fill();c.restore();
}
function skillMark(c,x,y,size,kind,energy){
  c.save();c.translate(x,y);c.scale(size,size);c.globalAlpha=.45+.5*energy;
  c.lineWidth=.035;c.strokeStyle=kind==='guard'?'#a2f4de':kind==='unit'?'#f9ce7e':'#ffb469';
  c.beginPath();
  if(kind==='guard'){c.moveTo(0,-.72);c.quadraticCurveTo(.23,-.57,.39,-.57);c.quadraticCurveTo(.41,-.18,0,.02);c.quadraticCurveTo(-.41,-.18,-.39,-.57);c.closePath()}
  else if(kind==='unit'){c.ellipse(0,-.05,.55,.17,0,0,Math.PI*2);c.moveTo(-.24,-.62);c.lineTo(0,-.78);c.lineTo(.24,-.62)}
  else c.ellipse(.02,-.4,.69,.23,-.45,-1.6,1.3);
  c.stroke();c.restore();
}
export function encounterScene(canvas,report,target,frames){
  const c=canvas.getContext('2d');
  if(!c)return ()=>{};
  const opening=[report.army||{spear:frames[0].player},
    report.enemyArmy||globalThis.SanguoBattle?.defendingArmy({...target,troops:frames[0].enemy})||{spear:frames[0].enemy}];
  const rosters=new Map(frames.map(frame=>[frame,[0,1].map(side=>{
    const count=side?frame.enemy:frame.player;
    const saved=side?frame.enemyUnits:frame.playerUnits;
    return count===0?{spear:0,horse:0,engineer:0,bow:0}:saved||inferredRoster(opening[side],count);
  })]));
  const strength=(frame,side)=>rosters.get(frame)[side];
  const pieces=[...ranks(strength(frames[0],0),0,report.formation),...ranks(strength(frames[0],1),1,report.opponent?.formation||target.formation)];
  const parties=battleParties(report),team=parties.ally;
  const titles=[team[0]?.name||'青川军',report.opponent?.name||target.enemy||target.name];
  const fireScenes=new Map(frames.filter(e=>e.water?.label==='横江火攻').map(e=>[e,fireSkiffScene(report,e)]));
  const charges=new Map(frames.filter(e=>e.water?.label==='回马再袭').map(e=>[e,redCharge(report,e)]));
  const visuals=new Map(frames.filter(f=>f.kind==='skill').map(f=>[f,skillVisual(f)]));
  return (art,frame,previous,phase,reduce,position)=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const ratio=Math.min(2,devicePixelRatio||1);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)}
    c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
    const skill=frame.kind==='skill',attacker=frame.side==='enemy'?1:0;
    const isHit=frame.kind==='hit'&&(attacker?previous.enemy:previous.player)>0;
    const motion=reduce?0:1,reach=segment(phase,0,.48)-segment(phase,.58,.99);
    const drive=motion*reach,landed=phase>=beats.impact;
    const pulse=clamp((phase-.5)/.37);
    const critical=isHit && frame.critical;
    const cue=frame.kind==='hit'&&!isHit?null:battleCue(report,frame),visual=visuals.get(frame);
    const blocked=frame.tactic?.blocked||cue?.id==='brace';
    const t=frame.round+phase;
    c.save();
    const zoom=1+drive*(critical?.028:.012);
    c.translate(w*.5,h*.64);c.scale(zoom,zoom);c.translate(-w*.5,-h*.64);
    if(art.field){const k=Math.max(w/art.field.width,h/art.field.height);c.drawImage(art.field,(w-art.field.width*k)/2,(h-art.field.height*k)*.52,art.field.width*k,art.field.height*k)}
    else{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#657565');g.addColorStop(.48,'#ab9a70');g.addColorStop(1,'#776344');c.fillStyle=g;c.fillRect(0,0,w,h)}
    if(art.cloud){
      c.save();
      for(const [offset,altitude,scale,speed,opacity] of [[.09,.045,.45,.008,.64],[.71,.01,.32,.014,.79]]){
        const width=w*scale,height=width*art.cloud.height/art.cloud.width;
        const x=((offset+(reduce?0:position)*speed+scale)%(1+scale)-scale)*w;
        c.globalAlpha=opacity;c.drawImage(art.cloud,x,h*altitude,width,height);
      }
      c.restore();
    }
    if(!parties.enemy[0].asset)campSilhouette(c,w,h);
    const fire=isHit&&fireScenes.get(frame);
    if(fire){drawFireSkiff(c,art,fire,w,h,phase,reduce);c.restore();return;}
    const charge=isHit&&charges.get(frame);
    if(charge){drawRedCharge(c,art,charge,w,h,phase,reduce);c.restore();return;}
    const size=Math.min(w*.111,h*.172),entities=[];
    for(const side of [0,1])if((side?frame.enemy:frame.player)>0||isHit&&phase<1&&(side?previous.enemy:previous.player)>0)flag(c,(side?.84:.16)*w,h*.47,size/80,!side,t*motion,titles[side].slice(0,1));
    const before=[strength(previous,0),strength(previous,1)],after=[strength(frame,0),strength(frame,1)];
    const defender=1-attacker,partial=new Map();
    // Each attacking rank aims at a visible defender in its own lane. Prefer ranks taking losses this event.
    const opposing=isHit?pieces.filter(q=>q.side===defender&&q.min<=before[defender][q.type]):[];
    const receiving=opposing.filter(q=>before[defender][q.type]>after[defender][q.type]);
    const targets=receiving.length?receiving:opposing;
    function opponent(piece){
      let best=null,score=Infinity;
      for(const q of targets){
        const distance=Math.abs(q.y-piece.y)*3+Math.abs(q.x-piece.x)*.3;
        if(distance<score){best=q;score=distance}
      }
      return best;
    }
    if(critical&&frame.loss>0){
      for(const piece of pieces){
        const {side,type,min}=piece;
        if(side!==defender||before[side][type]<=after[side][type]||min>before[side][type])continue;
        // Last represented squad can lose soldiers without losing its marker.
        partial.set(type,min<=after[side][type]?piece:null);
      }
    }
    for(const piece of pieces){
      const {side,type,n,lane}=piece;const was=piece.min<=(before[side][type]||0),alive=piece.min<=(after[side][type]||0);
      if(!was&&!alive)continue;
      const hurt=isHit&&frame.loss>0&&side===defender&&(before[side][type]||0)>(after[side][type]||0);
      const falling=hurt&&was&&!alive&&landed;
      const fade=falling?(reduce?0:1-.88*segment(phase,.87,1)):was&&!alive?(reduce?Number(!landed):1-segment(phase,.50,.73)):1;
      if(fade<=0)continue;
      const sign=side?-1:1,own=attacker===side;
      const surge=type==='horse'?(blocked?.17:.25):type==='spear'?.13:type==='engineer'?.11:type==='bow'?.025:.06;
      const intercept=isHit&&blocked&&!side&&type===(frame.tactic?.counter||'spear');
      const interceptReach=type==='horse'?.20:type==='engineer'?.16:.075;
      const slide=isHit?(intercept?drive*interceptReach:own?drive*surge:-motion*(segment(phase,beats.impact,.64)-segment(phase,.66,1))*.037):0;
      const flank=type==='horse'&&own&&isHit?Math.sin(phase*Math.PI)*motion*(lane>=0?.035:-.035):0;
      const turning=side&&type==='horse'&&cue?.id==='rally'?drive*.065:0;
      let x=(piece.x+sign*slide+turning)*w,y=(piece.y+flank)*h+motion*(blocked&&type==='horse'&&own?lane*reach*h*.10:0);
      const height=size*(.93+lane*.24)*(type==='horse'?1.16:1);
      const mark=own&&isHit?opponent(piece):null;
      const aim=mark&&{x:mark.x*w-sign*size*.12,y:mark.y*h-size*(.93+mark.lane*.24)*.58};
      const gallop=own&&isHit&&type==='horse'&&!reduce;
      if(aim&&motion&&own&&isHit&&(type==='spear'||type==='horse')&&cue?.id!=='rally'){
        const travel=advance(type,phase);
        // The drawn pike tip sits at the front edge of its frame, above the soldier's feet.
        const tip=type==='spear'?.73:.58, elevation=type==='spear'?.73:.77;
        x=piece.x*w+(aim.x-sign*height*tip-piece.x*w)*travel;
        y=piece.y*h+(aim.y+height*elevation-piece.y*h)*travel+flank*h*(1-travel);
      }
      const gait=drive*Number(isHit&&own)*Math.sin(phase*(type==='horse'?22:13)+n);
      const stagger=hurt&&motion?segment(phase,.50,.57)-segment(phase,.64,.82):0;
      const u={x:x-sign*stagger*size*.11,y:y-Math.abs(gait)*(gallop?0:1.3),height,aim,gallop,type,side,fade,tilt:sign*(gait*.04+drive*.06*Number(own)),n,falling,stagger};
      entities.push(u);
      if(landed&&partial.get(type)===piece){
        entities.push({...u,x:u.x-sign*size*.24,y:u.y+size*.12,height:u.height*.88,falling:true,fade:1-.32*segment(phase,.88,1)});
      }
    }
    const actor=castIdentity(parties,frame);
    const leaders=[];
    for(const [side,roster] of [parties.ally,parties.enemy].entries()){
      if(!(side?frame.enemy:frame.player)&&!(isHit&&phase<1&&(side?previous.enemy:previous.player)>0))continue;
      const seated=roster.slice();
      if(actor&&!visual?.formation&&side===attacker&&!seated.some(h=>h.name===actor.name))seated[0]=actor;
      seated.forEach((hero,i)=>leaders.push({hero,name:hero.name,side,seat:i,x:(side?[.80,.91,.72]:[.20,.09,.28])[i],y:[.89,.59,.46][i]}));
    }
    for(const leader of leaders){
      const casting=skill&&actor&&attacker===leader.side&&actor.name===leader.name;
      entities.push({...leader,leader:true,x:w*(leader.x+(casting?(leader.side?-.085:.085)*drive:0)),y:h*leader.y,height:size*(leader.seat?1.43:1.78),casting});
    }
    entities.sort((a,b)=>a.y-b.y);
    if(visual){
      c.save();c.lineWidth=1.5;c.strokeStyle=visual.guard?'#aef8de':'#ffdf91';
      c.globalAlpha=reduce?.82:.56+.32*reach;
      for(const u of entities)if(u.side===attacker&&visual.recipients.includes(u.type)){
        c.beginPath();c.ellipse(u.x,u.y,u.height*.31,u.height*.07,0,0,Math.PI*2);c.stroke();
      }
      c.restore();
    }
    for(const u of entities){
      if(u.leader){
        const release=u.casting&&(reduce||phase>=beats.release);
        const standard=art[u.side?'enemy-general':'ally-general'];
        const figure=(release&&art['cast-'+u.hero.asset])||art['figure-'+u.hero.asset];
        const full=figure||(!u.hero.asset&&standard);
        if(full){
          const sway=motion*(u.casting?reach*.12-.035*Math.sin(phase*2*Math.PI):.016*Math.sin(position*2.8+u.seat));
          c.save();c.translate(u.x,u.y);c.scale(u.side&&figure?-1:1,1);
          c.fillStyle='#30271855';c.beginPath();c.ellipse(0,0,u.height*.19,u.height*.045,0,0,Math.PI*2);c.fill();
          c.transform(1,0,-sway,1,0,0);
          const width=u.height*full.width/full.height;c.drawImage(full,-width/2,-u.height,width,u.height);c.restore();
        }
        else if(!u.hero.asset)flag(c,u.x,u.y,.68,!u.side,t,'');
        if(u.hero?.skin){c.strokeStyle='#efd188';c.lineWidth=2;c.beginPath();c.ellipse(u.x,u.y,u.height*.30,u.height*.07,0,0,Math.PI*2);c.stroke()}
        if(u.casting){
          skillMark(c,u.x,u.y,u.height,frame.skillKind,reach);
          placard(c,u.x,u.y+8,frame.name,'#604b29ee');
        }
        placard(c,u.x,u.y-u.height*(full?1:1.2)-2,u.name,u.side?'#663b2de8':'#26473aea');
      }else{
        const path=(u.side?'foe-':'')+u.type;
        if(u.type==='horse'&&drive&&isHit&&attacker===u.side)particleBurst(c,u.x,u.y,(phase*2.5+u.n*.17)%1,size*.52,'dust',u.n+23);
        const prefix=(u.side?'enemy':'ally')+'-'+u.type;
        const reaction=u.falling&&art[prefix+'-fall'];
        const running=u.gallop&&art[prefix+'-gallop'];
        const poses=reaction||running||art[prefix+'-poses'];
        if(poses){
          const moving=isHit&&attacker===u.side;
          const cells=running?8:4;
          let pose=0;
          if(reaction)pose=reduce?3:Math.min(3,Math.floor(Math.max(0,phase-beats.impact)/.105));
          else if(moving&&!reduce)pose=u.type==='horse'?Math.floor(((phase*2+u.n*.13)%1)*cells):infantryPose(u.type,phase);
          const cell=poses.width/cells,width=u.height*cell/poses.height;
          c.save();c.globalAlpha=u.fade;c.translate(u.x,u.y);
          const breath=motion&&!moving?Math.sin(position*3+u.n)*.022:0;
          const returning=running&&cue?.id!=='rally'&&phase>=timing.recover&&phase<timing.home;
          c.scale((u.side?-1:1)*(returning?-1:1),1+breath);
          if(u.falling&&!reaction)c.rotate(-segment(phase,.5,.83)*1.38);
          else if(u.stagger&&!reaction)c.rotate(-u.stagger*.12);
          c.fillStyle='#30271b48';c.beginPath();c.ellipse(0,0,width*.23,u.height*.045,0,0,Math.PI*2);c.fill();
          if(motion&&landed&&phase<beats.impact+.105&&u.side===defender&&u.stagger)c.filter='brightness(1.8) saturate(.42)';
          c.drawImage(poses,pose*cell,0,cell,poses.height,-width/2,-u.height,width,u.height);c.restore();
          continue;
        }
        sprite(c,art[path],u.x,u.y,u.height,u.side?u.type!=='horse':u.type==='horse',u.tilt,u.fade,u.type,!!u.side);
      }
    }
    const sign=attacker?-1:1;
    const contact=entities.find(u=>u.side===attacker&&u.aim)?.aim;
    const hitX=contact?.x??w*(attacker?.39:.61),hitY=contact?.y??h*.60;
    const roundStart=frame.round>1?report.rounds[frame.round-2]:null;
    const actingArmy=attacker?roundStart?.enemyUnits||report.enemyArmy:roundStart?.playerUnits||report.army;
    if(isHit&&motion&&phase>=timing.loose&&phase<beats.impact+.045){
      const flight=clamp((phase-timing.loose)/(beats.impact-timing.loose));
      for(const u of entities)if(u.side===attacker&&u.type==='bow'&&u.aim){
        for(let shot=0;shot<3;shot++){
          const t=clamp(flight-shot*.08);
          if(t>0)arrow(c,u.x+sign*u.height*.32,u.y-u.height*.65,u.aim.x+shot*5*sign,u.aim.y+shot*4,t,h*(.55+shot*.13));
        }
      }
    }
    if(isHit&&frame.tactic?.counter==='engineer'){
      // The barrier is broken only on a recorded, countered quarry hit.
      for(let i=0;i<4;i++){
        const rubble=blocked&&landed;
        const x=w*(.56+i*.022),y=h*(.62+i*.033);
        c.fillStyle=rubble?'#a4977f':'#766e5d';c.strokeStyle='#504c41';
        c.fillRect(x,y,size*.20,rubble?size*.045:-size*.16);c.strokeRect(x,y,size*.20,rubble?size*.045:-size*.16);
      }
    }
    const sheet=visual?.signature&&art['spell-'+visual.signature];
    if(sheet){
      const source=entities.find(u=>u.casting);
      const startX=source?.x??w*(attacker?.76:.24),startY=source?source.y-source.height*.54:h*.58;
      const still=reduce||phase===1,p=still?.56:phase,travel=segment(p,beats.release,.68);
      const endX=w*(visual.guard?(attacker?.67:.33):(attacker?.42:.58)),endY=h*(visual.guard?.67:.52);
      const x=startX+(endX-startX)*travel,y=startY+(endY-startY)*travel;
      const cellW=sheet.width/4,cellH=sheet.height/2,i=p<beats.release?Math.floor(2*p/beats.release):Math.min(7,3+Math.floor(5*(p-beats.release)/(1-beats.release)));
      const width=Math.min(w*.48,h*.84)*(visual.follow?.66:1),height=width*cellH/cellW;
      c.save();c.translate(x,y);if(attacker)c.scale(-1,1);
      c.drawImage(sheet,(i%4)*cellW,Math.floor(i/4)*cellH,cellW,cellH,-width/2,-height/2,width,height);c.restore();
    }
    if(cue)drawSignal(c,cue.id,w,h,phase,reduce,art.skiff);
    if(isHit&&landed){
      if(motion&&pulse<.85&&actingArmy&&(actingArmy.horse||actingArmy.spear||actingArmy.engineer)){
        c.save();c.translate(hitX,hitY);c.scale(sign,1);c.strokeStyle='rgba(255,231,174,'+((1-pulse)*.9)+')';
        c.lineWidth=critical?4:2;c.beginPath();c.ellipse(0,0,size*(critical?.72:.47),size*.21,-.36,-1.6,1.24);c.stroke();c.restore();
      }
      if(motion&&pulse<1)for(let i=0;i<(critical?4:2);i++)particleBurst(c,hitX+w*(i-1)*.019,hitY+h*(i-1)*.025,pulse,size*(critical?.9:.47),'spark',i+frame.round*9);
      if(motion&&actingArmy?.engineer)engineerDebris(c,hitX,hitY+size*.36,size,pulse,sign);
      brushNumber(c,hitX,h*.46,(critical?'暴击 ':'')+'−'+frame.loss,pulse,reduce,critical?'critical':'loss');
    }
    if(skill&&visual?.guard&&phase>=beats.release){
      const guard=frame.detail?.match(/全军减伤 \+([0-9]+%)/)?.[1];
      if(guard)brushNumber(c,w*(attacker?.70:.30),h*.54,'护阵 '+guard,segment(phase,beats.release,1),reduce,'guard');
    }
    if(skill&&(!actor||visual?.formation))skillMark(c,w*(attacker?.70:.30),h*.72,size,frame.skillKind,reach);
    c.restore();
  };
}

