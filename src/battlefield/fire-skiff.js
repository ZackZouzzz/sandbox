// Anchors use a 360 × 210 stage. Each sprite key stores phase, centre X, feet Y,
// angle in degrees, scale, and the pose held until the next key.
export function fireSkiffScene(report,event){
  if(event.kind!=='hit'||event.side!=='enemy'||event.water?.label!=='横江火攻')return null;
  const outcome=event.water.percent;
  if(![0,20,40].includes(outcome))return null;
  const volley=outcome===0,cut=outcome===20;
  const scene={tracks:[],loss:event.loss,label:volley?'弓兵截火':cut?'工兵断缆':'火船撞阵'};
  const add=(art,w,h,keys,from=0,to=1)=>scene.tracks.push({art,w,h,keys,from,to});
  const line=(color,width,keys,from=0,to=1)=>scene.tracks.push({color,width,keys,from,to});
  const k=(t,x,y,angle=0,scale=1,frame=0)=>[t,x,y,angle,scale,frame];
  const shipX=volley?202:cut?176:145,shipY=volley?120:cut?138:148;
  const exitX=volley?217:cut?196:140,exitY=volley?119:cut?161:149;
  const wake=volley?3:cut?12:-6;
  const ship=[k(0,207,76,-10,.42),k(.24,202,97,-6,.68),k(.5,shipX,shipY,0,1),
    k(.69,shipX+(exitX-shipX)*.45,shipY+(exitY-shipY)*.55,wake,1),k(1,exitX,exitY,wake,1)];
  const crew=report.rounds[event.round-2]?.playerUnits||report.army||{};
  const role=volley?'bow':cut?'engineer':(['spear','engineer','bow','horse'].find(key=>crew[key]>0)||'spear');
  // The pier and rope share a fixed mooring at (104,132).
  add('hengjiang-pier',124,67,[k(0,59,169)]);
  const ropeColor='#e4ba78';
  const ropeKeys=ship.map(([t,x,y,,s])=>[t,104,132,x-40*s,y-5*s]);
  const split=.50,shore=[104,132],hit=[132,133],bow=[shipX-40,shipY-5];
  if(cut){
    line(ropeColor,2.6,ropeKeys,0,split);
    line(ropeColor,2.6,[[split,...shore,...hit],[.64,...shore,117,146],[1,...shore,114,148]],split);
    line(ropeColor,2.6,[[split,...hit,...bow],[.69,151,153,shipX+(exitX-shipX)*.45-40,shipY+(exitY-shipY)*.55-5],[1,145,167,exitX-40,exitY-5]],split);
  }
  add('fire-skiff',108,54,ship);
  // Each flame is planted on the hull so it stays attached during approach and drift.
  for(const [dx,dy,base] of [[-12,-17,.83],[6,-22,.99],[18,-25,.63]]){
    const flame=ship.map(([t,x,y,,s],i)=>k(t,x+dx*s,y+dy*s,[-8,4,-10,8,4][i],s*base*(t>.5?(volley?.09:cut?.64:1.28):1)));
    add('hengjiang-flame',33,47,flame);
  }
  if(volley)add('hengjiang-steam',58,52,[k(.5,shipX,shipY-12,0,.18),k(.69,shipX+6,shipY-21,0,.94),k(1,exitX+14,exitY-25,15,.6)],.5);
  add('hengjiang-splash',volley?41:67,volley?20:32,[k(.5,shipX-40,shipY,0,.2),k(.61,shipX-39,shipY,0,1),k(.8,exitX-30,exitY,0,.1)],.5,.8);
  if(!cut&&!volley)add('hengjiang-flame',52,62,[k(.5,103,143,0,.12),k(.66,102,141,-9,1),k(1,105,144,0,.76)],.5);
  const count=Math.min(cut?2:3,crew[role]||0);
  for(let i=0;i<count;i++){
    const x=(cut?75:33)+13*i,y=130+i*9;
    const handX=cut?Math.min(116,x+15):x,handY=cut?143+i*4:y;
    const retreat=!cut&&!volley?12:0;
    add('ally-'+role+'-poses',0,40+i*2,[k(0,x,y),k(.21,handX,handY,0,1,1),
      k(volley?.29:.50,handX,handY,0,1,2),k(.64,handX-retreat,handY,0,1,3),k(1,x-retreat,y,0,1,0)]);
    if(volley){
      const start=.29+i*.025,end=.50+i*.012,sx=x+14,sy=y-26,ex=shipX-15+i*9,ey=shipY-27-i*3;
      const keys=[];
      for(let j=0;j<=6;j++){
        const f=j/6,px=sx+(ex-sx)*f,py=sy+(ey-sy)*f-27*Math.sin(Math.PI*f);
        keys.push([start+(end-start)*f,px-13,py-(ey-sy-27*Math.PI*Math.cos(Math.PI*f))*13/(ex-sx),px,py]);
      }
      line('#ffe7ac',2.1,keys,start,end);
      // Keep the embedded shaft on the drifting hull after its flight.
      const shaft=ship.filter(key=>key[0]>=.5).map(([t,x,y])=>[Math.max(end,t),x-26+i*9,y-33-i*3,x-15+i*9,y-27-i*3]);
      line('#ddce9a',1.8,shaft,end);
    }
  }
  if(cut){
    // Frayed ends recoil in opposite directions and remain visible in a paused replay.
    line('#f6de9e',2,[[split,132,133,132,130],[.64,117,146,121,142],[1,114,148,118,143]],split);
    line('#f6de9e',2,[[split,132,133,134,137],[.69,151,153,147,149],[1,145,167,142,162]],split);
    // Swing and bright severed ends mark the instant of contact even at phone scale.
    line('#fff2c3',3,[[.43,111,109,118,104],[.5,113,119,132,133],[.57,112,126,125,143]],.43,.57);
    line('#fff2c3',2,[[.5,129,132,134,125],[.57,130,122,136,117]],.5,.57);
  }
  const casualty=Object.keys(crew).find(type=>crew[type]>(event.playerUnits?.[type]??crew[type]));
  if(event.critical&&event.loss>0&&casualty)add('ally-'+casualty+'-fall',0,40,
    [k(.5,47,165),k(.605,45,165,0,1,1),k(.71,43,165,0,1,2),k(.815,41,165,0,1,3)],.5);
  return scene;
}

export function sampleTrack(keys,t){
  let i=0;while(i+1<keys.length&&keys[i+1][0]<=t)i++;
  const a=keys[i],b=keys[i+1]||a;
  const f=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]||1)));
  return a.slice(1).map((v,j)=>j===4?v:v+(b[j+1]-v)*f);
}
