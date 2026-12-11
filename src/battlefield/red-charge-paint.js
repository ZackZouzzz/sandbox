import {chargePose} from './red-charge';
import {placard,particleBurst,sprite} from './drawing';
import {brushNumber} from './impact-art';
export function drawRedCharge(c,art,stage,w,h,phase,reduced){
  const field=Math.min(w,h*1.7),left=(w-field)/2,p=reduced?(phase<.5?.37:.67):phase;
  const {held}=stage;
  const actors=stage.cast.map(actor=>({...actor,...chargePose(actor.keys,p)})).sort((a,b)=>a.y-b.y);
  let fallen=false;
  for(const u of actors){
    const rider=u.role==='rider',prefix=(rider?'enemy-':'ally-')+u.type;
    const turn=rider&&held&&p>=.70,stopped=held&&p>=.5&&p<.67;
    const gallop=rider&&art[prefix+'-gallop'];
    const sheet=gallop||art[prefix+'-poses'],cols=gallop?8:4;
    const frame=rider?(reduced||stopped?3:Math.floor((p*3.6+u.row*.17)%1*cols)):u.pose;
    const x=left+u.x*field,y=u.y*h,size=u.height*h;
    if(rider&&!reduced&&!stopped)particleBurst(c,x+(turn?-1:1)*size*.32,y,(p*3+u.row*.21)%1,size*.45,'dust',13+u.row);
    c.save();c.translate(x,y);c.scale(rider&&!turn?-1:1,1);
    if(rider&&stopped&&!reduced)c.rotate(-.13*Math.sin(Math.PI*(p-.5)/.17));
    c.fillStyle='#38291c55';c.beginPath();c.ellipse(0,0,size*.31,size*.05,0,0,Math.PI*2);c.fill();
    if(sheet){
      const cell=sheet.width/cols,wide=size*cell/sheet.height;
      c.drawImage(sheet,frame*cell,0,cell,sheet.height,-wide/2,-size,wide,size);
    }else sprite(c,art[(rider?'foe-':'')+u.type],0,0,size,false,0,1,u.type,rider);
    c.restore();
    const fall=stage.fallen===u.type&&!rider&&!fallen&&phase>=.5&&art[prefix+'-fall'];
    if(fall){
      fallen=true;const tile=fall.width/4,width=size*tile/fall.height;
      const f=reduced?3:Math.min(3,Math.floor((phase-.5)/.105));
      c.drawImage(fall,f*tile,0,tile,fall.height,x-width*.8,y-size*.84,width,size);
    }
  }
  if(phase>=.5&&!reduced)particleBurst(c,left+.43*field,h*.60,Math.min(1,(phase-.5)/.18),h*.18,'spark',11);
  placard(c,w*.5,h*.20,phase<.5?'赤缨骑 · 回马冲锋':held?'架矛截停':'骑队破阵',phase<.5?'#583626ee':held?'#264a3ded':'#753729ed');
  if(phase>=.5)brushNumber(c,w*.34,h*.52,'−'+stage.loss,(phase-.5)*2,reduced);
}
