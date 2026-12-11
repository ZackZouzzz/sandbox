"""Rebuild the bundled cut-ins. Requires Pillow, NumPy and an FFmpeg binary."""
import argparse
import json
import math
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "public/assets"
W, H, FPS, FRAMES = 768, 384, 24, 54
LOOKS = {
    "zhuge-liang": ("武侯", "#83d7c5", "quarry-field"),
    "guan-yu": ("白马", "#a9df9c", "chengdu-field"),
    "cao-cao": ("乌巢", "#d5a285", "forest-field"),
    "zhou-yu": ("赤壁", "#ffad64", "chengdu-field"),
    "lu-bu": ("常山", "#ed9cae", "quarry-field"),
    "zhang-liao": ("合肥", "#e89c5d", "chengdu-field"),
    "lu-su": ("临淮", "#d0b55d", "chengdu-field"),
    "xu-huang": ("樊城", "#77bbc7", "quarry-field"),
    "zhao-yun": ("长坂", "#a2dccd", "forest-field"),
    "taishi-ci": ("楼营", "#e3b46e", "forest-field"),
    "zhang-jiao": ("冀州", "#edca56", "quarry-field"),
    "gao-shun": ("陷阵营", "#db8d7e", "quarry-field"),
}
BEATS = json.loads((ROOT / "src/data/battle-beats.json").read_text("utf-8"))

def build_sounds(ffmpeg):
    # Short original foley cues, starting at sample zero. The same files feed both players and the film mix.
    rate = 44100
    t = np.arange(int(rate*.86))/rate
    for i, kind in enumerate(sorted(set(BEATS["sounds"].values()))):
        rng = np.random.default_rng(41+i)
        noise = rng.normal(0,1,len(t))
        air = np.convolve(noise,np.ones(12)/12,"same")
        if kind == "blade":
            signal = .7*air*np.exp(-t*15) + .23*np.sin(2*np.pi*(1210*t-340*t*t))*np.exp(-t*8)
        elif kind == "ward":
            signal = sum(np.sin(2*np.pi*f*t)*a*np.exp(-t*d) for f,a,d in [(392,.48,4),(587,.27,6),(982,.15,9)])
        elif kind == "charge":
            signal = np.zeros_like(t)
            for delay in [0,.087,.205,.328]:
                q=np.maximum(0,t-delay)
                signal+=(t>=delay)*np.exp(-q*26)*(.6*np.sin(2*np.pi*(81*q+23*q*q))+.5*air)
        elif kind == "fire":
            signal = air*(np.exp(-3.8*t)+.55*np.exp(-80*t)) + .18*np.sin(2*np.pi*(95*t-25*t*t))*np.exp(-5*t)
        elif kind == "thrust":
            signal = .68*np.sin(2*np.pi*(2080*t-3500*t*t))*np.exp(-22*t)+air*np.exp(-11*t)
        else:
            signal = .7*np.sin(2*np.pi*(92*t-38*t*t))*np.exp(-6*t)+air*np.exp(-9*t)
        signal *= np.minimum(1,t/.004)*np.minimum(1,(t[-1]-t)/.035)
        samples=np.int16(signal/np.max(np.abs(signal))*24000)
        subprocess.run([ffmpeg,"-loglevel","error","-y","-f","s16le","-ar",str(rate),"-ac","1","-i","-",
                        "-codec:a","libmp3lame","-b:a","96k",str(ART/f"audio/cast-{kind}.mp3")],
                       input=samples.astype("<i2").tobytes(),check=True)


def build(hero, ffmpeg, font_path, out):
    key = hero["asset"]
    place, color, terrain = LOOKS[key]
    name = next(skill["name"] for skill in hero["skills"] if skill.get("ultimate"))
    fonts = {size: ImageFont.truetype(font_path, size) for size in (22, 27, 60)}
    field = "hengjiang-field" if key == "zhou-yu" else terrain
    base = ImageOps.fit(Image.open(ART/f"effects/{field}.webp").convert("RGB"), (W,H))
    y,x = np.ogrid[:H,:W]
    dim = np.clip(.15+.23*(1-x/W)+.60*np.maximum(0,(y/H-.55)/.45),0, .9)
    base.paste(Image.new("RGB",(W,H),"#131c22"),(0,0),Image.fromarray(np.uint8(dim*255)))
    base = base.convert("RGBA")
    poses = [ImageOps.mirror(Image.open(ART/f"effects/{prefix}-{key}.webp").convert("RGBA")) for prefix in ("figure","cast")]
    sheet = Image.open(ART/f"effects/spell-{key}.webp").convert("RGBA")
    cw,ch = sheet.width//4,sheet.height//2
    cells = [sheet.crop((i%4*cw,i//4*ch,(i%4+1)*cw,(i//4+1)*ch)) for i in range(8)]
    release_frame=round(FRAMES*BEATS["release"])
    delay_ms=round(1000*release_frame/FPS)
    sound=ART/("audio/cast-"+BEATS["sounds"][key]+".mp3")
    args=[ffmpeg,"-hide_banner","-loglevel","error","-y","-f","rawvideo","-pixel_format","rgb24",
          "-video_size",f"{W}x{H}","-framerate",str(FPS),"-i","-","-i",str(sound),"-af",f"adelay={delay_ms},apad","-t",str(FRAMES/FPS),
          "-c:a","aac","-b:a","96k","-c:v","libx264",
          "-threads","2","-crf","22","-preset","fast","-pix_fmt","yuv420p","-movflags","+faststart",str(out/f"{key}.mp4")]
    with subprocess.Popen(args,stdin=subprocess.PIPE) as proc:
        for frame in range(FRAMES):
            t=frame/(FRAMES-1)
            canvas=base.copy()
            release=float(frame>=release_frame)
            swing=min(1,max(0,(frame-release_frame)/(FRAMES*.45)))
            lunge=math.sin(math.pi*swing)
            for pose,opacity in zip(poses,[1-release,release]):
                if opacity<=0:continue
                height=round(H*(.90+.035*t))
                art=pose.resize((round(pose.width*height/pose.height),height),Image.Resampling.BICUBIC)
                if opacity<1:art.putalpha(art.getchannel("A").point(lambda a:round(a*opacity)))
                canvas.alpha_composite(art,(round(586-22*lunge-art.width/2),H-height+6))
            beat=(frame/release_frame) if frame<release_frame else min(7,3+5*(frame-release_frame)/(FRAMES-release_frame))
            first=int(beat)
            # Interpolate premultiplied pixels so fading strokes retain their light edges.
            fx=Image.blend(cells[first].convert("RGBa"),cells[min(7,first+1)].convert("RGBa"),beat-first).convert("RGBA")
            fx=ImageOps.mirror(fx).resize((424,212),Image.Resampling.BICUBIC)
            canvas.alpha_composite(fx,(round(204-154*min(1,swing*1.7)),47))
            d=ImageDraw.Draw(canvas)
            d.rounded_rectangle((30,25,62,59),radius=3,fill="#864637",outline="#e3ba80")
            d.text((34,26),hero["faction"],font=fonts[22],fill="#fff1d2")
            d.text((73,25),hero["name"],font=fonts[27],fill="#fff4d8",stroke_width=1,stroke_fill="#38342e")
            d.line((32,262,277,262),fill=color,width=2)
            d.text((29,264),name,font=fonts[60],fill="#fff0c9",stroke_width=1,stroke_fill="#493626")
            d.text((35,340),place+"  ·  "+hero["style"],font=fonts[22],fill="#e0ca9e")
            rgb=canvas.convert("RGB")
            if frame==28:rgb.save(out/f"{key}.webp",quality=88)
            proc.stdin.write(rgb.tobytes())
        proc.stdin.close()
        if proc.wait():raise RuntimeError("FFmpeg failed for "+key)


if __name__ == "__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument("--ffmpeg",default="ffmpeg")
    cli.add_argument("--font",required=True,help="CJK font file for the title cards")
    cli.add_argument("--grade",choices=["精英","名将"],help="Only rebuild this grade")
    opts=cli.parse_args()
    folder=ART/"ultimates"
    folder.mkdir(exist_ok=True)
    build_sounds(opts.ffmpeg)
    for officer in json.loads((ROOT/"src/data/officers.json").read_text("utf-8")):
        if officer["asset"] in LOOKS and (not opts.grade or officer["grade"]==opts.grade):build(officer,opts.ffmpeg,opts.font,folder)

