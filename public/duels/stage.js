// One shared theatre. The controller supplies immutable pre/post snapshots.
const Theatre=(()=>{
  const canvas=document.querySelector('#stage'),c=canvas.getContext('2d')
  const art={},audio={},base='../assets/',reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const image=(name,file=name)=>{const img=new Image();img.src=base+'effects/'+file+'.webp';img.onload=()=>{art[name]=img}}
  for(const key of ['chengdu-field','quarry-field','battle-cloud'])image(key)
  for(const [,key] of War.roster)for(const kind of ['figure','cast','spell'])image(kind+'-'+key)
  for(const side of ['ally','enemy'])for(const type of ['bow','spear','horse']){
    for(const action of ['poses','fall',...(type==='horse'?['gallop']:[])])image(side+'-'+type+'-'+action)
  }
  let sound=true,w=1,h=1,ratio=1
  function cue(key){
    if(!sound)return
    const a=audio[key]??=new Audio(base+'audio/'+key+'.mp3')
    a.volume=.36;a.currentTime=0;a.play().catch(()=>{})
  }
  const clamp=n=>Math.max(0,Math.min(1,n))
  const ease=n=>clamp(n)**2*(3-2*clamp(n))
  const arc=(x,y,a,b,color,stroke=0)=>{
    c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2)
    if(stroke){c.strokeStyle=color;c.lineWidth=stroke;c.stroke()}else{c.fillStyle=color;c.fill()}
  }
  const line=(x,y,X,Y,color,size)=>{c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=size;c.strokeStyle=color;c.stroke()}
  function resize(){
    const rect=canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1)
    w=rect.width;h=rect.height;ratio=d;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize()
  function position(id){
    const side=id>2,lane=id%3,slim=w/h<1.44
    const x=(slim?[.153,.132,.153]:[.211,.107,.211])[lane]
    const top=(slim?.253:.254)+lane*.223
    const sz=Math.min(h*(.154+lane*.009),w*(slim?.16:.135))
    return {x:w*(side?1-x:x),y:top*h+sz+(w<600?18:24),tag:top*h,size:sz,dir:side?-1:1}
  }
  function tag(id){
    const p=position(id)
    return 'left:'+p.x/w*100+'%;top:'+p.tag/h*100+'%'
  }
  function flag(x,y,size,t,unit){
    c.save();c.translate(x,y);c.scale(size/100,size/100)
    const sign=unit.side?1:-1
    line(0,0,0,-112,'#332217',2.4)
    arc(0,-114,2.4,4,'#eccc82')
    for(let j=0;j<32;j++){
      const k=sign*j,a=-108+Math.sin(t*3+j*.14)*j*.11
      line(k,a,k,a+42-Math.max(0,j-23)*.9,j===0||j===31?'#dbb671':unit.side?'#973a20':'#1a564b',1.3)
    }
    c.fillStyle='#ffe39f';c.font='bold 21px KaiTi,serif';c.textAlign='center';c.fillText(unit.name[0],sign*16,-80)
    c.restore()
  }
  function fighter(u,p,active,fall,t,n,sz,x,y,hero,run,hit){
    c.save();c.translate(x,y)
    arc(0,1,sz*(hero?.34:.41),sz*.088,'#38231155')
    c.scale(u.side?-1:1,1)
    if(hero){
      const img=(active&&p>.24&&p<.71&&art['cast-'+u.key])||art['figure-'+u.key]
      if(img){
        c.rotate(active?run*.065:0)
        const scale=sz/img.height
        c.drawImage(img,-img.width*scale/2,-sz,img.width*scale,sz)
      }
    }else{
      const horse=u.type==='horse',gallop=horse&&active&&run>.04&&!reduced.matches
      const prefix=(u.side?'enemy-':'ally-')+u.type+'-'
      const img=art[prefix+(fall?'fall':gallop?'gallop':'poses')]
      if(img){
        const cells=gallop?8:4,b=img.width/cells,r=sz*b/img.height
        let frame=0
        if(fall){frame=Math.min(3,Math.floor(hit*5));c.globalAlpha=1-clamp((hit-.45)*2)}
        else if(gallop)frame=Math.floor((p*22+n*1.62)%8)
        else if(active)frame=p<.14?0:p<.36?1:p<.60?2:p<.8?3:0
        c.drawImage(img,b*frame,0,b,img.height,-r/2,-sz,r,sz)
      }
    }
    c.restore()
  }
  function embers(x,y,q,size,color,n=18){
    for(let j=0;j<n;j++){
      const angle=j*2.4,l=size*q*(.5+.55*Math.sin(j*5)**2),dx=Math.cos(angle),dy=Math.sin(angle)
      line(x+dx*l,y+dy*l,x+dx*(l+size*.12),y+dy*(l+size*.12),color,1.5)
    }
  }
  function draw({before,after,event,progress:p,time,actor,target}){
    const motion=!reduced.matches,t=motion?time:0,legion=before.mode===3
    const fx=event?.fx||[],land=p>=.54,hit=clamp((p-.54)/.46),run=motion?ease((p-.08)/.46)-ease((p-.63)/.37):0
    c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h)
    if(motion&&fx.length&&hit>0&&hit<.27)c.translate(4*Math.sin(hit*50)*(1-hit/.27),1.4*Math.cos(hit*50))
    const bg=art[legion?'chengdu-field':'quarry-field']
    if(bg){
      const width=Math.max(w,h*1.45)
      c.drawImage(bg,(w-width)/2,0,width,h)
    }
    if(art['battle-cloud']){
      c.globalAlpha=.34;c.drawImage(art['battle-cloud'],(t*7%(w*1.46))-w*.44,0,w*.5,h*.23);c.globalAlpha=1
    }
    const gradient=c.createLinearGradient(0,0,0,h)
    gradient.addColorStop(0,'#142f3255');gradient.addColorStop(.28,'#f6c27512');gradient.addColorStop(.68,'#6535110a');gradient.addColorStop(1,'#31140075')
    c.fillStyle=gradient;c.fillRect(0,0,w,h)
    if(event?.duel){
      const sz=Math.min(w*.43,h*.52)
      c.fillStyle='#1a171467';c.fillRect(0,0,w,h)
      for(const id of event.duel){
        const u=before.units[id],d=u.side?-1:1
        const x=w*.5-d*(w*.29-run*(w*.29-sz*.29))
        fighter(u,p,true,false,t,0,sz,x,h*.83,true,run,hit)
        c.textAlign='center';c.font='bold 22px KaiTi,serif';c.fillStyle='#fff0bc';c.strokeStyle='#301a0b'
        c.lineWidth=5;c.strokeText(u.name,x,h*.83-sz-8);c.fillText(u.name,x,h*.83-sz-8)
      }
      if(land&&motion){
        c.globalAlpha=1-hit;embers(w*.5,h*.83-sz*.55,hit,sz,'#ffdf79',40);c.globalAlpha=1
      }
      return
    }
    const figures=[]
    for(const u of before.units){
      if(!u.hp)continue
      const mark=position(u.id),{size,dir}=mark
      const attack=fx.find(f=>f.a===u.id&&f.style!=='burn'),active=!!attack
      const aimed=fx.some(f=>f.t===u.id),z=attack?position(attack.t):mark
      const focus=!event&&u.id===actor,selected=!event&&u.id===target
      const stagger=aimed&&motion?Math.sin(hit*Math.PI)*size*.09:0
      const reach=(Math.abs(z.x-mark.x)/w-.32)*(attack?.special==='截停'?.67:1)
      const step=active?run*(u.type==='bow'?.018:Math.min(reach,u.type==='horse'?.34:.22)):0
      const live=after.units[u.id].hp
      const dying=!live&&land
      if(dying&&hit>.94)continue
      if(focus||selected){
        const tone=focus?'#fff1ac':'#ffc675'
        c.save();c.shadowBlur=11;c.shadowColor=tone
        arc(mark.x,mark.y,size*.49,size*.133,tone,2.2)
        arc(mark.x,mark.y,size*.56,size*.18,'#ffcf7d8c',1.2)
        c.restore()
      }
      if(!dying)flag(mark.x-dir*size*.42,mark.y-size*.10,size*.8,t+u.lane,u)
      const num=legion?(w>700?15:10):6
      const oldN=Math.ceil(num*u.hp/u.max),newN=Math.ceil(num*live/u.max)
      for(let j=0;j<oldN;j++){
        const falling=land&&j>=newN
        if(falling&&(!motion||hit>.94))continue
        const rows=legion&&w>700?3:2,col=Math.floor(j/rows),row=j%rows
        const gap=legion?.037:.06
        const sx=mark.x+dir*(w*((u.lane===1&&w/h>=1.44?.14:.084)+gap*col+row*.013))
        const sy=mark.y+size*((row-(rows-1)/2)*.17-.08+.05*Math.sin(j*9))
        const sz=size*(legion?.49:.59)*(u.type==='horse'?1.14:1)
        const x=sx+dir*(w*step-stagger)
        const y=sy+(z.y-mark.y)*run*(u.type==='bow'?0:.89)+1.2*Math.sin(t*3+j)+run*Math.sin(p*36+j)*1.9
        if(active&&u.type==='horse'&&run>.10&&motion){
          for(let k=0;k<3;k++)arc(x-dir*sz*(.25+k*.18),y-k*2,sz*.20,sz*.12,'#f2cd9244')
        }
        figures.push({u,x,y,sz,active,falling,n:j})
      }
      figures.push({u,hero:true,active,n:0,x:mark.x+dir*(step*w*.75-stagger),y:mark.y+1.3*Math.sin(t*2+u.id)+run*(z.y-mark.y)*.6,sz:size,dying})
    }
    for(const f of figures.sort((a,b)=>a.y-b.y)){
      c.globalAlpha=f.dying?1-hit:1
      fighter(f.u,p,f.active,f.falling,t,f.n,f.sz,f.x,f.y,f.hero,run,hit)
    }
    c.globalAlpha=1
    for(const f of fx){
      const a=position(f.a),v=position(f.t),x=v.x+v.dir*w*.095,y=v.y-v.size*.42
      if((f.style==='bow'||f.style==='fire')&&p>.2&&!land&&motion){
        const q=(p-.2)/.34
        for(let j=-2;j<=2;j++){
          const ax=a.x+a.dir*w*.12,ay=a.y-a.size*.48
          const X=ax+(x+j*8-ax)*q,Y=ay+(y-ay)*q-h*(.10+.018*j)*Math.sin(q*Math.PI)+j*3
          line(X-a.dir*16,Y+7*Math.cos(q*Math.PI),X,Y,'#321b0a',2)
          line(X-a.dir*7,Y+3*Math.cos(q*Math.PI),X,Y,f.style==='fire'?'#ff8222':'#fff3bc',2.2)
        }
      }
      if(land&&hit<.87&&motion){
        c.save();c.globalAlpha=1-hit
        c.shadowColor='#ff7524';c.shadowBlur=9
        embers(x,y,hit*1.45,v.size*.87,f.style==='fire'||f.style==='burn'?'#ffaf35':'#fff2b0')
        if(f.style==='horse'||f.style==='spear'){
          c.strokeStyle='#fff6c2';c.lineWidth=3;c.beginPath()
          c.ellipse(x,y,v.size*.7,v.size*.29,-a.dir*.54,0,Math.PI*1.34);c.stroke()
        }
        c.restore()
      }
    }
    if(event?.ult&&p>.2&&p<.94&&motion){
      const u=before.units[event.focus],img=art['spell-'+u.key]
      if(img){
        const aim=position(fx.find(f=>f.a===u.id)?.t??u.id),idx=Math.min(7,Math.floor((p-.2)*11))
        const cell=img.width/4,high=img.height/2,sz=aim.size*2.5
        c.save();c.translate(aim.x+aim.dir*sz*.25,aim.y-aim.size*.6);c.scale(u.side?-1:1,1)
        c.drawImage(img,idx%4*cell,Math.floor(idx/4)*high,cell,high,-sz/2,-sz*high/cell/2,sz,sz*high/cell)
        c.restore()
      }
    }
    if(land&&p<.995){
      for(const u of before.units){
        const impacts=fx.filter(f=>f.t===u.id)
        if(!impacts.length)continue
        const loss=impacts.reduce((s,f)=>s+f.loss,0),a=position(u.id)
        const x=a.x+a.dir*w*.145,y=a.y-a.size*(.50+(motion?hit*.52:0))
        c.save();c.translate(x,y)
        const scale=motion?1+.25*Math.sin(Math.PI*clamp(hit*3)):1
        c.scale(scale,scale);c.textAlign='center'
        c.font='bold '+Math.min(35,Math.max(21,w*.027))+'px Georgia'
        c.strokeStyle='#451a0f';c.lineWidth=4;c.lineJoin='round';c.fillStyle=event.ult?'#ffdf65':'#fff2d8'
        c.strokeText('−'+loss,0,0);c.fillText('−'+loss,0,0)
        const extra=!after.units[u.id].hp?'溃败':impacts.find(f=>f.special)?.special
        if(extra){c.font='bold 15px KaiTi,serif';c.strokeText(extra,0,18);c.fillText(extra,0,18)}
        c.restore()
      }
    }
    if(motion)for(let i=0;i<34;i++){
      const x=(i*119+t*(11+i%13))%w,y=h*(.26+(i*43%75)*.009)+Math.sin(t*.8+i)*11
      arc(x,y,1.4,.85,'#ffedb388')
    }
  }
  return {draw,tag,resize,cue,setSound(v){sound=v;if(!v)for(const a of Object.values(audio))a.pause()},reduced}
})()
