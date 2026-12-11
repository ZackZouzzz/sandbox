import {encounterFor} from '../core/systems/rematch';
// Each key is [event phase, x, foot height, pose]. Both renderers sample these same tracks.
export function redCharge(report,e){
  if(encounterFor(report)?.id!=='chiying'||e.kind!=='hit'||e.side!=='enemy'||e.water?.label!=='回马再袭')return null;
  const opening=report.rounds[e.round-2];
  if(!opening?.playerUnits||!opening.enemyUnits?.horse)return null;
  const held=e.water.met,cast=[];
  const units=opening.playerUnits,types=[];
  for(const k of ['spear','engineer','bow','horse']){
    const slots=Math.min(units[k]||0,k==='spear'&&held?3:1,3-types.length);
    for(let i=0;i<slots;i++)types.push(k);
  }
  const tracks=(role,type,row,height,keys)=>cast.push({role,type,row,height,keys});
  for(const [i,type] of types.entries()){
    const x=.29+i*.027,y=.60+i*.105,bracing=type==='spear';
    const pose=bracing?2:0;
    tracks('line',type,i,.24+i*.016,[[0,x-.055,y,0],[.18,x,y,bracing?1:0],[.38,x,y,pose],[.50,x,y,pose],
      [.70,held?x:x-.13,held?y:y+(i-1)*.055,held?pose:3],[1,held?x:x-.15,y,held?pose:0]]);
  }
  for(let i=0;i<Math.min(3,opening.enemyUnits.horse);i++){
    const y=.59+i*.104,offset=i*.023;
    tracks('rider','horse',i,.30+i*.018,[[0,.87+offset,y-.035,0],[.17,.81+offset,y-.017,0],[.50,.51+offset,y,0],
      [.62,(held?.53:.38)+offset,y+(held?.012:0),0],[.80,(held?.61:.27)+offset,y+(held?.026:.008),0],
      [1,(held?.72:.21)+offset,y+.02,0]]);
  }
  const fallen=types.find(k=>(units[k]||0)>(e.playerUnits?.[k]??units[k]));
  return {cast,held,fallen:e.critical?fallen||'':'',loss:e.loss,crew:e.water.crew};
}
export function chargePose(keys,p){
  let i=0;
  while(i+1<keys.length&&p>=keys[i+1][0])i++;
  const a=keys[i],b=keys[i+1]||a;
  const raw=(p-a[0])/(b[0]-a[0]||1),t=raw*raw*(3-2*raw);
  return {x:a[1]+(b[1]-a[1])*t,y:a[2]+(b[2]-a[2])*t,pose:a[3]};
}
