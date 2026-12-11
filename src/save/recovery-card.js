const format='sanguo-role-card';
const validRole=value=>typeof value==='string'&&/^[a-f0-9]{16}$/.test(value);
const validKey=value=>typeof value==='string'&&/^[a-f0-9]{4}(?:-[a-f0-9]{4}){7}$/i.test(value);
export function makeRecoveryCard(role,key){
  if(!validRole(role)||!validKey(key))throw Error('当前角色或找回码无效');
  return JSON.stringify({format,version:1,role,key,说明:'持卡者可以登录此角色，请私人保存。完成绑定后生效。'},null,2);
}
export function readRecoveryCard(raw){
  let card;
  try{card=JSON.parse(raw.replace(/^\uFEFF/,''));}catch{}
  if(card?.format!==format||card.version!==1||!validRole(card.role)||!validKey(card.key))throw Error('文件不是可用的三国起势角色找回卡');
  return {role:card.role,key:card.key};
}
