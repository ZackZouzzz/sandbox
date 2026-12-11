const modeKey='sanguo-save-mode';
export const wantsCloud=()=>localStorage.getItem(modeKey)==='cloud';
export function chooseCloud(active){
  if(active)localStorage.setItem(modeKey,'cloud');else localStorage.removeItem(modeKey);
  location.reload();
}
export async function request(payload){
  let error;
  for(let attempt=0;attempt<2;attempt++){
    try{
      const response=await fetch('./api/trial',{method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json','X-Sanguo-Trial':'1'},body:JSON.stringify(payload),signal:AbortSignal.timeout(6000)});
      let data;
      try{data=await response.json();}catch{
        throw Object.assign(new Error('云端暂时无法确认，请稍后重试'),{status:response.status});
      }
      if(!response.ok&&!(response.status===409&&data.state)){
        if(response.status===401&&wantsCloud()){
          sessionStorage.setItem('sanguo-open-role-login','1');chooseCloud(false);
        }
        throw Object.assign(new Error(data.error||'云端连接失败'),{status:response.status});
      }
      return data;
    }catch(e){error=e;if(payload.op.startsWith('role')||e.status<500)throw e;}
  }
  throw error;
}
export async function attachCloud(game) {
  let revision=0,clockOffset=0;
  const apply=data=>{
    if(game.cloudIdentity&&data.identity&&game.cloudIdentity.id!==data.identity.id){location.reload();throw Error('云端角色已切换');}
    const previous=game.cloudIdentity?game.state.mission:null;
    game.cloudIdentity=data.identity;
    for(const key of Object.keys(game.state))if(!Object.hasOwn(data.state,key))delete game.state[key];
    Object.assign(game.state,data.state);
    if(previous&&game.state.mission?.start===previous.start)game.state.mission=previous;
    if(data.wildNews!==undefined){const link=document.getElementById('wild-news');if(link){link.textContent=data.wildNews;link.hidden=!data.wildNews;}}
    clockOffset=data.serverTime-Date.now();revision=data.revision;game.cloudRevision=revision;
    return data.message;
  };
  apply(await request({op:'start'}));
  game.wildView=async(army,opponent)=>{const data=await request({op:'wildView',args:[army,opponent]});apply(data);return data.world;};
  game.shudaoSnapshot=()=>request({op:'shudao'});
  game.setRoleKey=async(op,key)=>apply(await request({op,key,role:game.cloudIdentity.id,revision}));
  game.cloud=true;game.clockNow=()=>Date.now()+clockOffset;game.restore=()=>false;
  game.sync=async()=>apply(await request({op:'sync'}));
  for(const op of ['choosePreparationTeam','saveExpeditionTeam','resolveNews','weeklyFight','wildInvite','wildJoin','wildLocate','wildCancel','crossingOrder','savePreparation','adjustPreparation','confirmPreparation','collectPreparation','trainPreparation','wildDispatch','wildScout','wildTrade','draw','exchange','work','deploy','startConvoy','chooseBridge','collectSupply','upgrade','develop','station','frontPreference','guideAct','finishGuide','showRecovery','claimExpedition','chooseRegionPact']){
    game[op]=(...args)=>{
      if(op==='work')args=[args[0],args[2]||'spear'];
      if(op==='deploy'||op==='startConvoy')args=[args[0],args[1],args[2],args[5],args[6],...(args[7]?[args[7]]:[])];
      if(op==='collectSupply')args=[];
      const hex=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
      const id=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
      return request({op,args,id,revision,role:game.cloudIdentity?.id}).then(apply);
    };
  }
}
