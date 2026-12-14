import {crossingBrief} from '../core/systems/jiangdong-crossing';
import {availableArmy,preparationStatus} from '../core/systems/preparation';

export function prepareButton(formation,army,team,label='按此打法备战'){
  const request=[formation,army,(team||[]).map(h=>h.index).filter(Number.isInteger)];
  return '<button type="button" class="duel-button primary" data-prep-source="'+encodeURIComponent(JSON.stringify(request))+'">'+label+'</button>';
}
export function preparationLink(g,b){
  if(!g.state.preparation)return '';
  const s=preparationStatus(g,b);
  return '<button class="btn secondary" data-prep="open">返回横江备战 · '+(s.needed?'缺兵 '+s.needed+' 人':'兵力已齐')+'</button>';
}
export function preparationPane(g,b){
  const d=g.state.preparation,s=preparationStatus(g,b);
  if(!d)return '';
  const chapter=crossingBrief(g.state);
  const action=(op,label,extra='',disabled=false)=>'<button class="btn secondary" data-prep="'+op+'" data-plan="'+d.id+'" '+extra+(disabled?' disabled':'')+'>'+label+'</button>';
  return '<section class="section" aria-label="横江备战草案"><h2>横江火船营 · 备战</h2><p>'+s.name+' · '+b.formations[d.formation].name+' · 拟出征 '+s.count+' 人</p>'+
    '<div class="expedition-picks">'+g.expeditionTeams().map((ids,slot)=>ids?action('team','队伍 '+(slot+1)+' · '+ids.map(id=>g.heroes[id].name).join('、'),'data-slot="'+slot+'" aria-pressed="'+(g.assignedPreparationTeam()&&d.expeditionSlot===slot)+'"'):'').join('')+
    '<button type="button" class="btn secondary" data-expedition="open">出征武将 · 管理队伍</button></div><p>'+g.commandText(d.team)+' · 主城可驻 '+g.troopCap()+' 人</p>'+(d.team.length?'<p>'+g.commandGrowth(d.team)+'</p>':'')+
    (chapter.step==='final'?'<p>江东争渡 · '+chapter.route.effect+'</p>':'')+'<div class="build-list">'+b.unitIds.map(k=>{
      const missing=s.missing[k];
      return '<div class="stat"><strong>'+b.unitTypes[k].name+'　'+d.army[k]+' 人</strong><small>城内可用 '+g.field.available()[k]+' 人'+(missing?' · 缺 '+missing+' 人':' · 已备齐')+'</small>'+
        (missing?action('camp','去征'+b.unitTypes[k].name,'data-unit="'+k+'"'):'')+'</div>';
    }).join('')+'</div><p>'+(s.needed?'待补　'+s.shortage:'兵力已齐，确认后向横江火船营进军。')+'</p>'+
    (s.hint?'<p>'+s.hint+'</p>':'')+(s.blocked?'<p>'+s.blocked+'</p>':'')+
    (s.needed&&availableArmy(b,d,g.field.available())?action('stock','按现兵重配'):'')+
    action('confirm','确认出征横江','',!s.ready||!g.assignedPreparationTeam())+action('dismiss','稍后再备')+action('discard','撤下草案')+'</section>';
}
