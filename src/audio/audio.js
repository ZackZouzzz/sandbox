import beats from '../data/battle-beats.json';
export function initAudio() {
  const media=globalThis.SanguoMedia;
  const ambience=document.getElementById('scene-music');
  const prefsKey='sanguo-audio-v1';
  const titles={city:'主城',world:'世界地图',battle:'战斗'};
  const cached=new Map();
  let scene='city';
  let simpleKey='';
  let soundContext=null;
  let queued=[];
  let preferences={music:false,effects:true,volume:.65};
  try {
    const known=JSON.parse(localStorage.getItem(prefsKey)||'{}');
    if (typeof known.music==='boolean') preferences.music=known.music;
    if (typeof known.effects==='boolean') preferences.effects=known.effects;
    if (Number.isFinite(known.volume)) preferences.volume=Math.min(1,Math.max(0,known.volume));
  } catch {}
  function store() {
    try {localStorage.setItem(prefsKey,JSON.stringify(preferences));} catch {}
  }
  function updateControls() {
    const track=media.music[scene];
    document.getElementById('music-current').textContent=titles[scene]+' · '+track.name;
    document.getElementById('audio-volume').value=preferences.volume;
    for (const control of document.querySelectorAll('[data-audio]')) {
      const field=control.dataset.audio;
      control.setAttribute('aria-pressed',String(preferences[field]));
      control.textContent=(field==='music'?'背景音乐':'战斗音效')+'：'+(preferences[field]?'开':'关');
    }
  }
  function cancelQueue() {
    queued.forEach(clearTimeout);
    queued=[];
  }
  function playMusic() {
    ambience.volume=preferences.volume*.68;
    if (!preferences.music) {ambience.pause();return;}
    const path=media.music[scene].path;
    if (ambience.getAttribute('src')!==path) ambience.setAttribute('src',path);
    if (ambience.paused) ambience.play().catch(()=>{});
  }
  function setScene(next) {
    if (next===scene) return;
    scene=next;
    cancelQueue();
    updateControls();
    playMusic();
  }
  function buffer(name) {
    if (!cached.has(name)) {
      const decoding=fetch(media.sounds[name])
        .then(response=>{if (!response.ok) throw Error('Sound unavailable');return response.arrayBuffer();})
        .then(raw=>soundContext.decodeAudioData(raw))
        .catch(()=>null);
      cached.set(name,decoding);
    }
    return cached.get(name);
  }
  function unlock() {
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
    if (!Context) return;
    if (!soundContext) {
      try {soundContext=new Context();} catch {return;}
      for (const name of Object.keys(media.sounds)) buffer(name);
    }
    if (soundContext.state==='suspended') soundContext.resume().catch(()=>{});
  }
  function effect(name,side) {
    if (!preferences.effects || !soundContext || !media.sounds[name]) return;
    const currentScene=scene,requested=performance.now();
    buffer(name).then(clip=>{
      if (!clip || performance.now()-requested>85 || document.hidden || currentScene!==scene || !preferences.effects || soundContext.state!=='running') return;
      const source=soundContext.createBufferSource();
      const volume=soundContext.createGain();
      volume.gain.value=preferences.volume*(name==='critical'?.74:.61);
      source.buffer=clip;
      if (side&&soundContext.createStereoPanner) {
        const balance=soundContext.createStereoPanner();
        const impact=name==='critical'||name==='strike';
        balance.pan.value=(side==='ally'?-1:1)*(impact?-.35:.35);
        source.connect(balance).connect(volume);
      } else source.connect(volume);
      volume.connect(soundContext.destination);
      source.start();
    });
  }
  function timeFrame(frame,cue) {
    if(frame.kind==='hit'&&frame.critical){effect('critical',frame.side);return;}
    if(frame.kind==='skill'&&beats.sounds[frame.ultimate]){effect('cast-'+beats.sounds[frame.ultimate],frame.side);return;}
    if(cue){
      const sound={rally:'unit',brace:'guard',charge:'strike',beacon:'unit',volley:'strike',cable:'guard',impact:'strike'}[cue.id];
      if(sound){effect(sound,frame.side);return;}
    }
    if (frame.kind==='skill') effect(frame.skillKind||'attack',frame.side);
    if (frame.kind==='hit') effect(frame.critical?'critical':'strike',frame.side);
  }
  function simpleRound(view,quiet=false) {
    if (!view) {simpleKey='';return;}
    const key=view.report.start+':'+view.round;
    if (key===simpleKey) return;
    simpleKey=key;
    if (quiet || !view.round || document.getElementById('battle-detail').open) return;
    const round=view.report.rounds[view.round-1];
    if (!round) return;
    cancelQueue();
    const hits=round.hits||[
      ...(round.enemiesLost?[{side:'ally'}]:[]),
      ...(round.playersLost?[{side:'enemy'}]:[])
    ];
    if (round.skill) effect(round.skillKind||'attack','ally');
    hits.forEach((hit,index)=>queued.push(setTimeout(()=>{
      if (!document.getElementById('battle-detail').open) effect(hit.critical?'critical':'strike',hit.side);
    },(round.skill?165:0)+index*165)));
  }
  document.addEventListener('click',event=>{
    const control=event.target.closest('[data-audio]');
    if (control) {
      const field=control.dataset.audio;
      preferences[field]=!preferences[field];
      if (!preferences.effects) cancelQueue();
      updateControls();
      store();
    }
    if (preferences.effects) unlock();
    if (preferences.music||control) playMusic();
  },true);
  document.getElementById('audio-volume').addEventListener('input',event=>{
    preferences.volume=Number(event.target.value);
    playMusic();
    store();
  });
  updateControls();
  playMusic();
  globalThis.SanguoAudio={setScene,simpleRound,timeFrame,effect,effectVolume:()=>preferences.effects?preferences.volume:0,updateControls};
}
