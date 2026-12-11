from pathlib import Path
import os
import re
import sys
import tempfile

import numpy as np

sys.path.insert(0, os.path.join(tempfile.gettempdir(), 'sanguo-lameenc'))
import lameenc

ROOT = Path(__file__).resolve().parents[1] / 'dist' / 'assets' / 'audio'
RATE = 32000
TAU = 2*np.pi
rng = np.random.default_rng(828)
TONES = dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)


def hz(name):
    letter, accidental, octave = re.fullmatch(r'([A-G])([#b]?)(\d)', name).groups()
    pitch = (int(octave)+1)*12 + TONES[letter] + {'#':1,'b':-1,'':0}[accidental]
    return 440*2**((pitch-69)/12)


def envelop(t, attack, release, sustain):
    return np.minimum(1,t/attack)*np.clip((sustain-t)/release,0,1)


def instrument(pitch, duration, style):
    t=np.arange(int(RATE*duration))/RATE
    f=hz(pitch)
    if style=='flute':
        vibrato=.15*np.sin(TAU*5.1*t)*np.minimum(1,t/.23)
        phi=TAU*f*t + vibrato + .24*np.exp(-12*t)
        shape=np.sin(phi)+.23*np.sin(2*phi)+.08*np.sin(3*phi)+.045*np.sin(5*phi)
        breath=rng.normal(0,.04,len(t))*np.exp(-7*t)
        return (shape+breath)*envelop(t,.048,.11,duration)*.62
    if style=='strings':
        phi=TAU*f*t+.18*np.sin(TAU*4.6*t)
        wave=sum(np.sin(phi*i)/i**1.5 for i in range(1,7))*.57
        return wave*envelop(t,.18,.24,duration)
    phi=TAU*f*t
    weights=[.78,.31,.22,.11,.075,.04]
    wave=sum(weight*np.sin((i+1)*phi*(1+i*.0006))*np.exp(-(2.6+i*.94)*t)
             for i,weight in enumerate(weights))
    return wave*np.minimum(1,t/.008)*envelop(t,.005,min(.12,duration/2),duration)


def beat_drum(name, duration):
    t=np.arange(int(RATE*duration))/RATE
    f=hz(name)
    phase=TAU*(f*t+3.3*(1-np.exp(-19*t)))
    shell=rng.normal(0,.19,len(t))*np.exp(-48*t)
    return (np.sin(phase)*np.exp(-8*t)+.3*np.sin(phase*1.65)*np.exp(-21*t)+shell)*envelop(t,.004,.06,duration)


def place(track, sound, at, loud, pan):
    position=int(at*RATE)
    samples=min(len(sound),len(track)-position)
    if samples>0:
        angle=(pan+1)*np.pi/4
        track[position:position+samples]+=sound[:samples,None]*loud*np.array([np.cos(angle),np.sin(angle)])


def write(track,path,peak,bitrate=72):
    track=track*(peak/max(.001,np.abs(track).max()))
    encoder=lameenc.Encoder()
    encoder.set_in_sample_rate(RATE)
    encoder.set_channels(track.shape[1])
    encoder.set_bit_rate(bitrate)
    encoder.set_quality(2)
    raw=np.asarray(np.clip(track,-1,1)*32767,dtype='<i2').tobytes()
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(encoder.encode(raw)+encoder.flush())
    print(path.name, f'{len(track)/RATE:.1f}s',path.stat().st_size)


def compose(name,score,harmony,tempo,mood):
    beat=60/tempo
    track=np.zeros((int((len(score)*4*beat+.85)*RATE),2),dtype='float64')
    for bar,phrase in enumerate(score):
        origin=bar*4*beat
        offset=0
        for i,(note,length) in enumerate(phrase):
            if note:
                style='strings' if mood=='battle' and bar%4<2 else 'flute'
                main=instrument(note,beat*length+.04,style)
                place(track,main,origin+offset*beat,.36 if mood=='battle' else .47,-.16)
                if mood!='battle' and i%2==0:
                    place(track,instrument(note,min(.85,beat*length+.33),'pluck'),origin+offset*beat,.22,.46)
            offset+=length
        root,fifth,upper=harmony[bar%len(harmony)]
        for time,note in [(0,root),(1,fifth),(2,upper),(3,fifth)]:
            if mood=='world' and time==1: continue
            place(track,instrument(note,beat*(2.4 if time==0 else 1.2),'pluck'),origin+time*beat,.29 if time==0 else .16,.24)
        for note in (root,fifth):
            place(track,instrument(note,beat*3.96,'strings'),origin,.125 if mood=='battle' else .075,-.4)
        if mood=='battle':
            pattern=(0,1.5,2,3.5) if bar%4!=3 else (0,.75,1.5,2.5,3,3.5)
            for n,hit in enumerate(pattern):
                place(track,beat_drum('D2' if n%2==0 else 'A2',.42),origin+hit*beat,.46 if n%2==0 else .25,(-1)**n*.28)
        elif mood=='world' and bar%2==0:
            place(track,beat_drum('A2',.55),origin+beat*2.5,.15,.35)
    dry=track.copy()
    for delay,volume in ((.112,.11),(.197,.06),(.31,.045)):
        samples=int(delay*RATE)
        track[samples:]+=dry[:-samples,::-1]*volume
    ramp=int(.12*RATE)
    track[:ramp]*=np.linspace(0,1,ramp)[:,None]
    ramp=int(.45*RATE)
    track[-ramp:]*=np.linspace(1,0,ramp)[:,None]
    write(track,ROOT/(name+'.mp3'),.72)


def phrase(notes, lengths):
    return list(zip(notes.split(),lengths))


# Folk melody from the Jiangnan tradition, rendered with new voicings and backing.
opening=phrase('E4 E4 G4 A4 C5 C5 A4',[1,.5,.5,.5,.5,.5,.5])
reply=phrase('G4 G4 A4 G4',[1,.5,.5,1])
jasmine=[opening,reply,opening,reply,
    phrase('G4 G4 G4 E4 G4',[1,1,1,.5,.5]),phrase('A4 A4 G4',[1,1,2]),
    phrase('E4 D4 E4 G4 E4 D4',[1,.5,.5,1,.5,.5]),phrase('C4 C4 D4 C4',[1,.5,.5,2]),
    phrase('E4 D4 C4 E4 D4 E4',[.5,.5,.5,.5,1.5,.5]),phrase('G4 A4 C5 G4',[1,.5,.5,2]),
    phrase('D4 E4 G4 D4 E4 C4 A3',[1,.5,.5,.5,.5,.5,.5]),phrase('G3 A3 C4',[2,1,1]),
    phrase('D4 E4 C4 D4 C4 A3',[1.5,.5,.5,.5,.5,.5]),phrase('G3',[2]),opening,reply]
world=[
    phrase('D4 A4 C5 A4',[1,1,1,1]),phrase('G4 E4 D4',[1,1,2]),
    phrase('A4 C5 D5 E5',[1,.75,.75,1.5]),phrase('D5 C5 A4',[1,1,2]),
    phrase('G4 A4 G4 E4',[.75,.75,1,1.5]),phrase('D4 E4 G4',[1,1,2]),
    phrase('C5 A4 D5',[1,1,2]),phrase('A4 G4 D4',[1,1,2]),
    phrase('C4 G4 A4 E4',[1,.75,1.25,1]),phrase('F4 G4 D4',[1,1,2]),
    phrase('D4 E4 A4 C5',[1,.75,.75,1.5]),phrase('A4 G4 D4',[1,1,2])]
battle=[
    phrase('D4 A4 C5 D5',[.75,.75,1.5,1]),phrase('F5 E5 D5 A4',[1,.5,1.5,1]),
    phrase('C5 C5 D5 A4',[.75,.75,1,1.5]),phrase('A4 C5 D5',[.75,.75,2.5]),
    phrase('G4 A4 C5 D5',[1,.5,1,1.5]),phrase('F5 D5 C5 A4',[.75,.75,1,1.5]),
    phrase('E5 F5 E5 C5',[.75,.75,1,1.5]),phrase('D5 C5 A4 D4',[.75,.75,1,1.5])]
compose('jasmine-city',jasmine,[('C3','G3','E4'),('G2','D3','G3'),('A2','E3','C4'),('G2','D3','G3')],92,'city')
compose('cloud-pass',world,[('D3','A3','E4'),('C3','G3','D4'),('G2','D3','A3'),('D3','A3','G4')],106,'world')
compose('war-drums',battle*2,[('D3','A3','D4'),('D3','A3','F4'),('C3','G3','D4'),('A2','E3','A3')],142,'battle')


def fx(name,duration,builder):
    t=np.arange(int(duration*RATE))/RATE
    signal=builder(t)
    write((signal*envelop(t,.006,.055,duration))[:,None],ROOT/(name+'.mp3'),.68,64)


def noise(t): return rng.uniform(-1,1,len(t))


fx('strike',.24,lambda t: .5*np.sin(TAU*(240*t+54*(1-np.exp(-18*t))))*np.exp(-21*t)+noise(t)*np.exp(-27*t)*.34)
fx('critical',.51,lambda t: .8*np.sin(TAU*(84*t+9*(1-np.exp(-14*t))))*np.exp(-10*t)+
    sum(np.sin(TAU*f*t)*w for f,w in ((715,.23),(1130,.17),(1803,.14)))*np.exp(-8*t)+noise(t)*np.exp(-20*t)*.49)
fx('skill-attack',.66,lambda t: np.sin(TAU*(240*t+470*t*t))*.64*np.exp(-3.4*t)+
    np.sin(TAU*(520*t+780*t*t))*.36*np.exp(-4.6*t)+noise(t)*np.exp(-6*t)*.12)
fx('skill-unit',.53,lambda t: np.sin(TAU*(218*t+5*(1-np.exp(-20*t))))*.8*np.exp(-8*t)+
    np.sin(TAU*(432*t+64*t*t))*.42*np.exp(-5*t)+noise(t)*np.exp(-13*t)*.32)
fx('skill-guard',.68,lambda t: sum(np.sin(TAU*f*t)*w for f,w in ((196,.50),(294,.37),(391,.23),(587,.18)))*np.exp(-4.9*t))
fx('victory',.78,lambda t: sum(np.where(t>=s,np.sin(TAU*f*(t-s))*np.exp(-7*np.maximum(0,t-s)),0) for s,f in [(0,392),(.14,523.25),(.27,659.26)]))

