export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const ease=v=>{const k=clamp(v);return k*k*(3-2*k)};
export const segment=(v,a,b)=>ease((v-a)/(b-a));
const noise=i=>{const n=Math.sin(i*43.17+13.25)*9182.17;return n-Math.floor(n)};
export function placard(c,x,y,name,color){
 c.font='bold 12px "Microsoft YaHei",sans-serif';const w=c.measureText(name).width+13;
 c.fillStyle=color;c.fillRect(x-w/2,y-14,w,18);c.fillStyle='#fff2ce';c.textAlign='center';c.fillText(name,x,y);
}
export function flag(c,x,y,size,ally,t,sign=ally?'張':'寇'){
 c.save();c.translate(x,y);c.scale(size,size);const wave=Math.sin(t*2.4)*2;
 c.strokeStyle='#5d4329';c.lineWidth=2;c.beginPath();c.moveTo(0,0);c.lineTo(0,-76);c.stroke();
 c.fillStyle=ally?'#28584b':'#993e2e';c.beginPath();c.moveTo(0,-72);c.lineTo(23,-69+wave);c.lineTo(21,-38+wave);c.lineTo(12,-44);c.lineTo(0,-41);c.closePath();c.fill();
 c.fillStyle='#f0d4a4';c.font='bold 14px serif';c.textAlign='center';c.fillText(sign,11,-53);c.restore();
}
export function particleBurst(c,x,y,amount,radius,type,seed){
 if(amount<=0||amount>=1)return;
 const n=type==='dust'?16:18;
 for(let i=0;i<n;i++){
  const angle=(type==='dust'?Math.PI*2:Math.PI)*noise(i+seed);
  const l=radius*(.28+noise(i+seed+33)*.72)*amount;
  const px=x+Math.cos(angle)*l,py=y-Math.sin(angle)*l*(type==='dust'?.36:.78);
  c.globalAlpha=(1-amount)*(type==='dust'?.32:.92);
  if(type==='dust'){c.fillStyle='#c2a77e';c.beginPath();c.ellipse(px,py,3+amount*9,2+amount*5,0,0,7);c.fill()}
  else{c.strokeStyle=i%3?'#ffdda0':'#fff6cd';c.lineWidth=1.6;c.beginPath();c.moveTo(px,py);c.lineTo(px+Math.cos(angle)*6,py-Math.sin(angle)*6);c.stroke()}
 }c.globalAlpha=1;
}
function fallback(c,type,h,enemy){
 c.fillStyle=enemy?'#914835':'#307564';c.beginPath();c.moveTo(0,-h*.80);c.lineTo(h*.24,-h*.22);c.lineTo(-h*.22,-h*.2);c.fill();c.fillStyle='#3a332a';c.beginPath();c.arc(0,-h*.85,h*.11,0,7);c.fill();c.fillRect(-h*.13,-h*.27,h*.09,h*.27);c.fillRect(h*.06,-h*.27,h*.09,h*.27);
}
export function sprite(c,img,x,y,h,flip,tilt,opacity,type,enemy){
 c.save();c.translate(x,y);c.globalAlpha=opacity;
 c.fillStyle='#2d221c48';c.beginPath();c.ellipse(0,0,h*(type==='horse'?.48:.26),h*.075,-.08,0,Math.PI*2);c.fill();
 c.rotate(tilt);if(flip)c.scale(-1,1);
 if(img){const width=h*img.width/img.height;c.drawImage(img,-width/2,-h,width,h)}else fallback(c,type,h,enemy);
 if(type==='engineer'){c.fillStyle='#8d5633';c.strokeStyle='#d7af70';c.beginPath();c.ellipse(-h*.04,-h*.43,h*.13,h*.21,-.15,0,7);c.fill();c.stroke()}
 c.restore();
}
