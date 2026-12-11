import './demo.css';
import {initBattle} from '../core/battle';
import officers from '../data/officers.json';
import {createScene,loadArt,moment,duration,impactTime} from './scene';
initBattle();
const battle=globalThis.SanguoBattle,hero=officers.find(h=>h.name==='张梁');
const general={...hero,attack:0,skills:hero.skills.filter(s=>s.unlock===1)};
function fixedDice(){
  let seed=4;
  return ()=>{let a=seed+=0x6D2B79F5;a=Math.imul(a^a>>>15,a|1);a^=a+Math.imul(a^a>>>7,a|61);return ((a^a>>>14)>>>0)/4294967296};
}
function resolve(spears){
  return battle.create(8,'wedge','chengdu-fields',0,fixedDice(),0,{spear:spears,bow:8-spears,engineer:0,horse:0},[general]);
}
const scenarios={brace:resolve(4),bow:resolve(0)};
const $=id=>document.getElementById(id);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let kind='brace',report=scenarios.brace,art={},draw,playing=false,ready=false,rate=1,sound=false,time=0,last=0,raf=0,signature='';
const audio={};
function playAudio(key){
  if(!sound)return;
  const clip=audio[key]??=new Audio('./assets/audio/'+key+'.mp3');clip.volume=.38;clip.currentTime=0;clip.play().catch(()=>{});
}
function stopAudio(){for(const clip of Object.values(audio)){clip.pause();clip.currentTime=0}}
function reading(t){return '0:'+String(Math.floor(t)).padStart(2,'0')}
function notes(m){
  const r=m.round;
  if(m.ended)return ['战果','青川军'+battle.outcomes[report.outcome]+' · '+report.player+' 人归营'];
  if(m.elapsed<0)return ['益州 · 成都','张梁列阵，蜀郡突骑来袭'];
  if(m.phase<.31)return r.skill?['武将技','张梁 · '+r.skill]:['第 '+(m.idx+1)+' 回合',m.idx?'残阵再交锋':'敌骑发起冲锋'];
  if(m.phase<.53)return ['交锋',m.idx?'两军短兵相接':kind==='brace'?'前列挺矛，弓队齐射':'弓队放箭，敌骑逼近'];
  if(r.tactic)return ['掠粮突骑',r.tactic.blocked?'列矛拒骑 · 本击少损 '+r.tactic.prevented+' 人':'敌骑穿阵 · 本击多损 '+r.tactic.difference+' 人'];
  return ['交锋','我方损失 '+r.playersLost+' 人 · 敌军损失 '+r.enemiesLost+' 人'];
}
function entries(m){
 const list=[['阵前','我军 8 人，敌军 6 人。']];
 for(let i=0;i<report.rounds.length;i++){
  if(i>m.idx||m.elapsed<0)break;
  const r=report.rounds[i],n='第 '+(i+1)+' 回合';
  if(r.skill)list.push([n,'张梁发动「'+r.skill+'」，'+r.effects[0].detail+'。']);
  if(i===m.idx&&!m.landed)break;
  if(r.tactic)list.push([n,r.tactic.blocked?'长矛拒骑，抵消突击加成，本击少损 '+r.tactic.prevented+' 人。':'敌骑冲穿弓阵，本击多损 '+r.tactic.difference+' 人。']);
  const crit=r.hits.filter(h=>h.critical).map(h=>(h.side==='ally'?'我军':'敌军')+'暴击').join('、');
  list.push([n,(crit?crit+'。':'')+'我军 −'+r.playersLost+'，敌军 −'+r.enemiesLost+'。']);
 }
 if(m.ended)list.push(['归营',report.player+' 人生还，阵亡 '+(8-report.player)+' 人。']);
 return list;
}
function paint(){
 if(!draw)return;
 const m=moment(report,time),[category,title]=notes(m);
 draw(time,reduce.matches);
 const key=[kind,m.idx,m.landed,m.ended,title,playing,sound,rate].join('|');
 if(key!==signature){
  signature=key;$('ally-count').textContent=m.ally;$('foe-count').textContent=m.foe;
  $('ally-hp').style.width=(100*m.ally/8)+'%';$('foe-hp').style.width=(100*m.foe/6)+'%';
  $('round').textContent=m.ended?'战毕':m.elapsed<0?'列阵':'第 '+(m.idx+1)+' 回合';
  $('cue-class').textContent=category;$('cue').textContent=title;
  $('log').replaceChildren(...entries(m).map(([label,detail])=>{const p=document.createElement('p'),b=document.createElement('b');b.textContent=label;p.append(b,detail);return p;}));
  $('play').textContent=playing?'Ⅱ 暂停':time>=duration(report)?'↺ 重播':time===0?'▶ 开战':'▶ 继续';
  $('sound').textContent=sound?'音效 开':'音效 关';$('sound').setAttribute('aria-pressed',String(sound));$('speed').textContent=rate+'×';
 }
 $('clock').textContent=reading(time)+' / '+reading(duration(report));$('seek').value=time;
}
function tick(now){
 const prev=moment(report,time);time=Math.min(duration(report),time+(last?Math.min(.1,(now-last)/1000):0)*rate);last=now;
 const curr=moment(report,time);
 if((prev.elapsed<0&&curr.elapsed>=0||curr.idx!==prev.idx)&&curr.round.skill)playAudio('skill-unit');
 if(!prev.landed&&curr.landed)playAudio(curr.round.hits.some(h=>h.critical)?'critical':'strike');
 if(!prev.ended&&curr.ended)playAudio('victory');
 if(time>=duration(report))playing=false;
 paint();if(playing)raf=requestAnimationFrame(tick);
}
function setPlaying(next){
 cancelAnimationFrame(raf);playing=next&&ready;last=0;if(!playing)stopAudio();
 if(playing&&time>=duration(report))time=0;
 paint();if(playing)raf=requestAnimationFrame(tick);
}
function select(next,play){
 kind=next;report=scenarios[kind];time=0;signature='';stopAudio();
 draw=createScene($('field'),art,report);$('seek').max=duration(report);
 for(const el of document.querySelectorAll('[data-kind]'))el.setAttribute('aria-pressed',String(el.dataset.kind===next));
 $('brief').textContent=next==='brace'?'4 名长矛在前列，达到拒骑所需的三分之一。首回合看张梁如何带队破围。':'8 名弓兵集中齐射。敌骑能冲进阵中，张梁的「破围」也缺少可强化的长矛兵。';
 setPlaying(play);
}
function jump(t){setPlaying(false);time=Math.max(0,Math.min(duration(report),t));paint()}
for(const el of document.querySelectorAll('[data-kind]'))el.onclick=()=>select(el.dataset.kind,!reduce.matches);
for(const el of document.querySelectorAll('[data-jump]'))el.onclick=()=>jump({start:0,clash:impactTime+.03,end:duration(report)}[el.dataset.jump]);
$('play').onclick=()=>setPlaying(!playing);$('restart').onclick=()=>{time=0;setPlaying(!reduce.matches)};
$('speed').onclick=()=>{rate=rate===1?1.5:rate===1.5?2:1;paint()};
$('sound').onclick=()=>{sound=!sound;if(!sound)stopAudio();paint()};
$('seek').oninput=e=>jump(Number(e.target.value));
document.addEventListener('visibilitychange',()=>{if(document.hidden)setPlaying(false)});
reduce.addEventListener('change',()=>setPlaying(false));
new ResizeObserver(()=>paint()).observe($('field'));
select('brace',false);
loadArt().then(images=>{art=images;ready=true;select(kind,!reduce.matches&&!document.hidden)});

