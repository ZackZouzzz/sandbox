export const minute=60000;
export const zones={
  west:{name:'蜀郡外围',home:[104.1,30.7],anchors:[[103.5,31.9],[104.1,31.4],[105.0,31.6],[106.0,32.1],[106.8,32.8],[107.1,33.0]]},
  central:{name:'荆襄渡口',home:[112.2,30.4],anchors:[[110.8,30.9],[111.5,31.3],[112.1,31.7],[112.3,32.1],[112.6,32.6],[112.5,33.0]]},
  east:{name:'淮南要道',home:[117.3,31.8],anchors:[[115.8,30.1],[116.6,30.6],[117.3,31.0],[117.8,31.4],[118.3,31.7],[118.8,32.1]]}
};
export const kinds={
  raider:{name:'掠粮流寇',tier:'common',formation:'crane',terrain:'food',hp:6,cooldown:15*minute},
  brigand:{name:'劫道山贼',tier:'common',formation:'wedge',terrain:'wood',hp:8,cooldown:18*minute},
  rebel:{name:'黄巾余部',tier:'elite',formation:'square',terrain:'stone',hp:16,cooldown:30*minute},
  vanguard:{name:'关隘叛军',tier:'elite',formation:'wedge',terrain:'wood',hp:20,cooldown:35*minute},
  chief:{name:'黑山首领',tier:'boss',formation:'square',terrain:'stone',hp:72,cooldown:90*minute}
};
// Points lie on the five configured road segments in each zone.
export function pointPool(zone){
  const anchors=zones[zone].anchors,points=[];
  for(let i=1;i<anchors.length;i++)for(let j=0;j<16;j++){
    const t=j/16,a=anchors[i-1],b=anchors[i];
    points.push({geo:a.map((n,k)=>Number((n+(b[k]-n)*t).toFixed(3))),weight:j%4===0?3:1});
  }
  return points;
}
export function distance(a,b){return Math.hypot((b[0]-a[0])*.84,b[1]-a[1]);}
function locate(w,n,random){
  const other=w.nodes.filter(v=>v!==n&&v.zone===n.zone&&v.geo);
  const candidates=pointPool(n.zone).filter(p=>other.every(v=>distance(v.geo,p.geo)>.32));
  let ticket=random()*candidates.reduce((s,p)=>s+p.weight,0);
  return (candidates.find(p=>(ticket-=p.weight)<0)||candidates[0]).geo;
}
export function spawn(w,n,at,random){
  n.geo=locate(w,n,random);n.generation++;n.status='idle';n.born=at;n.due=0;
  n.paidDamage=0;delete n.rally;n.hp=w.version===2?{raider:800,brigand:2000,rebel:5500,vanguard:12000,chief:40000}[n.kind]:kinds[n.kind].hp;n.max=n.hp;n.owner=null;n.contributions={};n.deadline=0;
}
export function newWorld(now,random,version=1){
  const w={version,nodes:[],marches:{},mail:{},daily:{},serial:0,events:[]};
  const slots={west:['raider','brigand','rebel'],central:['raider','rebel','vanguard'],east:['brigand','vanguard','chief']};
  for(const [zone,list] of Object.entries(slots))for(const kind of list){
    const n={id:zone+'-'+kind,zone,kind,generation:0,large:w.version===2};w.nodes.push(n);spawn(w,n,now,random);
    if(kind==='chief'){n.status='cooldown';n.due=now+5*minute;}
  }
  return w;
}
export function retire(w,n,at){
  const k=kinds[n.kind],depleted=w.nodes.every(v=>v===n||v.zone!==n.zone||v.status==='cooldown');
  const reinforced=depleted&&at-n.born<3*minute&&k.tier!=='boss';
  n.status='cooldown';n.due=at+Math.round(k.cooldown*(reinforced?.5:1));n.owner=null;n.deadline=0;
  n.contributions={};
  if(reinforced)event(w,at,n,'援军正在集结，本区补充时间减半');
}
export function event(w,at,n,text){
  w.events.push({at,zone:n.zone,node:n.id,text});if(w.events.length>60)w.events.shift();
}
export const visible=(h,n,now)=>n.zone==='west'||(h?.scouts?.[n.zone]?.until||0)>now&&(h.scouts[n.zone].ready<=now);

