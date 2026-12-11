import {roadBrief,roadResult,roadSites,districts} from '../core/systems/grain-road';

export function renderRoad(host,state,now,tab,preferred){
  const open=Object.keys(districts).filter(k=>state.campaign[districts[k].gate]);
  const region=open.includes(preferred)?preferred:open[0];
  const brief=region&&roadBrief(state,now,region);
  host.hidden=!brief||!['build','battle'].includes(tab);
  if(host.hidden)return;
  const choices=brief.open?'<div class="road-choices">'+Object.entries(roadSites).filter(([,s])=>s.region===region).map(([id,t])=>
    '<div><strong>'+t.name+'</strong><small>'+t.enemy+' '+t.troops+' 人 · 基础去程 '+t.march/1000+' 秒</small><p>'+t.tip+'</p><button class="guide-action" data-road="'+id+'">编队'+t.name+'</button></div>').join('')+'</div>':'';
  const r=brief.report;
  const report=r?'<p>'+roadSites[r.targetId].name+' · '+roadResult(r)+' <button class="guide-action" data-road-report="'+r.start+'">看战报</button></p>':'';
  const grain=brief.pending?'<button class="guide-action" data-road-farm>护粮 '+brief.pending+' 待领 · 去农田</button>':'';
  const tabs=open.length<2?'':'<div class="front-routes">'+open.map(k=>'<button class="guide-action" data-road-district="'+k+'" aria-pressed="'+(k===region)+'">'+districts[k].name.split(' · ')[1]+'</button>').join('')+'</div>';
  const html=tabs+'<strong>'+districts[region].name+'</strong><p>'+brief.message+'</p>'+choices+report+grain;
  if(host.dataset.rendered!==html){host.innerHTML=html;host.dataset.rendered=html;}
}

