"""Pélagos • original 18-second cue. Run with Python 3, numpy, scipy.
Six bars in D major at 80 bpm. All audio synthesized, no samples.
"""
from pathlib import Path
import numpy as np
from scipy import signal
from scipy.io.wavfile import write
R = 48000
T = 18
n = R * T
tau = np.pi*2
rng = np.random.default_rng(7451)
uniform = rng.uniform
sine = np.sin
def timeline(d):
    return np.arange(int(d*R))/R
full = timeline(T)
piano, pad, bass, sea, wet = [np.zeros((n, 2)) for _ in range(5)]
def put(target, start, mono, pan=0):
    i = round(start*R)
    m = mono[max(-i,0):min(n-i,len(mono))]
    i = max(i,0)
    target[i:i+len(m),0] += m*np.sqrt(1-pan)
    target[i:i+len(m),1] += m*np.sqrt(1+pan)
def noise(t, lo, hi):
    u = band(rng.normal(size=len(t)), lo, hi)
    return u/np.std(u)
def band(samples, lo, hi):
    return signal.sosfilt(signal.butter(2,[lo,hi],'bandpass',fs=R,output='sos'),samples,axis=0)
def freq(midi):
    return 440*2**((midi-69)/12)
def rise(x):
    return (1-np.cos(np.pi*np.clip(x,0,1)))/2
def note(midi, start, v=1, pan=0, bell=False):
    f = freq(midi)
    t = timeline(5.2)
    phase = tau*f*(t+.000015*(1-np.exp(-75*t)))
    u = 0*t
    # Felt mallets on slightly inharmonic, sympathetic paired strings.
    spec = [(1,1,1.19),(2.001,.39,.68),(3.005,.20,.43),(4.01,.07,.45),(5.03,.024,.18)]
    if bell:
        spec = [(1,1,.91),(2.003,.24,.68),(4.106,.11,.21),(6.62,.043,.15)]
    for partial,wt,decay in spec:
        p = partial*phase
        u += wt*(sine(p)+.49*sine(p*1.00107+.58))*np.exp(-t/decay)
    u *= (1-np.exp(-t/.0054))*v*.097
    u += noise(t,320,3500)*.007*np.exp(-t/.026)*v*rise(t/.004)
    put(piano, start, u, pan)
    put(piano, start+.011, u*.26, -pan)
    put(wet, start+.5625,u*.27,.55)
    put(wet, start+1.125,u*.11,-.54)
def string(midi, start, d, strength):
    f = freq(midi)
    t = timeline(d+1.5)
    amp = rise(t/.8)*rise((d+1.43-t)/1.92)
    for detune, pan in [(-.0027,-.63),(.0006,.08),(.0032,.67)]:
        phase = tau*f*(1+detune)*t+uniform(0,tau)+.085*sine(tau*t*uniform(3.2,4.1))
        phase += .3*sine(t*4.8+uniform(0,tau))
        tone = sine(phase)+.39*sine(2*phase)+.17*sine(3*phase)+.082*sine(4*phase)+.04*sine(5*phase)
        put(pad, start, tone*amp*.031*strength, pan)
def swell(midi,start,d,v):
    t = timeline(d+.6)
    p = tau*freq(midi)*t
    env = rise(t/.22)*rise((d+.56-t)/.91)
    put(bass,start,(sine(p)+.38*sine(2*p)+.14*sine(3*p))*env*v*.165)
    # Muted sub impact.
    put(bass,start,.084*v*(sine(tau*47*t+5.7*(1-np.exp(-t*48))))*np.exp(-t/.35)*rise(t/.021))
chords = [
    (0,3,38,[50,57,61,64,66],.82),
    (3,3,33,[52,57,61,64,71],.89),
    (6,3,35,[54,57,62,66,73],1),
    (9,3,31,[50,55,59,62,69],1.21),
    (12,1.5,30,[50,57,62,66,69],.93),
    (13.5,1.5,33,[52,57,62,64,71],.96),
    (15,2.4,38,[54,57,59,64,69],.8),
]
for at,d,root,midis,v in chords:
    swell(root,at,d,v)
    for j,key in enumerate(midis):
        string(key,at-.35+j*.024,d,v*(1-j*.07))
        note(key, at+.05*j, .42*v*(1-j*.12), (j-2)*.24)
    if d==3:
        for i,k in enumerate([0,2,4,3,1,2,3,1]):
            note(midis[k]+12,at+i*.375,.17*v*(1-.05*i),sine(i*1.21)*.72,True)
for at,key,v in [
    (.17,78,.97),(.92,76,.8),(1.295,74,.68),(2.045,69,.65),(2.61,71,.34),
    (3.17,73,.92),(3.92,76,.88),(5.045,69,.53),(5.42,73,.55),
    (6.17,74,1),(6.92,78,.86),(7.295,81,.87),(8.42,83,.76),
    (9.17,81,.98),(9.92,78,.83),(10.295,74,.77),(11.045,71,.69),(11.42,69,.55),
    (12.17,74,.83),(12.92,78,.7),(13.67,76,.89),(14.42,69,.56),
    (15.17,74,.92),(15.55,81,.44),(15.92,86,.32)
]:
    note(key,at,v,(key-74)*.022)
    if v>=.8:
        note(key+12,at+.025,v*.144,-.31,True)
# Water column, current, and air.
for pan in [-.82,.82]:
    put(sea,0,noise(full,40,360)*.014*(.8+.2*sine(full*3)),pan)
    put(sea,0,noise(full,400,3200)*.00165,pan)
    for time in [.23,2.91,5.91,8.91,11.91,14.91]:
        t = timeline(2.5)
        env = rise(t/1.26)*np.exp(-np.maximum(t-1.26,0)*4.5)
        put(sea,time-1.26,(noise(t,100,820)*.017+noise(t,770,4000)*.004)*env,pan)
# Resonance of ascending bubble clouds, with a nonlinear upward chirp.
for center,count in [(.22,64),(3.25,17),(6.1,29),(9.5,18),(11.9,24),(15.6,20)]:
    for j in range(count):
        f = np.exp(uniform(np.log(280),np.log(3100)))
        t = timeline(.18)
        p = tau*f*(t+.006*(np.exp(-t*38)-1))
        env = rise(t/.0018)*np.exp(-t*f**.53*1.62)
        put(sea,center+abs(rng.normal(0,.42)),.012*uniform(.42,1.3)*sine(p)*env,uniform(-.88,.88))
# A pair of distant calls; harmonic centres follow the score.
for at,key,pan,d in [(.41,69,-.47,2.44),(6.36,74,.39,2.42),(12.1,69,-.4,2.18)]:
    t = timeline(d)
    f = freq(key)*(.945+.055*rise(t/.82)-.105*rise((t-d*.57)/(d*.43))+.0015*sine(t*23))
    p = np.cumsum(tau*f/R)
    sound = (sine(p)+.22*sine(2*p+.6)+.056*sine(3*p))*np.sin(t*np.pi/d)**1.5
    put(sea,at,sound*.019,pan)
    put(wet,at+.47,sound*.016,-pan)
# Stereo late reflections with a diffuse, dark tail.
for ch in range(2):
    t = timeline(4.5)
    impulse = noise(t,180,5200)*rise(t/.054)*np.exp(-t/.72)
    impulse = impulse/np.linalg.norm(impulse)
    source = (.55*piano+.35*pad+.6*sea+wet)[:,ch]
    wet[:,ch] += signal.fftconvolve(source,impulse)[:n]*.56
mix = piano+pad+bass+sea+wet
mix = band(mix,31,15200)
mix = np.tanh(mix*.85)
mix *= (rise(full/.113)*rise((T-full)/2.02))[:,None]
mix = mix*.675/np.max(abs(mix))
write(Path(__file__).with_suffix('.wav'), R, (mix*32767).astype('<i2'))
