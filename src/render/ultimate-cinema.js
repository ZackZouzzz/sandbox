import './ultimate-cinema.css';

const posterPath=key=>'./assets/ultimates/'+key+'.webp';
const preloaded=new Set();
export function preloadUltimatePoster(key){
  if(!key||preloaded.has(key))return;
  preloaded.add(key);
  const image=new Image();
  image.onerror=()=>preloaded.delete(key);
  image.src=posterPath(key);
}

export function createUltimateCinema(onClose){
  const dialog=document.createElement('dialog');
  dialog.className='ultimate-cinema';
  dialog.setAttribute('aria-labelledby','ultimate-title');
  dialog.innerHTML='<div class="ultimate-header"><div><small></small><h2 id="ultimate-title"></h2></div><button type="button" autofocus></button></div>'+
    '<div class="ultimate-film"><span role="status">正在展开战法图…</span></div><p></p>';
  document.body.append(dialog);
  const get=q=>dialog.querySelector(q),stage=get('.ultimate-film'),placeholder=get('[role=status]'),button=get('button');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let current;
  function reset(){
    if(!current)return;
    const {poster,video,timer}=current;
    current=null;
    clearTimeout(timer);
    poster.hidden=true;poster.removeAttribute('src');poster.remove();
    video.pause();video.removeAttribute('src');video.load();video.remove();
  }
  function show(key,caster,name,detail,preview){
    if(dialog.open||!/^[a-z0-9-]+$/.test(key))return;
    reset();
    const poster=new Image(),video=document.createElement('video');
    poster.alt='';poster.hidden=true;
    video.playsInline=true;video.hidden=true;video.muted=true;
    placeholder.hidden=false;placeholder.textContent='正在展开战法图…';
    stage.append(poster,video);
    const session={poster,video,timer:0};
    const valid=()=>current===session&&dialog.open;
    current=session;
    function still(){
      if(!valid())return;
      clearTimeout(session.timer);
      video.pause();video.hidden=true;
      if(!preview)session.timer=setTimeout(()=>{if(valid())dialog.close();},1200);
    }
    let posterReady=false,videoReady=false;
    const revealVideo=()=>{
      if(valid()&&posterReady&&videoReady&&!reduce.matches){
        clearTimeout(session.timer);video.hidden=false;placeholder.hidden=true;
      }
    };
    poster.onload=()=>{if(valid()){posterReady=true;poster.hidden=false;placeholder.hidden=true;revealVideo();}};
    poster.onerror=()=>{if(valid()){posterReady=true;placeholder.textContent='战法图暂未载入';revealVideo();}};
    video.onplaying=()=>{videoReady=true;revealVideo();};
    video.onended=()=>{if(!valid())return;if(preview){videoReady=false;still();}else dialog.close();};
    video.onerror=still;
    session.still=still;
    get('small').textContent=preview?'战法图鉴 · 演武预览':'交战 · 专属战法';
    get('h2').textContent=caster+' · '+name;get('p').textContent=detail;
    button.textContent=preview?'返回':'跳过';
    dialog.showModal();
    poster.src=posterPath(key);
    if(reduce.matches){still();return;}
    const volume=globalThis.SanguoAudio.effectVolume();
    video.muted=volume===0;video.volume=volume;
    video.src='./assets/ultimates/'+key+'.mp4';
    session.timer=setTimeout(still,4000);
    video.play().catch(err=>{
      if(!valid()||err.name==='AbortError')return;
      if(err.name==='NotAllowedError'&&!video.muted){video.muted=true;video.play().catch(still);}else still();
    });
  }
  button.onclick=()=>dialog.close();
  reduce.addEventListener('change',()=>{if(reduce.matches)current?.still();});
  dialog.addEventListener('close',()=>{if(!dialog.open){reset();onClose();}});
  return {show,open:()=>dialog.open,close:()=>{if(dialog.open)dialog.close();}};
}
