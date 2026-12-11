import {clamp,particleBurst} from './drawing';

// The heraldic frame carries exactly the painting used in the officer hall.
export function officerStandard(c,img,x,y,height,enemy,name,casting){
  const w=height*.84,top=y-height,edge=enemy?'#b56547':'#527869';
  c.save();c.translate(x,top);
  c.fillStyle='#332c22';c.fillRect(-2,height*.7,4,height*.3);
  c.shadowColor='#201c19aa';c.shadowBlur=4;
  c.beginPath();c.moveTo(-w/2,3);c.quadraticCurveTo(0,-4,w/2,3);c.lineTo(w/2,height*.71);c.lineTo(0,height*.90);c.lineTo(-w/2,height*.71);c.closePath();
  c.fillStyle=edge;c.fill();c.shadowBlur=0;c.strokeStyle=casting?'#ffdb85':'#c3ab78';c.lineWidth=casting?3:1.5;c.stroke();c.clip();
  if(img)c.drawImage(img,-w*.49,3,w*.98,w*.98);
  else {c.fillStyle='#fbebc5';c.font='bold '+Math.round(height*.30)+'px serif';c.textAlign='center';c.fillText(name.slice(0,1),0,height*.52);}
  c.fillStyle=edge;c.fillRect(-w/2,height*.73,w,3);c.restore();
}
function line(c,x,y,toX,toY,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(toX,toY);c.stroke();
}
export function drawSignal(c,id,w,h,phase,reduced,skiff){
  if(!id)return;
  const p=reduced?1:phase,t=clamp((p-.13)/.63),size=Math.min(w*.16,h*.25);
  c.save();
  if(['beacon','volley','cable','impact'].includes(id)){
    const stopped=id==='volley',cut=id==='cable';
    const x=w*(.74-(id==='beacon'?0:stopped?.15:cut?.24:.36)*t);
    const y=h*(.65+(cut?.12*t:0));
    line(c,x-size*.36,y+size*.16,x+size*.45,y+size*.09,'#c6dcd483',1.5);
    c.save();c.translate(x,y);if(cut)c.rotate(t*.36);
    if(skiff)c.drawImage(skiff,-size*.78,-size*.4,size*1.55,size*.77);
    else {c.fillStyle='#683f29';c.strokeStyle='#e5c994';c.lineWidth=2;c.beginPath();
    c.moveTo(-size*.62,-size*.13);c.quadraticCurveTo(0,size*.10,size*.61,-size*.18);c.lineTo(size*.34,size*.13);c.lineTo(-size*.37,size*.16);c.closePath();c.fill();c.stroke();}
    for(let i=-1;i<=1;i++){const a=i*size*.17,flame=size*(stopped&&t>.7?.12:.45)*(1+Math.sin((reduced?0:p*9)+i)*.12);
      c.fillStyle='#ec7138';c.beginPath();c.moveTo(a-size*.10,-2);c.quadraticCurveTo(a-size*.12,-flame*.5,a+3,-flame);c.quadraticCurveTo(a+size*.17,-flame*.32,a+size*.08,-2);c.fill();
      line(c,a,0,a+1,-flame*.44,'#ffd681',3);}
    c.restore();
    if(stopped)for(let i=0;i<4;i++){const end=w*(.4+.17*t);line(c,end-13,y-size*.25-i*4,end,y-size*.19-i*4,'#f6e9b6',2);}
    if(cut){line(c,w*.37,h*.72,x-size*.8,y+7,'#ead3a6',2);line(c,x-size*.63,y+3,x-size*.5,y,'#ead3a6',2);}
    if(id==='impact'&&!reduced)particleBurst(c,x-size*.55,y,clamp((p-.56)/.44),size,'spark',19);
  }else if(id==='brace'){
    for(let i=0;i<5;i++){const x=w*(.35+i*.023);line(c,x,h*(.72+i*.008),x+size*.55,h*(.60+i*.008),'#f6ddb0',2.5);}
  }else if(id==='rally'||id==='charge'){
    for(let i=0;i<3;i++){const x=w*(.65-i*.03-(id==='charge'?.17:0)*t);line(c,x,h*.63+i*5,x+size*.35,h*.60+i*5,'#d9b983',2);}
  }
  c.restore();
}

