import { _decorator, Component, Node, UITransform, Graphics, Color, assetManager, ImageAsset, Texture2D, SpriteFrame, Sprite, Label, Layers, view, game, director, Director } from 'cc';

type Point=[number,number];
type WildSite={id:string,name:string,kind:string,tier:string,geo:Point,status:string};
type Site={geo:Point,image:string,width:number};
type TerrainGrid={width:number,height:number,tileWidth:number,tileHeight:number,rows:string[],names:string[],chunks:{image:string,x:number,y:number,width:number,height:number}[]};
type GroundCell={col:number,row:number,center:Point,name:string};
type Art={tileMap?:string,size:Point,bounds:number[],terrain:string,home:Site,sites:Record<string,Site>,road:Point[],patrolRoad:Point[],troopSprites?:Record<string,string|null>,monsters?:Record<string,string>,flags:Record<string,string>};
type March={kind:string,targetId:string,start:number,arrive:number,battleEnd:number,end:number};
type Snapshot={now:number,sites:Record<string,{state:string}>,marches:March[]};
const names:Record<string,string>={'shu-bandits':'涪道山贼营','shu-pass':'剑阁前哨'};
const bridge='shudao-v1';
const color=(hex:string)=>new Color().fromHEX(hex);
const clip=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const {ccclass}=_decorator;

@ccclass('Shudao')
export class Shudao extends Component {
  private wild=location.search.includes('wild=1');
  private zone='';
  private grid?:TerrainGrid;
  private cell:GroundCell|null=null;
  private get maxZoom(){return this.wild?6:3;}
  private wildSites:WildSite[]=[];
  private wildMarches:any[]=[];
  private planned:Point[]=[];
  private art!:Art;
  private root!:Node;
  private road!:Graphics;
  private movement!:Graphics;
  private snapshot:Snapshot|null=null;
  private delta=0;
  private zoom=1;
  private scale=1;
  private pan:Point=[0,0];
  private selected='shu-bandits';
  private pointers=new Map<number,Point>();
  private origin:Point=[0,0];
  private moved=false;
  private canvas!:HTMLCanvasElement;
  private viewport='';
  private timer=0;
  private reduce=false;
  private frames:SpriteFrame[]=[];
  private graphicsNodes:Record<string,Node>={};
  private flags:Record<string,Node>={};
  private post(type:string,data={}){
    if(window.parent!==window)window.parent.postMessage({channel:this.wild?'wild-v1':bridge,type,...data},location.origin);
  }
  private nodeFor(name:string,parent=this.root){
    const n=new Node(name);n.layer=Layers.Enum.UI_2D;n.parent=parent;n.addComponent(UITransform);return n;
  }
  private point([x,y]:Point):Point {
    const [w,s,e,n]=this.art.bounds,[width,height]=this.art.size;
    return [((x-w)/(e-w)-.5)*width,((y-s)/(n-s)-.5)*height];
  }
  private text(parent:Node,title:string,y:number,size:number){
    const n=this.nodeFor(title,parent);n.setPosition(0,y);const l=n.addComponent(Label);
    l.string=title;l.fontSize=size;l.lineHeight=size+6;l.color=color('#fff3cf');l.isBold=true;l.enableOutline=true;l.outlineColor=color('#222c29');l.outlineWidth=3;
  }
  private async texture(parent:Node,path:string,width:number,height?:number){
    const url=new URL(path,new URL('../shudao-art/',location.href)).href;
    const asset=await new Promise<ImageAsset>((ok,fail)=>assetManager.loadRemote<ImageAsset>(url,{ext:new URL(url).pathname.match(/\.[a-z]+$/i)?.[0]||'.webp'},(err,a)=>err?fail(err):ok(a)));
    if(!this.isValid)return;
    const t=new Texture2D();t.image=asset;
    const frame=new SpriteFrame();frame.texture=t;this.frames.push(frame);
    const sprite=parent.addComponent(Sprite);sprite.sizeMode=Sprite.SizeMode.CUSTOM;sprite.spriteFrame=frame;
    parent.getComponent(UITransform)!.setContentSize(width,height||width*asset.height/asset.width);
  }
  private addSite(key:string,site:Site,title:string){
    const n=this.nodeFor(key);n.setPosition(...this.point(site.geo));this.graphicsNodes[key]=n;
    const base=n.addComponent(Graphics);base.fillColor=color('#28352ce0');base.ellipse(0,0,site.width*.39,site.width*.12);base.fill();
    const icon=this.nodeFor('营垒',n);icon.setPosition(0,site.width*.30);
    this.texture(icon,site.image,site.width).catch(()=>{this.text(icon,'⚑',0,46);});
    this.text(n,title,this.wild?-9:-14,this.wild?13:21);
  }
  async start(){
    try{
      game.frameRate=30;
      this.reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.art=await fetch('../shudao-art/'+(this.wild?'wild-atlas.json':'atlas.json'),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json();});
      this.root=this.nodeFor('蜀道',this.node);
      const floor=this.nodeFor('山川'),under=floor.addComponent(Graphics);
      const [w,h]=this.art.size;under.fillColor=color('#45594b');under.rect(-w/2,-h/2,w,h);under.fill();
      const image=this.nodeFor('地貌');await this.texture(image,this.art.terrain,w,h).catch(()=>{});
      if(this.art.tileMap){
        const layer=this.nodeFor('六角地形');
        await this.loadGrid(layer,this.art.tileMap).catch(()=>{});
      }
      this.road=this.nodeFor('蜀道驿路').addComponent(Graphics);
      this.drawRoad(this.art.road,'#d2b37be0',4);this.drawRoad(this.art.patrolRoad,'#d5906ea8',3);
      this.movement=this.nodeFor('行军线').addComponent(Graphics);
      this.addSite('home',this.art.home,'成都');
      for(const [k,v] of Object.entries(this.art.sites))this.addSite(k,v,names[k]);
      this.canvas=document.querySelector('canvas')!;this.canvas.style.touchAction='none';
      this.canvas.addEventListener('pointerdown',this.down);this.canvas.addEventListener('pointermove',this.move);
      this.canvas.addEventListener('pointerup',this.up);this.canvas.addEventListener('pointercancel',this.cancel);
      this.canvas.addEventListener('wheel',this.wheel,{passive:false});
      window.addEventListener('message',this.message);this.layout();this.post('ready');
    }catch{this.post('error');}
  }
  private async loadGrid(layer:Node,file:string){
    const response=await fetch('../shudao-art/'+file,{cache:'no-cache'});
    if(!response.ok)return;
    const grid:TerrainGrid=await response.json();
    if(grid.width!==this.art.size[0]||grid.height!==this.art.size[1])return;
    this.grid=grid;
    for(const chunk of grid.chunks){
      const node=this.nodeFor(chunk.image,layer);
      node.setPosition(chunk.x+chunk.width/2-grid.width/2,grid.height/2-chunk.y-chunk.height/2);
      // The overview stays beneath the tiles during streaming or when a texture is missing.
      void this.texture(node,chunk.image,chunk.width,chunk.height).catch(()=>{});
    }
  }
  private cellAt(x:number,y:number):GroundCell|null{
    const grid=this.grid;if(!grid)return null;
    const px=x+grid.width/2,py=grid.height/2-y;
    if(px<0||px>grid.width||py<0||py>grid.height)return null;
    const w=grid.tileWidth,h=grid.tileHeight,nearest=Math.round(px/(w*.75));
    for(let col=Math.max(0,nearest-1);col<=nearest+1;col++){
      const offset=(col%2)*.5-.5,row=Math.round(py/h-offset);
      const code=grid.rows[row]?.[col];if(code===undefined)continue;
      const cx=col*w*.75,cy=(row+offset)*h;
      const dx=Math.abs(px-cx)/w,dy=Math.abs(py-cy)/h;
      if(dy<=.50001&&dx+dy*.5<=.50001){
        return {col,row,name:grid.names[Number(code)],center:[cx-grid.width/2,grid.height/2-cy]};
      }
    }
    return null;
  }
  private drawRoad(points:Point[],hex:string,width:number){
    if(points.length<2)return;
    const g=this.road;g.strokeColor=color(hex);g.lineWidth=width;points.forEach((p,i)=>{const [x,y]=this.point(p);if(i)g.lineTo(x,y);else g.moveTo(x,y);});g.stroke();
  }
  private layout(){
    const size=view.getVisibleSize(),[w,h]=this.art.size;
    // Limit initial crop on narrow phones so both camps and the city remain visible.
    const fit=this.wild?1:.84;
    this.scale=Math.min(size.width/(w*fit),size.height/(h*fit))*this.zoom;
    const bx=Math.max(0,(w*this.scale-size.width)/2),by=Math.max(0,(h*this.scale-size.height)/2);
    this.pan=[clip(this.pan[0],-bx,bx),clip(this.pan[1],-by,by)];
    this.root.setScale(this.scale,this.scale,1);this.root.setPosition(...this.pan);
  }
  private zoomAt(value:number,anchor:Point=[0,0]){
    const next=clip(value,1,this.maxZoom),ratio=next/this.zoom;
    this.pan=[anchor[0]+(this.pan[0]-anchor[0])*ratio,anchor[1]+(this.pan[1]-anchor[1])*ratio];
    this.zoom=next;this.layout();
  }
  private screenPoint(x:number,y:number):Point{
    const rect=this.canvas.getBoundingClientRect(),size=view.getVisibleSize();
    return [((x-rect.left)/rect.width-.5)*size.width,(.5-(y-rect.top)/rect.height)*size.height];
  }
  private message=(e:MessageEvent)=>{
    if(e.origin!==location.origin||e.source!==parent||e.data?.channel!==(this.wild?'wild-v1':bridge))return;
    const d=e.data;if(this.wild&&d.type==='world'){this.setWorld(d);return;}
    if(d.type==='snapshot'){this.snapshot=d.world;this.delta=d.world.now-Date.now();this.selected=d.selected;}
    if(d.type==='clear-cell')this.cell=null;
    if(d.type==='zoom')this.zoomAt(d.step===0?1:this.zoom*(d.step>0?1.22:1/1.22));
  }
  private setWorld(d:any){
    this.delta=d.world.now-Date.now();this.selected=d.selected;
    this.wildSites=d.world.nodes;this.wildMarches=d.world.marches;
    for(const site of this.wildSites){
      const spec={geo:site.geo,width:site.tier==='boss'?66:48,image:this.art.monsters?.[site.kind]||this.art.home.image};
      this.art.sites[site.id]=spec;
      if(!this.graphicsNodes[site.id])this.addSite(site.id,spec,site.name);
      const node=this.graphicsNodes[site.id];node.active=true;node.setPosition(...this.point(site.geo));
    }
    for(const id of Object.keys(this.art.sites))if(!this.wildSites.some(s=>s.id===id)){
      this.graphicsNodes[id].active=false;delete this.art.sites[id];
    }
    this.planned=d.path||[];
    if(this.zone!==d.zone){
      this.cell=null;this.zone=d.zone;this.zoom=d.zone==='all'?1:4.35;this.layout();
      const [x,y]=this.point(d.focus);this.pan=d.zone==='all'?[0,0]:[-x*this.scale,-y*this.scale];this.layout();
    }
  }
  private renderWorld(now:number){
    const g=this.movement;g.clear();
    if(this.cell&&this.grid){
      const [x,y]=this.cell.center,w=this.grid.tileWidth,h=this.grid.tileHeight;
      g.moveTo(x-w/2,y);g.lineTo(x-w/4,y+h/2);g.lineTo(x+w/4,y+h/2);g.lineTo(x+w/2,y);
      g.lineTo(x+w/4,y-h/2);g.lineTo(x-w/4,y-h/2);g.close();
      g.fillColor=color('#ffe39b40');g.fill();g.lineWidth=1.8;g.strokeColor=color('#fff4c6');g.stroke();
    }
    if(this.planned.length>=2){
      g.lineWidth=4;g.strokeColor=color('#37412b');g.moveTo(...this.point(this.planned[0]));for(const p of this.planned.slice(1))g.lineTo(...this.point(p));g.stroke();
      g.lineWidth=1.8;g.strokeColor=color('#fff2a9');g.moveTo(...this.point(this.planned[0]));for(const p of this.planned.slice(1))g.lineTo(...this.point(p));g.stroke();}
    for(const n of this.wildSites){
      const [x,y]=this.point(n.geo),selected=n.id===this.selected;
      const shade=n.status==='cooldown'?'#747b76':n.tier==='boss'?'#ffe08c':n.tier==='elite'?'#ff9c7a':'#80d5a7';
      g.strokeColor=color(shade);g.lineWidth=selected?4:2;
      if(n.tier==='common')g.ellipse(x,y,24,9);
      else{const r=n.tier==='boss'?34:26;g.moveTo(x-r,y);g.lineTo(x,y+12);g.lineTo(x+r,y);g.lineTo(x,y-12);g.close();}
      g.stroke();
      if(n.tier==='boss'&&n.status!=='cooldown'){g.fillColor=color('#ffe38c66');g.moveTo(x-5,y);g.lineTo(x-13,y+85);g.lineTo(x+13,y+85);g.lineTo(x+5,y);g.close();g.fill();}
    }
    for(const key of Object.keys(this.flags))if(!this.wildMarches.some(m=>m.id===key)){this.flags[key].destroy();delete this.flags[key];}
    for(const m of this.wildMarches){
      const path=(m.path||[m.from,m.to]) as Point[],points=path.map(p=>this.point(p));
      const t=m.phase==='march'||m.phase==='return'?clip((now-m.start)/Math.max(1,m.arrive-m.start),0,1):1;
      const kind=m.mine?'ally':'other',flag=this.flags[m.id]||(this.flags[m.id]=this.flag(m.id,kind));
      g.strokeColor=color(this.art.flags[kind]);g.lineWidth=2;g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);g.stroke();
      const lengths=path.slice(1).map((p,i)=>Math.hypot((p[0]-path[i][0])*.84,p[1]-path[i][1]));
      let left=t*lengths.reduce((a,b)=>a+b,0),i=0;
      while(i<lengths.length-1&&left>lengths[i])left-=lengths[i++];
      const f=left/(lengths[i]||1),a=points[i],b=points[i+1];
      flag.setPosition(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f);flag.setScale(.68,.68,1);
    }
  }
  private down=(e:PointerEvent)=>{this.canvas.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,[e.clientX,e.clientY]);if(this.pointers.size===1){this.origin=[e.clientX,e.clientY];this.moved=false;}else this.moved=true;};
  private move=(e:PointerEvent)=>{
    const p=this.pointers.get(e.pointerId);if(!p)return;
    const next:Point=[e.clientX,e.clientY],others=Array.from(this.pointers.entries()).filter(([id])=>id!==e.pointerId);
    if(others.length){const q=others[0][1];this.zoomAt(this.zoom*Math.hypot(next[0]-q[0],next[1]-q[1])/Math.max(1,Math.hypot(p[0]-q[0],p[1]-q[1])),this.screenPoint((p[0]+q[0])/2,(p[1]+q[1])/2));}
    else{const u=view.getVisibleSize().width/this.canvas.clientWidth;this.pan[0]+=(next[0]-p[0])*u;this.pan[1]-=(next[1]-p[1])*u;if(Math.hypot(next[0]-this.origin[0],next[1]-this.origin[1])>5)this.moved=true;}
    this.pointers.set(e.pointerId,next);this.layout();
  }
  private cancel=(e:PointerEvent)=>{this.pointers.delete(e.pointerId);this.moved=true;};
  private up=(e:PointerEvent)=>{
    this.pointers.delete(e.pointerId);if(this.moved||this.pointers.size)return;
    const rect=this.canvas.getBoundingClientRect(),size=view.getVisibleSize();
    const x=(((e.clientX-rect.left)/rect.width-.5)*size.width-this.pan[0])/this.scale;
    const y=((.5-(e.clientY-rect.top)/rect.height)*size.height-this.pan[1])/this.scale;
    let best='',score=Infinity;
    for(const [id,s] of Object.entries(this.art.sites)){const [a,b]=this.point(s.geo);
      const d=Math.hypot(x-a,y-b-s.width*.24);
      if(Math.abs(x-a)<s.width*.64&&y>b-30&&y<b+s.width*.88&&d<score){best=id;score=d;}
    }
    if(best){this.cell=null;this.selected=best;this.post('select',{id:best});return;}
    this.cell=this.cellAt(x,y);
    if(this.cell)this.post('terrain',{name:this.cell.name,col:this.cell.col+1,row:this.cell.row+1});
  }
  private wheel=(e:WheelEvent)=>{e.preventDefault();this.zoomAt(this.zoom*Math.exp(-e.deltaY*.0018),this.screenPoint(e.clientX,e.clientY));};
  private flag(key:string,kind:string){
    const n=this.nodeFor(key),g=n.addComponent(Graphics),hex=this.art.flags[kind];
    g.fillColor=color('#28312899');g.ellipse(1,0,18,5);g.fill();
    g.strokeColor=color('#f9e7c3');g.lineWidth=3;g.moveTo(0,0);g.lineTo(0,41);g.stroke();
    g.fillColor=color(hex);g.moveTo(1,39);g.lineTo(35,35);g.lineTo(25,25);g.lineTo(36,18);g.lineTo(1,20);g.close();g.fill();
    // Keep a legible company silhouette when a replacement troop sheet is absent.
    const figures=this.nodeFor('行军队列',n),ink=figures.addComponent(Graphics);
    for(const [dx,dy] of [[-18,1],[-4,-3],[11,1]]){
      ink.fillColor=color('#273932');ink.ellipse(dx,dy+5,7,3);ink.fill();
      ink.strokeColor=color('#26382e');ink.lineWidth=2;
      for(const x of [dx-4,dx+4]){ink.moveTo(x,dy+4);ink.lineTo(x-2,dy-1);}ink.stroke();
      ink.moveTo(dx+3,dy+6);ink.lineTo(dx+8,dy+13);ink.lineTo(dx+10,dy+10);ink.lineTo(dx+6,dy+4);ink.close();ink.fill();
      ink.fillColor=color(hex);ink.circle(dx,dy+13,2.8);ink.fill();ink.rect(dx-2,dy+6,4,6);ink.fill();
      ink.strokeColor=color('#ffe4a7');ink.lineWidth=1.5;ink.moveTo(dx+2,dy+8);ink.lineTo(dx+7,dy+20);ink.stroke();
    }
    const replacement=this.art.troopSprites?.[kind];
    if(replacement){const sprite=this.nodeFor('队列立绘',n);sprite.setPosition(0,14);this.texture(sprite,replacement,65).then(()=>{figures.active=false;}).catch(()=>{});}
    this.text(n,kind==='patrol'?'巡军':kind==='ally'?'我军':'客军',-12,16);return n;
  }
  private renderMarch(m:March,now:number,key:string){
    const route=m.kind==='patrol'?this.art.patrolRoad:m.targetId==='shu-bandits'?this.art.road.slice(0,this.art.road.findIndex(p=>p[0]===this.art.sites['shu-bandits'].geo[0]&&p[1]===this.art.sites['shu-bandits'].geo[1])+1):this.art.road;
    const p=route.map(v=>this.point(v));if(p.length<2)return;
    const lengths=p.slice(1).map(([x,y],i)=>Math.hypot(x-p[i][0],y-p[i][1]));
    const f=now<m.arrive?clip((now-m.start)/(m.arrive-m.start),0,1):now<m.battleEnd?1:clip((m.end-now)/(m.end-m.battleEnd||1),0,1);
    let left=lengths.reduce((a,b)=>a+b,0)*f,i=0;while(i<lengths.length-1&&left>lengths[i])left-=lengths[i++];
    const t=left/(lengths[i]||1),x=p[i][0]+(p[i+1][0]-p[i][0])*t,y=p[i][1]+(p[i+1][1]-p[i][1])*t;
    const n=this.flags[key]||(this.flags[key]=this.flag(key,m.kind));n.active=true;n.setPosition(x+(m.kind==='patrol'?13:-9),y);
    const g=this.movement;g.strokeColor=color(this.art.flags[m.kind]);g.lineWidth=3;
    g.moveTo(...p[0]);for(let j=1;j<=i;j++)g.lineTo(...p[j]);g.lineTo(x,y);g.stroke();
    if(now>=m.arrive&&now<m.battleEnd){
      if(m.kind!=='patrol'){
        for(let i=0;i<3;i++){
          const phase=this.reduce?.55:((now/1800+i/3)%1);
          g.fillColor=new Color(69,66,56,Math.round(85*(1-phase)));
          g.circle(x+14+phase*13,y+48+phase*30,5+phase*8);g.fill();
        }
      }
      g.strokeColor=color('#ffe6ad');g.lineWidth=3;g.circle(x,y,22+(this.reduce?0:(now%900)/70));g.stroke();}
  }
  update(dt:number){
    if(!this.movement||!this.art)return;const size=view.getVisibleSize(),id=size.width+'x'+size.height;
    if(this.viewport!==id){this.viewport=id;this.layout();}
    if(this.wild){this.renderWorld(Date.now()+this.delta);return;}
    if(!this.snapshot)return;this.timer+=dt;if(this.timer<(this.reduce?.20:.033))return;this.timer=0;
    const now=Date.now()+this.delta,g=this.movement;g.clear();
    const focus=this.art.sites[this.selected];if(focus){const [x,y]=this.point(focus.geo);g.strokeColor=color('#ffe1a1');g.lineWidth=4;g.ellipse(x,y,57,17);g.stroke();}
    Object.values(this.flags).forEach(n=>n.active=false);
    for(const m of this.snapshot.marches)if(now<m.end)this.renderMarch(m,now,m.kind+'-'+m.targetId);
  }
  onDestroy(){
    window.removeEventListener('message',this.message);
    if(this.canvas){this.canvas.removeEventListener('pointerdown',this.down);this.canvas.removeEventListener('pointermove',this.move);this.canvas.removeEventListener('pointerup',this.up);this.canvas.removeEventListener('pointercancel',this.cancel);this.canvas.removeEventListener('wheel',this.wheel);}
  }
}

// Component creation happens after the main bundle has registered its scripts.
director.on(Director.EVENT_AFTER_SCENE_LAUNCH, () => {
  const scene=director.getScene();
  if(scene?.name!=='Shudao')return;
  const canvas=scene.getChildByName('Canvas');
  if(canvas&&!canvas.getComponent(Shudao))canvas.addComponent(Shudao);
});
