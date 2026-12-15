import {initGame} from './game'
import {initBattle} from './battle'
export {shudaoSites,corridorSnapshot,departureBlock} from './systems/shudao';
export {newWorld,deliver,advance,worldCommand,worldView} from '../server/wilds/world';
initBattle();
export function openGame(state,freshArmy=false){
  return initGame({read:()=>state?JSON.stringify(state):null,write:()=>{}},false,freshArmy);
}
export function command(game,op,args,random,now=Date.now()){
  switch(op){
    case 'saveLoadout':return game.saveLoadout(...args);
    case 'issueField':return game.issueField(...args,now);
    case 'defendPost':return game.defendPost(args[0],now);
    case 'recallPost':return game.recallPost(args[0],now);
    case 'mobilize':case 'heal':case 'retrain':return game[op](...args);
    case 'enqueue':return game.enqueue(args[0],args[1],now);
    case 'refill':return game.refill(now);
    case 'wearRelic':return game.wearRelic(...args);
    case 'journeyOrder':case 'startJourney':return game[op](...args,now);
    case 'marchGrid':return game.marchGrid(...args,now);
    case 'issueGrid':return game.issueGrid(args[0],now);
    case 'resolveNews':return game.resolveNews(...args,now);
    case 'guideAct':return game.guideAct(args[0],now,random);
    case 'weeklyFight':case 'weeklyGrid':case 'weeklyOrder':return game[op](...args,now);
    case 'draw':return game.draw(args[0],args[1],random);
    case 'exchange':return game.exchange(...args);
    case 'savePreparation':case 'adjustPreparation':case 'saveExpeditionTeam':case 'choosePreparationTeam':return game[op](...args);
    case 'confirmPreparation':return game.confirmPreparation(args[0],now,random);
    case 'collectPreparation':return game.collectPreparation(args[0],args[1],now);
    case 'trainPreparation':return game.trainPreparation(args[0],args[1],now);
    case 'work':return game.work(args[0],now,args[1]);
    case 'deploy':case 'startConvoy':return game[op](args[0],args[1],args[2],now,random,args[3],args[4],args[5]);
    case 'collectSupply':return game.collectSupply(now);
    case 'crossingOrder':case 'chooseBridge':case 'upgrade':case 'develop':case 'station':case 'finishGuide':case 'showRecovery':
    case 'frontPreference':case 'claimExpedition':case 'chooseRegionPact':return game[op](...args);
    default:throw new Error('未知指令');
  }
}
