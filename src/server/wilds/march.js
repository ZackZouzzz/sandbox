import {distance,zones} from './spawn';
const origin=zones.west.home;
export const formations=['wedge','square','crane'];
export const unitIds=['spear','horse','bow','engineer'];
export const count=a=>unitIds.reduce((s,k)=>s+a[k],0);
const approaches={west:[],central:[[106.5,29.6],[109.5,31.0]],east:[[106.5,29.6],[110.8,30.8],[114.3,30.6]]};
export const lengthOf=path=>path.slice(1).reduce((s,p,i)=>s+distance(path[i],p),0);
export function divide(path,fraction){
  let remaining=lengthOf(path)*Math.max(0,Math.min(1,fraction));
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],length=distance(a,b);
    if(remaining<=length||i===path.length-1){
      const p=a.map((v,k)=>v+(b[k]-v)*Math.min(1,remaining/(length||1)));
      return {point:p,before:[...path.slice(0,i),p],after:[p,...path.slice(i)]};
    }
    remaining-=length;
  }
}
function road(node){
  const anchors=zones[node.zone].anchors;
  let closest=1,error=Infinity;
  for(let i=1;i<anchors.length;i++){
    const detour=distance(anchors[i-1],node.geo)+distance(node.geo,anchors[i])-distance(anchors[i-1],anchors[i]);
    if(detour<error){error=detour;closest=i;}
  }
  return [origin,...approaches[node.zone],...anchors.slice(0,closest),node.geo];
}
export function route(node,army){
  const path=road(node),length=lengthOf(path),size=count(army);
  const speed=.8+.7*army.horse/Math.max(1,size);
  return {from:origin,to:node.geo,path,distance:Math.round(length*100),cost:Math.ceil(node.large?size*(.02+length*.003):3+length*.9+size*.18),
    travel:Math.ceil((5+length*1.5)/speed)*1000};
}
export function position(m,now){
  const t=Math.min(1,Math.max(0,(now-m.start)/Math.max(1,m.arrive-m.start)));
  return divide(m.path||[m.from,m.to],t).point;
}
export function plan(node,army,now,opponent){
  const r=route(node,army);
  if(!opponent||opponent.phase!=='march')return r;
  // Earliest reachable point along the visible hostile march; otherwise meet at the objective.
  for(let dt=2000;now+dt<opponent.arrive;dt+=500){
    const cut=divide(opponent.path,(now+dt-opponent.start)/(opponent.arrive-opponent.start));
    // Only intercept on the same outbound road. Re-routed parties meet at the camp.
    if(distance(opponent.from,origin)>.01)break;
    const length=lengthOf(cut.before),fraction=length/Math.max(.01,lengthOf(r.path));
    if(r.travel*fraction<=dt)return {...r,to:cut.point,path:cut.before,onward:cut.after,travel:dt,distance:Math.round(length*100)};
  }
  return r;
}
export function validParty(game,army,form,ids){
  return army&&Object.keys(army).length===4&&unitIds.every(k=>Number.isInteger(army[k])&&army[k]>=0&&army[k]<=game.state.units[k])
    &&count(army)>=(game.state.armyVersion===2?300:6)&&formations.includes(form)&&Array.isArray(ids)&&ids.length<=3
    &&new Set(ids).size===ids.length&&ids.every(i=>Number.isInteger(i)&&game.state.owned.includes(i));
}

