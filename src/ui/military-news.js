import './strategy.css';

export function initMilitaryNews(game,act,prepare){
  const button=document.getElementById('military-bubble');
  const map=document.getElementById('realm-map');
  const dialog=document.createElement('dialog');
  dialog.className='save-dialog military-dialog';
  dialog.setAttribute('aria-labelledby','news-title');
  dialog.innerHTML='<header><h2 id="news-title">突发军情</h2><button type="button" data-news-close>关闭</button></header>'+
    '<p id="news-description"></p><p id="news-time"></p><div id="news-actions"></div>';
  document.body.append(dialog);
  const get=id=>dialog.querySelector('#'+id);
  const clock=()=>game.clockNow();
  const eventFor=()=>game.militaryNews(map.dataset.mode==='world'?'field':'town',clock());
  const amounts=values=>Object.entries(values).map(([key,n])=>game.resources[key][0]+' '+n).join('、');
  let bubbleKey,dialogKey,shown;
  const stamp=event=>event?.id+':'+event?.slot;
  function refresh(){
    const event=eventFor(),key=stamp(event)+':'+event?.resolved;
    const changed=key!==bubbleKey;
    if(changed){
      bubbleKey=key;
      button.hidden=!event;
      button.querySelector('strong').textContent=event?.title||'';
      button.querySelector('small').textContent=event?.resolved?'已处理':'突发军情';
    }
    if(!dialog.open)return changed;
    if(!event||stamp(event)!==stamp(shown)){
      get('news-title').textContent='军情已轮换';
      get('news-description').textContent='返回地图查看下一则军情。';
      get('news-time').textContent='';
      if(get('news-actions').childElementCount)get('news-actions').replaceChildren();
      return changed;
    }
    const left=Math.max(0,Math.ceil((event.expires-clock())/1000));
    const time=event.resolved?'本轮已处理':'剩余 '+Math.floor(left/60)+' 分 '+left%60+' 秒';
    if(get('news-time').textContent!==time)get('news-time').textContent=time;
    const available=Object.values(event.choices||{}).map(choice=>game.canAfford(choice.cost));
    const actionsKey=key+available.join(',');
    if(dialogKey===actionsKey)return changed;
    dialogKey=actionsKey;
    get('news-title').textContent=event.title;
    get('news-description').textContent=event.text;
    get('news-actions').innerHTML=event.resolved?'':event.target?
      '<button type="button" class="btn" data-news-choice="muster">查看敌情并编队</button>':
      Object.entries(event.choices).map(([id,choice],i)=>
        '<button type="button" class="btn secondary" data-news-choice="'+id+'" '+(available[i]?'':'disabled')+'><strong>'+choice.label+
        '</strong><small>'+((amounts(choice.cost)?'消耗 '+amounts(choice.cost)+' · ':'')+'获得 '+amounts(choice.reward))+'</small></button>').join('');
    return changed;
  }
  function open(){
    shown=eventFor();
    if(!shown||dialog.open)return;
    dialogKey=null;
    dialog.showModal();
    refresh();
  }
  dialog.addEventListener('click',event=>{
    if(event.target.closest('[data-news-close]'))return dialog.close();
    const choice=event.target.closest('[data-news-choice]')?.dataset.newsChoice;
    const current=eventFor();
    if(!choice||!current||current.resolved||stamp(current)!==stamp(shown))return;
    if(current.target&&choice==='muster'){
      dialog.close();
      prepare(current.target);
    }else act(current.id,current.slot,choice);
  });
  return {refresh,open};
}
