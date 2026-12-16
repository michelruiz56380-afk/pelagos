"""Sound design for Pélagos. Run alongside soundtrack.wav, with NumPy, SciPy and ffmpeg."""
import subprocess
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io.wavfile import read, write
root = Path(__file__).parent
r, song = read(root/'soundtrack.wav')
song = song/32768.
fx = np.zeros_like(song)
rng = np.random.default_rng(815)
sin, pi = np.sin, np.pi
def seconds(d): return np.arange(round(r*d))/r
def ease(t): return (1-np.cos(pi*np.clip(t,0,1)))/2
def noise(t,lo,hi):
    filt = signal.butter(2,[lo,hi],'bandpass',fs=r,output='sos')
    v = signal.sosfilt(filt, rng.normal(size=len(t)))
    return v/np.std(v)
def add(at,y,pan=0):
    i = round(at*r)
    v = y[max(0,-i):min(len(fx)-i,len(y))]
    fx[max(0,i):max(0,i)+len(v)] += v[:,None]*np.sqrt([1-pan,1+pan])
# Shutter blades, latch, spring return and room reflections.
click = np.zeros(int(.42*r))
for when, f, gain, decay in [(0,780,1,.014),(.009,1480,.43,.009),(.021,522,.35,.013),
                               (.061,1020,.81,.015),(.069,700,.62,.012),(.087,310,.36,.014),(.107,285,.22,.009)]:
    t = seconds(.16)
    p = 2*pi*t*f
    v = (.73*noise(t,2200,11500)+noise(t,f*.72,f*1.41)+.7*sin(p)+.37*sin(p*2.39))
    v *= ease(t/.00045)*np.exp(-t/decay)*gain
    i = round(when*r)
    click[i:i+len(t)] += v
t=seconds(.19)
click[:len(t)] += noise(t,1550,7400)*.144*ease(t/.029)*np.exp(-t/.093)
for delay in [.024,.053,.092]:
    i=round(delay*r)
    click[i:] += .085*click[:-i]
click = np.tanh(click*.51)*.82
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(r),'-ac','1','-i','pipe:0',
                '-b:a','112k',str(root/'assets/click.mp3')],input=click.astype('<f4').tobytes(),check=True)
for at in [2.98,11.99]:
    add(at-.014,click*.47)
    add(at+.056,click*.043,-.66)
    add(at+.092,click*.024,.77)
# Stereo washes with asymmetric air tails.
def sweep(at,length,gain,depth):
    t = seconds(2.2*length)
    for pan in [-.84,.84]:
        q = t/length
        amp = ease(q)*np.exp(-np.maximum(q-1,0)*5)
        air = noise(t,460,5400)*.39*ease((q-.51)*2)+noise(t,80,540)*.81
        add(at-length+pan*.019, gain*amp*air,pan)
    p = 2*pi*np.cumsum(55+127*np.exp(-((q-.74)/.26)**2))/r
    add(at-length, sin(p)*amp*depth*gain)
for timing in [(.012,.29,.037,1.3),(2.93,.36,.024,1.27),(4.5,.28,.022,.8),
               (6,.67,.053,1.03),(9,.55,.036,1.32),(11.95,.36,.025,1.27),
               (12.74,.19,.011,.64),(13.49,.22,.011,.64),(15,.93,.042,.98)]:
    sweep(*timing)
# Exhalation as we enter the ocean, bubbles rising toward stereo edges.
for at,count,amp in [(0,55,.016),(5.904,210,.026),(9.025,29,.018),(15.1,19,.011)]:
    for i in range(count):
        d = abs(rng.normal(0,.35))
        t=seconds(.198)
        f = np.exp(rng.uniform(np.log(225),np.log(2100)))
        v = sin(2*pi*f*(t+.0047*(np.exp(-t*49)-1)))
        add(at+d,v*ease(t/.0014)*np.exp(-t*f**.53*1.87)*amp*np.exp(-1.6*d),rng.uniform(-.94,.94))
# Soft interface ticks and harmonic shimmers.
def chime(at,key,amp,duration,pan):
    t=seconds(2.65*duration)
    p=2*pi*440*2**((key-69)/12)*t
    v = (sin(p)+.38*sin(p*1.002)+.22*sin(p*2.005)+.082*sin(p*3.012))
    v *= amp*ease(t/.004)*np.exp(-t/duration)*ease((2.65*duration-t)/.11)
    add(at,v,pan)
    add(at+.1875,v*.28,-pan)
    add(at+.375,v*.13,pan)
for at,key,pan in [(4.5,88,0),(12.75,86,-.38),(13.50,88,.38)]:
    add(at,click*.135,pan)
    chime(at,key,.048,.083,pan)
for at,key,amp,pan in [(15,74,.07,-.04),(15.059,81,.041,-.34),(15.118,86,.034,.41),(15.186,90,.024,-.15)]:
    chime(at,key,amp,.64,pan)
# Logo accent tuned to D.
t = seconds(2.35)
p = 2*pi*36.708*t+12*(1-np.exp(-43*t))
add(14.989,(sin(p)+.56*sin(2*p)+.24*sin(3*p))*ease(t/.013)*np.exp(-t/.47)*.163)
add(14.987,noise(t,180,1670)*.036*ease(t/.007)*np.exp(-t/.087))
t = seconds(18)
fx *= (ease(t/.009)*ease((18-t)/.79))[:,None]
mix = song+fx
peak = np.max(np.abs(mix))
mix *= min(1.05,.843/peak)
write(root/'mix.wav',r,(mix*32767).astype('<i2'))
print('Peak before mastering:',peak)
