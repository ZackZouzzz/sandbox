import {makeRecoveryCard,readRecoveryCard} from '../save/recovery-card';
import {returnBrief} from '../core/systems/return-brief';
import {request,chooseCloud} from '../save/cloud';

export function installRoleControls(g,transact){
  const get=id=>document.getElementById(id);
  const dialog=document.createElement('dialog');
  dialog.className='save-dialog';dialog.id='role-dialog';dialog.setAttribute('aria-labelledby','role-title');
  dialog.innerHTML='<h2 id="role-title"></h2><p id="role-note"></p><label id="role-field">角色找回码<input id="role-key" autocomplete="off" spellcheck="false" autocapitalize="none"></label><button class="btn secondary" id="role-copy">复制找回码</button><button class="btn secondary" id="role-card"></button><input type="file" accept=".json,application/json" id="role-card-file" aria-label="选择角色找回卡" hidden><p role="status" id="role-message"></p><button class="btn secondary" id="role-save-first" hidden>先绑定当前角色</button><button class="btn" id="role-submit"></button><button class="btn secondary" id="role-back">返回</button>';
  document.body.append(dialog);
  const key=get('role-key'),submit=get('role-submit'),message=get('role-message');
  let op='',busy=false,cardRole,selection=0;
  function refresh(){
    const cloud=g.cloudIdentity;
    get('cloud-role-label').textContent=cloud?'云端角色 '+cloud.id+' · '+(cloud.bound?'已绑定':'未绑定'):'';
    const summary=get('cloud-role-progress');
    summary.hidden=!cloud;
    summary.textContent=cloud?'武将 '+g.state.owned.length+' 名 · 领地 '+Object.keys(g.state.territory).length+' 处 · 战报 '+g.state.reports.length+' 份':'';
    get('bind-role').hidden=!cloud;get('bind-role').textContent=cloud?.bound?'更换找回码':'绑定当前角色';
    get('logout-role').hidden=!cloud?.bound;
    const resume=cloud&&returnBrief(g.state,globalThis.SanguoBattle,g.clockNow());
    get('resume-summary').hidden=!resume;
    if(resume){get('resume-detail').textContent=resume.detail;get('resume-cloud-play').textContent=resume.action;}
  }
  function open(action){
    const login=action==='roleLogin',logout=action==='roleLogout',rotate=action==='roleRotate';
    op=action;cardRole=undefined;selection++;
    get('role-card').hidden=logout;get('role-card').textContent=login?'从找回卡读取':'保存找回卡到文件';
    get('role-card-file').value='';submit.disabled=false;message.textContent='';
    get('role-title').textContent=login?'找回云端角色':logout?'退出此设备':rotate?'更换角色找回码':'绑定当前云端角色';
    get('role-note').textContent=login?(g.cloudIdentity?'登录成功后将切换当前云端角色。要保留当前角色，请先保存它的找回码。':'输入此前保存的找回码，即可在此设备继续云端进度。'):
      logout?'请确认已保存找回码。下次可以凭码重新登录。':
      '请把下方找回码保存到手机以外的安全位置。持码者可以登录此角色。'+(rotate?'完成后旧码和其他设备的登录都会失效。':'');
    get('role-save-first').hidden=!(login&&g.cloudIdentity&&!g.cloudIdentity.bound);
    get('role-field').hidden=logout;get('role-copy').hidden=login||logout;
    key.type=login?'password':'text';key.readOnly=!login;
    key.value=login||logout?'':Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('').match(/.{4}/g).join('-');
    submit.textContent=login?'登录此角色':logout?'确认退出此设备':'我已保存，完成绑定';
    if(!dialog.open)dialog.showModal();if(login)key.focus();
  }
  get('bind-role').onclick=()=>open(g.cloudIdentity?.bound?'roleRotate':'roleBind');
  get('recover-role').onclick=()=>open('roleLogin');get('logout-role').onclick=()=>open('roleLogout');
  get('role-copy').onclick=async()=>{try{await navigator.clipboard.writeText(key.value);message.textContent='已复制，请妥善保存';}catch{key.select();message.textContent='请复制选中的找回码';}};
  key.addEventListener('input',()=>{cardRole=undefined;message.textContent='';});
  get('role-card').onclick=()=>{
    if(busy)return;
    if(op==='roleLogin'){get('role-card-file').click();return;}
    const id=g.cloudIdentity.id,card=makeRecoveryCard(id,key.value);
    const url=URL.createObjectURL(new Blob([card],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='三国起势-角色-'+id+'.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    message.textContent='请确认文件已保存，再点下方完成绑定。';
  };
  get('role-card-file').onchange=async event=>{
    const file=event.target.files[0];if(!file)return;
    const revision=++selection;
    try{
      if(file.size>4096)throw Error('文件超过找回卡大小，请重新选择');
      const card=readRecoveryCard(await file.text());
      if(!dialog.open||op!=='roleLogin'||selection!==revision)return;
      key.value=card.key;cardRole=card.role;message.textContent='将登录角色 '+card.role+'，请确认。';
    }catch(error){if(selection===revision){key.value='';cardRole=undefined;message.textContent=error.message;}}
    finally{if(selection===revision)get('role-card-file').value='';}
  };
  get('role-save-first').onclick=()=>{if(!busy)open('roleBind');};
  get('role-back').onclick=()=>{if(!busy)dialog.close();};
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dialog.addEventListener('close',()=>{selection++;key.value='';cardRole=undefined;get('role-card-file').value='';refresh();});
  submit.onclick=async()=>{
    if(busy)return;
    if(op==='roleLogin'&&!/^[a-f0-9]{32}$/i.test(key.value.replace(/[-\s]/g,''))){
      message.textContent='请填写完整的 32 位找回码';key.focus();return;
    }
    busy=true;submit.disabled=true;
    try{
      if(op==='roleLogin'){
        await transact(()=>request({op,key:key.value.trim(),expectedRole:cardRole}));sessionStorage.setItem('sanguo-role-welcome','1');chooseCloud(true);
      }else if(op==='roleLogout'){
        await transact(()=>request({op,role:g.cloudIdentity.id}));chooseCloud(false);
      }else{
        const result=await transact(()=>g.setRoleKey(op,key.value));
        if(result==='找回码已绑定'){dialog.close();refresh();}else message.textContent=result||'请重新同步后再试';
      }
    }catch(e){message.textContent=e.message||'连接失败，请重试';}
    finally{busy=false;submit.disabled=false;}
  };
  if(g.cloudIdentity&&sessionStorage.getItem('sanguo-role-welcome')){
    sessionStorage.removeItem('sanguo-role-welcome');
    queueMicrotask(()=>get('save-status').click());
  }
  if(sessionStorage.getItem('sanguo-open-role-login')){
    sessionStorage.removeItem('sanguo-open-role-login');open('roleLogin');
  }
  return refresh;
}
