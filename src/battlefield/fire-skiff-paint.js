import {sampleTrack} from './fire-skiff';
import {placard} from './drawing';
import {brushNumber} from './impact-art';
export function drawFireSkiff(c,art,scene,w,h,phase,reduce){
  const t=reduce?(phase<.5?.24:.7):phase;
  const scale=Math.min(w/360,h/210);
  c.save();c.translate((w-360*scale)/2,(h-210*scale)*.55);c.scale(scale,scale);
  for(const track of scene.tracks){
    if(t<track.from||t>track.to)continue;
    const [x,y,a,b,frame]=sampleTrack(track.keys,t);
    if(track.color){
      c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(a,b);
      c.lineWidth=track.width+1.6;c.strokeStyle='#493624';c.stroke();
      c.lineWidth=track.width;c.strokeStyle=track.color;c.stroke();continue;
    }
    const img=art[track.art==='fire-skiff'?'skiff':track.art];
    if(!img){
      if(track.art==='fire-skiff'){c.fillStyle='#795136';c.beginPath();c.ellipse(x,y-7*b,31*b,8*b,-.2,0,Math.PI*2);c.fill();}
      continue;
    }
    const cells=track.w?1:4,cell=img.width/cells;
    const height=track.h*b,width=(track.w||track.h*cell/img.height)*b;
    c.save();c.translate(x,y);c.rotate(a*Math.PI/180);
    c.drawImage(img,frame*cell,0,cell,img.height,-width/2,-height,width,height);c.restore();
  }
  c.restore();
  placard(c,w/2,Math.max(19,h*.16),phase<.5?'火船逼近渡口':scene.label,phase<.5?'#594128eb':'#374b40f2');
  if(phase>=.5)brushNumber(c,w*.33,h*.51,'−'+scene.loss,(phase-.5)*2,reduce);
}
