export const expeditionLabel=slot=>'队伍 '+(slot+1);

export function createExpeditionEditor(game){
  const occupied=i=>game.state.armyVersion===2&&game.field.unitsOut().some(m=>m.slot===i);
  let slot=0,draft=[];
  function select(index){
    slot=index;
    draft=game.expeditionTeams()[slot]||[null,null,null];
  }
  function assign(seat,value){
    const id=value===''?null:Number(value),old=id===null?-1:draft.indexOf(id);
    if(old>=0)[draft[seat],draft[old]]=[draft[old],draft[seat]];
    else draft[seat]=id;
  }
  const button=(label,action,attributes='')=>'<button type="button" class="btn secondary" data-expedition="'+action+'" '+attributes+'>'+label+'</button>';
  function render(){
    const teams=game.expeditionTeams(),owned=game.orderedOfficers();
    const ready=!occupied(slot)&&draft.filter(Number.isInteger).length===3;
    return '<h1>出征武将</h1><p class="hint">每队三将，出征页可单独保存阵型和兵数。在外将士归营后才可再次调动。</p>'+
      '<div class="expedition-tabs" aria-label="编队栏位">'+teams.map((ids,i)=>button(expeditionLabel(i)+(occupied(i)?' · 在外':ids?'':' · 空'),'edit',
        'id="expedition-edit-'+i+'" data-slot="'+i+'" aria-pressed="'+(slot===i)+'"')).join('')+'</div>'+
      '<h2 class="section-title">'+expeditionLabel(slot)+'</h2>'+(game.state.loadouts?.[slot]?'<p class="hint">'+globalThis.SanguoBattle.formations[game.state.loadouts[slot].formation].name+' · '+Object.entries(game.state.loadouts[slot].army).map(([k,n])=>globalThis.SanguoBattle.unitTypes[k].short+n).join('　')+'</p>':'')+'<div class="muster-seats">'+['主将','副将一','副将二'].map((name,i)=>
        '<label class="commander-field"><span>'+name+'</span><select id="expedition-seat-'+i+'" data-expedition-seat="'+i+'"><option value="">空席</option>'+
        owned.map(id=>'<option value="'+id+'" '+(game.field.busy([id])?'disabled ':'')+(draft[i]===id?'selected':'')+'>'+game.heroes[id].name+' · '+game.heroRecord(id).level+'级 · '+game.heroRecord(id).stars+'星</option>').join('')+
        '</select></label>').join('')+'</div>'+
      (owned.length<3?'<p class="hint">还差 '+(3-owned.length)+' 名武将。<button class="btn secondary" data-expedition="recruit">前往招募</button></p>':
        button('按等级选三将','recommend','id="expedition-recommend"'))+
      '<div class="muster-shortcuts">'+button('保存这支队伍','save','id="expedition-save"'+(ready?'':' disabled'))+
      button('清空此队','clear','id="expedition-clear"'+(teams[slot]&&!occupied(slot)?'':' disabled'))+'</div>'+button('返回','back','id="expedition-back"');
  }
  async function action(op,index){
    if(op==='edit')select(index);
    if(op==='recommend'){
      const used=game.expeditionTeams().flatMap((t,i)=>i!==slot&&t?t:[]);
      const available=game.orderedOfficers().filter(id=>!game.field.busy([id]));
      if(game.state.armyVersion===2)available.sort((a,b)=>Number(used.includes(a))-Number(used.includes(b)));
      draft=[...available,null,null,null].slice(0,3);
    }
    if(op==='save')return game.saveExpeditionTeam(slot,draft);
    if(op==='clear'){
      const message=await game.saveExpeditionTeam(slot,[]);
      select(slot);
      return message;
    }
    return '';
  }
  return {select,assign,render,action,get slot(){return slot;}};
}
