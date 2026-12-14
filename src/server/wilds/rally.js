import {kinds,minute,retire,event} from './spawn';
import {plan,count} from './march';
import {send,rarityRate,victory,bossPayout,elitePayout} from './rewards';

const invitations=w=>Object.values(w.marches).filter(m=>m.phase==='invite');
export const findInvitation=(w,code)=>invitations(w).find(m=>m.code===code);
export function releaseInvitation(w,m,text){
  send(w,m.who,{done:m.id,text,reward:{food:m.cost},team:[]});
  delete w.marches[m.id];
}
export function canAssemble(w,n){
  return n.status==='idle'&&n.hp>=2&&!n.owner&&!n.rally&&
    !Object.values(w.marches).some(m=>m.node===n.id&&!['invite','return'].includes(m.phase));
}
export function reserve(w,m,now,random){
  let number=Math.floor(random()*900000);
  while(findInvitation(w,String(100000+number)))number=(number+1)%900000;
  Object.assign(m,{code:String(100000+number),phase:'invite',due:now+5*minute});
  return '约战码 '+m.code+' · 好友应约后同时出发';
}
export function launchPair(w,n,host,guest,now){
  for(const [m,peer] of [[host,guest],[guest,host]]){
    const r=plan(n,m.army,now);
    Object.assign(m,r,{peer:peer.id,leader:host.id,phase:'march',start:now,arrive:now+r.travel,landing:now+r.travel,due:now+r.travel});
  }
  n.rally=host.id;n.owner=host.id;n.status='locked';
  if(kinds[n.kind].tier==='boss'&&!n.deadline)n.deadline=now+12*minute;
  for(const other of invitations(w).filter(m=>m.node===n.id))releaseInvitation(w,other,'另一支联军已应约，退还行粮');
  event(w,now,n,'第 '+host.no+'、'+guest.no+' 路军相约合击');
}
export function rallyView(w,who,h,now){
  const candidate=w.marches[h?.active],own=candidate?.leader||candidate?.phase==='invite'?candidate:null,host=own?.leader?w.marches[own.leader]:own?.phase==='invite'?own:w.marches[h?.invitation];
  if(!host||(host.phase!=='invite'&&!own?.leader))return null;
  const parties=[host,w.marches[host.peer]].filter(Boolean).map(m=>({
    no:m.no,mine:m.who===who,commander:m.team[0]?.name||'守备队',size:m.initialCount,phase:m.phase,travel:m.fullTravel,landing:m.landing||0,due:m.due
  }));
  return {code:host.code,node:host.node,generation:host.generation,waiting:host.phase==='invite',expires:host.phase==='invite'?host.due:0,
    host:host.who===who,member:parties.some(p=>p.mine),parties};
}
// A pair attacks separate wings of the same remaining garrison. Both reports use real combat rolls.
export function fightPair(w,n,first,at,random,report,retreat,targetOf){
  const host=w.marches[first.leader],guest=w.marches[host.peer],parties=[host,guest],tier=kinds[n.kind].tier;
  const pool=Math.min(n.hp,tier==='boss'?(n.large?20000:32):n.hp),before=n.hp;
  const fronts=[Math.ceil(pool/2),Math.floor(pool/2)];
  const results=parties.map((m,i)=>{
    const r=report(m,targetOf(n,fronts[i]),at,random);m.reports.push(r);
    return {report:r,damage:fronts[i]-r.enemy};
  });
  const total=results.reduce((s,r)=>s+r.damage,0);
  n.hp-=total;n.paidDamage=(n.paidDamage||0)+total;
  const rows=parties.map((m,i)=>{
    const {damage,report:r}=results[i];let reward={};
    if(damage){
      const full=tier==='boss'?{wood:n.large?1800:180,stone:n.large?1200:120,tokens:6,xp:60}:victory(w,m,n,at,tier);
      const rate=tier==='boss'?rarityRate(w,m.who,at):1;
      // Joint loot is supplies and merit; it never depends on the other city's free barracks space.
      for(const [k,v] of Object.entries(full)){
        if(k==='recruits'||(k==='xp'&&!m.team.length))continue;
        const share=Math.floor(v*damage*rate/n.max);if(share)reward[k]=share;
      }
      if(tier==='boss'&&!n.hp&&i===(results[1].damage?1:0))reward.tokens=(reward.tokens||0)+1;
    }
    r.loot=Object.fromEntries(Object.entries(reward).filter(([k])=>['food','wood','stone'].includes(k)));
    return {no:m.no,commander:m.team[0]?.name||'守备队',count:m.initialCount,damage,loss:m.initialCount-count(m.army),reward};
  });
  for(const [i,m] of parties.entries()){
    results[i].report.joint={id:host.id,name:kinds[n.kind].name,before,after:n.hp,rows,self:m.no};
    retreat(w,m,at,'双军合报 · '+kinds[n.kind].name+' · 击退 '+total+' 人',rows[i].reward);
  }
  delete n.rally;n.owner=null;n.status='idle';
  if(!n.hp){
    if(tier==='boss')bossPayout(w,n,null,at);
    if(tier==='elite')elitePayout(w,n,at);
    retire(w,n,at);
  }
  event(w,at,n,'两路合击，守军 '+before+' → '+n.hp);
}
