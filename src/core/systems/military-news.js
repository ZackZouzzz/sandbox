import config from '../../data/military-news.json';
export const militaryTargets=config.targets;
export function currentNews(state,scope,now){
  const {minutes,rotation}=config[scope];
  const interval=minutes*60000;
  const slot=Math.floor(now/interval),id=rotation[slot%rotation.length];
  if(!id)return null;
  return {...config.events[id],id,scope,slot,expires:(slot+1)*interval,
    resolved:state.newsResolved?.[scope]===slot};
}
export function isCorridorDispatch(targetId){
  return Object.hasOwn(militaryTargets,targetId)&&militaryTargets[targetId].region==='west';
}
