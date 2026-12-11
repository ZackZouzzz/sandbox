import {clamp,segment} from './drawing';

export function brushNumber(c,x,y,label,phase,reduce,kind='loss'){
  const lift=reduce?0:segment(phase,0,1);
  const pop=reduce?1:1+.30*Math.sin(Math.PI*clamp(phase/.52));
  const color={loss:'#ff7961',critical:'#ffd171',guard:'#8de6ce'}[kind];
  const size=kind==='critical'?30:23;
  c.save();
  c.translate(x,y-lift*22);c.scale(pop,pop);
  c.globalAlpha=1-(reduce?0:segment(phase,.65,1)*.85);
  c.font='bold '+size+'px KaiTi, STKaiti, "Noto Serif CJK SC", serif';
  c.lineJoin='round';c.lineWidth=4;c.textAlign='center';
  c.strokeStyle=kind==='critical'?'#903422':'#201b16';
  c.fillStyle=color;c.strokeText(label,0,0);c.fillText(label,0,0);
  c.restore();
}

export function engineerDebris(c,x,y,size,phase,sign){
  if(phase<=0||phase>=1)return;
  c.save();c.globalAlpha=1-phase;
  for(let i=0;i<7;i++){
    const spread=(i-3)/3;
    c.save();
    c.translate(x+(spread+sign*.36)*size*phase,y-size*(.26+Math.abs(spread)*.32)*Math.sin(Math.PI*phase));
    c.rotate((i-3)*phase);
    c.fillStyle=i%2?'#b49a78':'#77533a';
    c.fillRect(-size*.055,-size*.05,size*.11,size*(i%2?.1:.23));
    c.restore();
  }
  c.restore();
}

export function campSilhouette(c,w,h){
  c.save();c.translate(w*.79,h*.42);c.scale(w*.001,h*.002);
  c.fillStyle='#49362760';
  for(let x=-81;x<=74;x+=12){
    c.beginPath();c.moveTo(x,0);c.lineTo(x,-11);c.lineTo(x+4,-16);c.lineTo(x+8,-10);c.lineTo(x+8,0);c.fill();
  }
  c.beginPath();c.moveTo(-61,-9);c.lineTo(-37,-36);c.lineTo(-13,-9);c.moveTo(8,-9);c.lineTo(37,-41);c.lineTo(66,-9);c.fill();
  c.restore();
}
