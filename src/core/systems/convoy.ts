export const convoySite='hanzhong-woods'
export const freight={deposit:40,min:8,max:16}
const routes={
  valley:{name:'沿谷栈道',enemy:'栈道游寇',march:18000,troops:8,formation:'crane',loot:{wood:20,stone:15}},
  ridge:{name:'翻越短岭',enemy:'短岭伏兵',march:8000,troops:12,formation:'wedge',loot:{wood:30,stone:20}}
}
export type BridgeState='quiet'|'pending'|'repair'|'detour'|'spent'
export function convoyRoute(id:string,bridge:BridgeState,ridgeCavalry=false){
  if(id!=='valley'&&id!=='ridge')return null
  const route=routes[id]
  const effect=id==='valley'&&(bridge==='repair'||bridge==='detour')?bridge:null
  return {...route,id,effect,kind:'护运委托',region:'west',level:2,
    march:effect==='repair'?12000:effect==='detour'?22000:route.march,
    ...(id==='ridge'?(ridgeCavalry?{enemy:'短岭拒马队',formation:'square',defenders:{spear:7,horse:1,engineer:2,bow:2},scouting:'上次短岭护卫中骑兵至少占一半，守军换方圆阵、设七矛拒马。'}:{scouting:'短岭伏兵沿用锋矢阵。若本趟骑兵至少占一半，结算后下趟改设拒马。'}):{}),
    troops:effect==='detour'?6:route.troops}
}
export function returnedGrain(outcome:string){
  return outcome==='win'?freight.deposit:outcome==='draw'?30:20
}
