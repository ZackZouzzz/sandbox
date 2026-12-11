"""Bake the shared illustrated hex grid and regional map views, using Pillow."""
import json
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/shudao-art"
SHEET = ROOT / "tools/terrain/props.webp"
S = 2
W, H = 1840, 880
TW, TH = 44, 28
COLS, ROWS = math.ceil(W / (TW * .75)) + 1, math.ceil(H / TH) + 1
NAMES = ["青草原", "繁花甸", "阔叶林", "松林", "石丘", "山脊", "芦苇滩", "田畴", "河川", "海面"]
COLORS = [(163,177,111), (162,182,119), (125,158,104), (114,147,112),
          (155,158,124), (154,160,140), (152,177,133), (186,185,117),
          (142,175,132), (97,161,155)]
# Geographic control points are shared by the water paint and tile classification.
RIVERS = [
 (12, [(100.4,27.6),(102.6,27.3),(103.7,28.55),(104.6,28.77),(105.42,28.9),(106.56,29.56),(107.4,29.70),(108.4,30.8),(109.6,31.05),(110.5,30.98),(111.28,30.7),(112.24,30.3),(112.65,29.63),(113.10,29.45),(114.29,30.58),(115.05,30.2),(116.05,29.73),(116.95,30.52),(117.7,30.78),(118.38,31.34),(118.79,32.07),(119.5,32.20),(120.4,31.96),(121.75,31.53),(122.2,31.4)]),
 (7, [(102.7,33.65),(103.25,32.35),(103.62,31.0),(103.76,30.57),(103.79,29.55),(104.6,28.77)]),
 (6, [(104.07,30.72),(104.43,30.53),(104.57,30.16),(104.93,29.47),(105.42,28.9)]),
 (7, [(106.4,34.4),(106.0,33.3),(105.85,32.45),(105.72,31.65),(106.1,30.85),(106.29,30.14),(106.56,29.56)]),
 (8, [(106.1,33.25),(107.02,33.05),(108.0,33.0),(109.03,32.7),(110.05,32.76),(111.15,32.55),(112.15,32.03),(112.60,31.19),(113.32,30.61),(114.29,30.58)]),
 (8, [(111.9,26.6),(112.75,27.51),(112.99,28.19),(112.85,28.78),(113.10,29.45)]),
 (7, [(115.05,26.65),(115.50,27.57),(115.88,28.64),(116.23,29.17),(116.05,29.73)]),
 (8, [(112.5,32.45),(113.9,32.42),(115.2,32.46),(116.32,32.75),(117.3,32.99),(118.10,33.27),(119.24,33.75),(120.42,34.15)]),
 (10, [(109.9,38.3),(110.65,36.56),(110.3,35.1),(110.4,34.63),(111.7,34.76),(112.7,34.92),(114.0,35.0),(115.3,35.65),(116.49,36.42),(117.7,37.2),(119.05,37.8)]),
]
RIDGES = [
 [(101.0,37.0),(103.3,34.8),(104.4,34.1),(106.6,34.1),(108.2,33.85),(110.5,33.68),(112.6,33.55)],
 [(101.65,35.1),(102.8,32.9),(103.18,31.73),(102.65,30.35),(102.0,28.8)],
 [(104.25,32.62),(105.35,32.17),(106.7,32.65),(108.1,32.29),(109.6,31.65),(111.07,31.25)],
 [(104,27.4),(105.7,27.85),(107.05,28.41),(108.8,29.78),(110,30.02)],
 [(112.7,36.9),(113.65,36.05),(114.06,35.37)],[(113.2,31.54),(115.2,31.25),(116.42,31.13)],
 [(116.4,28.1),(117.9,29.5),(118.55,30.13),(119.35,30.2)],
]
# Southern and eastern coast, approximate at this strategic scale.
SHORE = [(26.5,119.85),(28.1,121.12),(29.2,121.85),(30.0,121.9),(30.3,120.9),(30.45,120.65),(30.62,121.15),(30.89,121.88),(31.53,121.75),(32.05,121.89),(32.65,120.99),(33.4,120.80),(34.12,120.42),(34.73,119.45),(35.15,119.38),(35.53,119.65),(36.06,120.35),(36.45,120.88),(36.82,121.55),(36.99,122.46),(37.43,122.65),(37.65,121.6),(38.2,121.4)]
REGIONS = {"west": (101.4,27.8,111.1,37.8), "central": (108.65,27.7,117.5,37.5), "east": (114.1,27.1,123.1,36.9)}


def geo(p):
    return ((p[0] - 101)*80, (38 - p[1])*80)


def smooth(points):
    pts = [geo(p) for p in points]
    path = []
    for i, (b,c) in enumerate(zip(pts,pts[1:])):
        a,d = pts[max(0,i-1)],pts[min(i+2,len(pts)-1)]
        steps = max(3,round(math.dist(b,c)/5))
        for j in range(steps):
            t = j/steps
            path.append(tuple(.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t**3) for k in (0,1)))
    return path+[pts[-1]]


def points(coords):
    return [(round(x*S),round(y*S)) for x,y in coords]


def tone(rgb, shift):
    return tuple(max(0,min(255,round(c+shift))) for c in rgb)


def bake():
    rng = random.Random(208)
    canvas = Image.new("RGB",(W*S,H*S))
    d = ImageDraw.Draw(canvas)
    props = Image.open(SHEET).convert("RGBA")
    sw,sh = props.size
    sprites=[]
    for i in range(8):
        tile=props.crop((i%4*sw//4, i//4*sh//2, (i%4+1)*sw//4, (i//4+1)*sh//2))
        sprites.append(tile.crop(tile.getbbox()))
    rivers = [(w,smooth(line)) for w,line in RIVERS]
    ridges = [p for r in RIDGES for p in smooth(r)]
    shore = smooth([(lon,lat) for lat,lon in SHORE])
    sea = Image.new("1",(W,H))
    ImageDraw.Draw(sea).polygon(shore+[(W+200,-100),(W+200,H+100)],fill=1)
    rows, decorations = [], []
    for row in range(ROWS):
        codes = []
        for col in range(COLS):
            x,y = col*TW*.75,(row+(col%2)*.5-.5)*TH
            rx,ry = min(W-1,round(x)), max(0,min(H-1,round(y)))
            water = min(math.hypot(x-a,y-b)-w*.5 for w,path in rivers for a,b in path)
            ridge = min(math.hypot(x-a,y-b) for a,b in ridges)
            noise = math.sin(x/48+y/62)+.68*math.sin(x/33-y/81)+.42*math.cos(y/19+x/65)
            if sea.getpixel((rx,ry)): kind=9
            elif water<1.5: kind=8
            elif water<10: kind=6
            elif ridge<15+noise*3: kind=5
            elif ridge<31+noise*5: kind=4 if noise<.7 else 3
            elif noise>1: kind=3 if ridge<65 else 2
            elif noise<-.8: kind=1
            elif water<51 and noise<.45: kind=7
            else: kind=0
            codes.append(str(kind))
            vertices=[(x-TW/2,y),(x-TW/4,y-TH/2),(x+TW/4,y-TH/2),(x+TW/2,y),(x+TW/4,y+TH/2),(x-TW/4,y+TH/2)]
            base=tone(COLORS[kind],rng.uniform(-6,6)+4*math.sin(x/188+y/75))
            d.polygon(points(vertices),fill=base)
            d.line(points(vertices[0:4]),fill=tone(base,11),width=1)
            d.line(points(vertices[3:]+[vertices[0]]),fill=tone(base,-13),width=1)
            for _ in range(17):
                dx,dy=rng.uniform(-TW*.43,TW*.43),rng.uniform(-TH*.44,TH*.44)
                if abs(dx)/TW+abs(dy)/TH/2>.49: continue
                length=rng.uniform(.6,3)
                d.line(points([(x+dx,y+dy),(x+dx+length,y+dy-.45)]),fill=tone(base,rng.choice([-11,10,15])),width=1)
            if kind<8:
                sizes=[19,29,35,32,32,47,17,34]
                width=sizes[kind]*rng.uniform(.72,1.23)
                dx,dy=rng.uniform(-3,3),rng.uniform(-2,3)
                decorations.append((y+TH*.32+dy,x+dx,kind,width,rng.random()<.42))
                if kind in (0,1) and rng.random()<.57:
                    decorations.append((y+6,x-13,0,8+rng.random()*4,False))
        rows.append("".join(codes))
    # Banks run through adjoining cells, including partially submerged coastal cells.
    for layer,tint in [(1.23,'#bab799'),(1.09,'#dfd2a1'),(1,'#71aea2')]:
        for ri,(width,path) in enumerate(rivers):
            left,right=[],[]
            for j,(x,y) in enumerate(path):
                ax,ay=path[max(0,j-1)]
                bx,by=path[min(j+1,len(path)-1)]
                length=math.hypot(bx-ax,by-ay) or 1
                nx,ny=(ay-by)/length,(bx-ax)/length
                swell=1+.18*math.sin(j*.22+ri)+.13*math.sin(j*.11)
                radius=width*.55*layer*swell*min(1,(j+1)/10)
                left.append((x+nx*radius,y+ny*radius))
                right.append((x-nx*radius,y-ny*radius))
            d.polygon(points(left+right[::-1]),fill=tint)
    for width,path in rivers:
        for j in range(5,len(path)-4,3):
            x,y=path[j]
            dx,dy=path[j+1][0]-x,path[j+1][1]-y
            length=math.hypot(dx,dy) or 1
            offset=rng.uniform(-.29,.29)*width
            x,y=x-dy/length*offset,y+dx/length*offset
            d.line(points([(x,y),(x+dx*.8,y+dy*.8)]),fill=rng.choice(['#a4cfc0','#86bdae','#629f99']),width=1)
    d.line(points(shore),fill="#dedab4",width=4*S)
    d.line(points(shore),fill="#8dc6b4",width=2*S)
    for y,x,kind,width,flip in sorted(decorations):
        sprite=sprites[kind]
        w=max(2,round(width*S))
        art=sprite.resize((w, max(1,round(w*sprite.height/sprite.width))),Image.Resampling.LANCZOS)
        if flip: art=ImageOps.mirror(art)
        canvas.paste(art,(round(x*S-w/2),round(y*S-art.height)),art)
    chunks=[]
    # Cull tiles together in small textures and keep the same grid for hit testing.
    for y in range(0,H,440):
        for x in range(0,W,460):
            name=f"terrain-{x//460}-{y//440}.webp"
            canvas.crop((x*S,y*S,(x+460)*S,(y+440)*S)).save(OUT/name,quality=90,method=6)
            chunks.append(dict(image=name,x=x,y=y,width=460,height=440))
    for key,(west,south,east,north) in REGIONS.items():
        a,b=geo((west,north)),geo((east,south))
        canvas.crop(tuple(round(v*S) for v in (*a,*b))).save(OUT/f"region-{key}.webp",quality=86,method=6)
    canvas.resize((920,440),Image.Resampling.LANCZOS).save(OUT/"terrain-overview.webp",quality=88)
    data=dict(width=W,height=H,tileWidth=TW,tileHeight=TH,rows=rows,names=NAMES,chunks=chunks)
    (OUT/"world-tiles.json").write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")


if __name__ == "__main__":
    bake()

