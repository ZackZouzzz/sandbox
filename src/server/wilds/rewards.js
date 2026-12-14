import {casualties,scaled} from '../../core/systems/mobilization';
import {kinds,minute} from './spawn';
export function send(w,who,mail){(w.mail[who]||(w.mail[who]=[])).push(mail);}
export function rarityRate(w,who,at){
  const day=Math.floor((at+480*minute)/(1440*minute));
  const last=w.daily[who],record=last&&last.day===day?last:{day,wins:0};
  w.daily[who]=record;return record.wins++<3?1:.25;
}
export function commonReward(town,size,large=false){
  if(large){const reward=scaled(commonReward(town,size/150));reward.recruits*=50;return reward;}
  const over=town>=5||size>18;
  return {food:over?6:32,wood:over?3:18,recruits:over?0:2,xp:over?2:10};
}
export function victory(w,m,n,at,tier){
  if(tier==='common')return commonReward(m.town,m.initialCount,n.large);
  const rate=rarityRate(w,m.who,at);
  const factor=n.large?10:1;
  return {wood:Math.floor(70*factor*rate),stone:Math.floor(55*factor*rate),iron:Math.max(1,Math.floor(4*rate)),xp:Math.floor(24*rate)};
}
export function elitePayout(w,n,at){
  const entries=Object.entries(n.contributions),total=entries.reduce((s,[,e])=>s+e.damage,n.paidDamage||0);
  for(const [who,e] of entries){
    const full=victory(w,{...e,who},n,at,'elite');
    const reward=Object.fromEntries(Object.entries(full).map(([k,v])=>[k,Math.max(1,Math.floor(v*e.damage/total))]));
    send(w,who,{text:kinds[n.kind].name+'平定 · 贡献 '+e.damage+' / '+total,team:e.team,reward});
  }
}
export function bossPayout(w,n,last,at){
  const entries=Object.entries(n.contributions),sum=entries.reduce((s,[,v])=>s+v.damage,n.paidDamage||0);
  for(const [who,v] of entries){
    const share=v.damage/sum,rate=rarityRate(w,who,at),tail=who===last;
    send(w,who,{text:'黑山首领 · 贡献 '+v.damage+' / '+sum+(tail?' · 尾刀':''),team:v.team,
      reward:{food:n.large?120:12,wood:Math.floor((n.large?1800:180)*share*rate),stone:Math.floor((n.large?1200:120)*share*rate),
        tokens:Math.max(1,Math.floor(6*share*rate))+(tail?1:0),xp:Math.floor((10+60*share+(tail?10:0))*rate)}});
  }
}
export function huntState(s){return s.hunt||(s.hunt={active:null,iron:0,tokens:0,history:[],scouts:{}});}
export function deliver(w,who,game){
  const mail=w.mail[who];if(!mail?.length)return false;
  const s=game.state,h=huntState(s);
  for(const letter of mail){
    const r={...letter.reward};if(!letter.team?.length)delete r.xp;
    if(letter.done&&h.reservations)delete h.reservations[letter.done];
    if(letter.done&&h.active===letter.done)h.active=Object.keys(h.reservations||{})[0]||null;
    if(letter.losses)for(const [k,v] of Object.entries(letter.losses)){s.units[k]-=v;s.wallet.troops-=v;}
    for(const key of ['food','wood','stone'])s.wallet[key]+=r[key]||0;
    if(s.armyVersion===2&&letter.reports?.length)s.lastArmy={...letter.reports[0].army};
    if(s.armyVersion===2)for(const report of letter.reports||[]){
      casualties(s,report,report.duel?'pk':report.encounter==='elite'?'elite':'ordinary',report.end);
    }
    const recruits=Math.min(r.recruits||0,s.armyVersion===2?game.freeBeds():Math.max(0,game.troopCap()-s.wallet.troops));
    s.units.spear+=recruits;s.wallet.troops+=recruits;
    h.iron+=r.iron||0;h.tokens+=r.tokens||0;
    if(r.xp)for(const hero of letter.team||[]){
      const p=game.heroRecord(hero.index);p.xp+=r.xp;s.heroProgress[hero.index]=p;
    }
    if(letter.reports?.length){
      const duels=letter.reports.filter(report=>report.duel).length;
      letter.reports.forEach((report,i)=>{
        const amount=(report.duel?12:0)+(i===letter.reports.length-1?Math.max(0,(r.xp||0)-12*duels):0);
        if(amount&&letter.team?.length)report.awards=letter.team.map(h=>({index:h.index,name:h.name,xp:amount}));
      });
      s.reports=[...letter.reports.slice().reverse(),...s.reports].slice(0,12);
    }
    h.history.unshift({text:letter.text,reward:{...r,recruits},losses:letter.losses});h.history=h.history.slice(0,18);
  }
  delete w.mail[who];return true;
}

