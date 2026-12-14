import {wantsCloud,chooseCloud,attachCloud} from './save/cloud'
import './ui/style.css'
import './ui/battle.css'
import './render/battle-detail.css'
import {withSaveLock} from './save/local-game'
import {synchronizeClock} from './save/clock'
import {initBattle} from "./core/battle.js"
import {initGame} from "./core/game.js"
import {initMedia} from "./render/media.js"
import {initAudio} from "./audio/audio.js"
import {initPractice} from './ui/practice'
import {initDetailedView} from "./render/battle-detail.js"
import {initBattleView} from "./ui/battle-ui.js"
import {initInterface} from "./ui/ui.js"
import './ui/mobile.css'
async function start(){
  await synchronizeClock()
  initBattle()
  const game=await withSaveLock(()=>initGame(undefined,true,true))
  if(wantsCloud()){
    try{await attachCloud(game)}
    catch {
      const pane=document.getElementById('pane')!
      pane.innerHTML='<h1>云端暂时无法连接</h1><button class="btn" id="retry-cloud">重新连接</button><button class="btn secondary" id="return-local">返回本地存档</button>'
      document.getElementById('retry-cloud')!.onclick=()=>location.reload()
      document.getElementById('return-local')!.onclick=()=>chooseCloud(false)
      return
    }
  }
  game.syncRules()
  initMedia()
  initAudio()
  initDetailedView()
  initPractice()
  initBattleView()
  initInterface()
  document.querySelectorAll<HTMLButtonElement>('#tabs button').forEach(tab=>{tab.disabled=false})
}
void start()
