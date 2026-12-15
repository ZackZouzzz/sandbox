const modeKey='sanguo-save-mode';
export const onPages=location.origin==='https://zackzouzzz.github.io'&&location.pathname.startsWith('/sandbox/');
const resumeKey='sanguo-pages-resume';
let endpoint;
async function trialURL(){
  if(!onPages)return './api/trial';
  if(!endpoint){
    const res=await fetch('./x5.json',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6000)});
    if(!res.ok)throw Error('无法读取 X5 地址');
    const {origin}=await res.json();
    if(typeof origin!=='string'||!/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/.test(origin))throw Error('X5 地址无效');
    endpoint=origin+'/api/trial';
  }
  return endpoint;
}
export const wantsCloud=()=>localStorage.getItem(modeKey)==='cloud';
export function chooseCloud(active){
  if(active)localStorage.setItem(modeKey,'cloud');else localStorage.removeItem(modeKey);
  location.reload();
}
export async function request(payload){
  let error;
  for(let attempt=0;attempt<2;attempt++){
    try{
      const resume=onPages&&payload.op==='start'&&localStorage.getItem(resumeKey)==='1';
      const response=await fetch(await trialURL(),{method:'POST',credentials:onPages?'include':'same-origin',cache:'no-store',redirect:'error',
        headers:{'Content-Type':'application/json','X-Sanguo-Trial':'1'},body:JSON.stringify(resume?{...payload,resume:true}:payload),signal:AbortSignal.timeout(6000)});
      let data;
      try{data=await response.json();}catch{
        throw Object.assign(new Error('云端暂时无法确认，请稍后重试'),{status:response.status});
      }
      if(!response.ok&&!(response.status===409&&data.state)){
        if(response.status===401&&wantsCloud()){
          if(onPages)localStorage.removeItem(resumeKey);
          sessionStorage.setItem('sanguo-open-role-login','1');chooseCloud(false);
        }
        throw Object.assign(new Error(data.error||'云端连接失败'),{status:response.status});
      }
      if(onPages){
        if(payload.op==='roleLogout')localStorage.removeItem(resumeKey);
        else if(data.identity)localStorage.setItem(resumeKey,'1');
      }
      return data;
    }catch(e){endpoint=undefined;error=e;if(payload.op.startsWith('role')||e.status<500)throw e;}
  }
  throw error;
}
export async function attachCloud(game) {
  let revision=0,clockOffset=0;
  const apply=data=>{
    if(game.cloudIdentity&&data.identity&&game.cloudIdentity.id!==data.identity.id){location.reload();throw Error('云端角色已切换');}
    if(game.cloudIdentity&&game.state.armyVersion!==data.state.armyVersion){location.reload();throw Error('军制已切换');}
    const previous=game.cloudIdentity?game.state.mission:null;
    game.cloudIdentity=data.identity;
    for(const key of Object.keys(game.state))if(!Object.hasOwn(data.state,key))delete game.state[key];
    Object.assign(game.state,data.state);
    if(!game.state.wings)game.state.wings=[];
    if(!game.state.posts)game.state.posts=[];
    if(!game.state.loadouts)game.state.loadouts={};
    if(game.state.armyVersion!==2&&previous&&!previous.grid&&game.state.mission?.start===previous.start)game.state.mission=previous;
    if(data.wildNews!==undefined){const link=document.getElementById('wild-news');if(link){link.textContent=data.wildNews;link.hidden=!data.wildNews;}}
    clockOffset=data.serverTime-Date.now();revision=data.revision;game.cloudRevision=revision;
    return data.message;
  };
  apply(await request({op:'start',armyVersion:2}));
  game.wildView=async(army,opponent)=>{const data=await request({op:'wildView',args:[army,opponent]});apply(data);return data.world;};
  game.shudaoSnapshot=()=>request({op:'shudao'});
  game.setRoleKey=async(op,key)=>apply(await request({op,key,role:game.cloudIdentity.id,revision}));
  game.cloud=true;game.clockNow=()=>Date.now()+clockOffset;game.restore=()=>false;
  game.sync=async()=>apply(await request({op:'sync'}));
  for(const op of ['saveLoadout','issueField','defendPost','recallPost','mobilize','heal','enqueue','retrain','refill','startJourney','journeyOrder','wearRelic','marchGrid','issueGrid','choosePreparationTeam','saveExpeditionTeam','resolveNews','weeklyGrid','weeklyOrder','weeklyFight','wildInvite','wildJoin','wildLocate','wildCancel','crossingOrder','savePreparation','adjustPreparation','confirmPreparation','collectPreparation','trainPreparation','wildDispatch','wildScout','wildTrade','draw','exchange','work','deploy','startConvoy','chooseBridge','collectSupply','upgrade','develop','station','frontPreference','guideAct','finishGuide','showRecovery','claimExpedition','chooseRegionPact']){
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
