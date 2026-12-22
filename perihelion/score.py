# Perihelion original recordings. Deterministic stereo synthesis, no sample library.
import numpy as np, subprocess, json, base64, functools
from pathlib import Path
out=Path(__file__).resolve().parent
sr=44100
pi=np.pi
sin=np.sin
def clock(s):return np.arange(round(sr*s))/sr
def hz(n):return 440*2**((n-69)/12)
def render(name,bpm,second):
 rng=np.random.default_rng(502+second)
 beat=60/bpm
 bars=64
 length=round((beat*bars*4+1.8)*sr)
 drums,synth,echo=(np.zeros((length,2),'f') for i in range(3))
 def add(ch,at,wav,vol=1,pan=0):
  offset=round(at*beat*sr)
  n=min(len(wav),length-offset)
  if n<=0:return
  for j,balance in enumerate([1-pan,1+pan]):ch[offset:offset+n,j]+=wav[:n]*(vol*balance**.5)
 def noise(x):return rng.standard_normal(len(x))
 def bright(x):return np.diff(noise(x),prepend=0)*.65
 def tail(t,k):return np.exp(-k*t)
 t=clock(.48)
 kick=np.tanh(1.7*sin(2*pi*((47+6*second)*t+3*(1-tail(t,39))+1.5*(1-tail(t,280))))*tail(t,8.8)+.35*noise(t)*tail(t,280))*np.minimum(1,t*1700)
 snare=(sin(2*pi*(186*t+1.8*(1-tail(t,86))))*.73*tail(t,22)+noise(t)*.51*tail(t,15)+bright(t)*.24*tail(t,9))
 for k in [0,.012,.021]:
  snare+=noise(t)*.23*tail(abs(t-k),130)
 hat=bright(t)*tail(t,64)
 openhat=bright(t)*tail(t,19)
 crash=bright(clock(1.9))*tail(clock(1.9),2.75)
 @functools.lru_cache(None)
 def voice(part,n,d):
  dur=beat*d
  t=clock(dur+.085)
  f=hz(n)
  ph=2*pi*f*t
  envelope=np.minimum(1,t/.004)*np.clip(1-(t-dur)/.08,0,1)**2
  if part=='bass':
   w=sin(ph)+.31*sin(2*ph)+.21*sin(3*ph+.36*sin(ph*.01))
   return np.tanh(1.4*w+.20*sin(4*ph+.1)*tail(t,7))*envelope*(.65+.35*tail(t,18))
  if part=='keys':
   w=sum(sin(k*ph+k*.003*sin(6*t))*tail(t,k*2)/k for k in range(1,8))
   return w*envelope
  if part=='arp':
   return sin(ph+2.35*sin(ph*2)*tail(t,19))*envelope*tail(t,8)
  if part=='lead':
   vib=.17*sin(2*pi*5.7*t)*np.minimum(1,t*4)
   w=sum(sin(k*(ph+vib)+k*.3*sin(2*pi*1.8*t))*tail(t,k*.65)/k for k in range(1,8))
   return (.53*w+.31*sin(ph*.995+vib)+.28*sin(ph*1.005+vib)+.19*sin(2*ph+vib))*envelope
  w=sin(ph+sin(2*ph)*(.4+1.8*tail(t,16)))+.35*sin(1.005*ph)
  return np.tanh(w*1.5)*envelope*(.4+.6*tail(t,10))
 def note(part,at,n,d,v,p=0,send=0):
  w=voice(part,n,d)
  add(synth,at,w,v,p)
  if send:add(echo,at,w,v*send,p)
 # F sharp minor four-on-the-floor / D minor breakbeat
 changes=[(30,3),(26,4),(33,4),(28,4)] if not second else [(26,3),(29,4),(24,4),(31,3),(26,3),(22,4),(24,4),(33,3)]
 hook1=[[(0,12,.65),(.75,19,.2),(1,21,.4),(1.75,19,.45),(2.5,15,.7),(3.5,14,.4)],[(0,12,.7),(1,7,.4),(1.5,12,.4),(2,14,.68),(2.75,15,1)],[(0,19,.7),(.75,21,.45),(1.5,24,1.1),(2.75,22,.4),(3.25,21,.52)],[(0,19,.8),(1,14,.72),(2,12,1.15),(3.5,7,.35)]]
 hook2=[[(0,12,.33),(.5,15,.33),(.875,19,.76),(2,12,.28),(2.5,22,.45),(3.25,19,.43)],[(.25,17,.58),(1,15,.42),(1.75,12,.58),(2.5,10,1)],[(0,10,.45),(.75,14,.43),(1.5,17,.54),(2.25,22,.63),(3,24,.65)],[(0,19,1.2),(1.5,17,.42),(2,15,.38),(2.75,14,.44),(3.5,10,.38)]]
 for bar in range(bars):
  at=bar*4;section=bar//8;i=bar%8
  root,third=changes[bar%len(changes)]
  if section in (3,6) and not second:root,third=changes[(bar+2)%4]
  bridge=section==4 and i<4
  fill=i==7
  if i==0:add(drums,at,crash,.095,.24)
  if not bridge:
   for a in ([0,1.75,2.5] if i%2==0 else [0,.75,2.5,3.75]) if second else [0,1,2,3]:
    if not(fill and a>2.6):add(drums,at+a,kick,.85)
   for a in [1,3]:
    add(drums,at+a,snare,.54 if second else .43)
    if second:add(drums,at+a-.25,snare,.088,.23)
   for a in range(16):
    if a%2==0 or second or section in (2,5,6):
     op=a%4==2
     add(drums,at+.25*a+.015*(a%2),openhat if op else hat,(.102 if op else .045)*rng.uniform(.74,1.2),.35 if op else -.38)
  if fill or (section==4 and i>=4):
   for a in range(8 if fill else 4):
    add(drums,at+3+a/(8 if fill else 4),snare,.055+.035*a,(a-3)/6)
  if i==6:
   t=clock(beat*8)
   add(drums,at,(bright(t)*.094+.061*sin(2*pi*(135*t+145*t*t)))*(t/t[-1])**3)
  if not bridge:
   seq=[(0,0,.58),(.75,0,.36),(1.5,12,.16),(1.75,0,.52),(2.5,0,.38),(3.25,7,.18),(3.5,12,.3)] if second else [(j+.25,0 if j<3 or i%2 else 7,.22) for j in range(4)]+[(j+.5,0,.40) for j in range(4)]
   for off,n,d in seq:
    if not (fill and off>3):note('bass',at+off,root+n,d,.42)
  for j,n in enumerate([0,third,7,14]):
   for off in ([0,2.5] if second else [.5,1.5,2.5,3.5]):
    note('keys',at+off,root+24+n,.69 if second else .32,.092,(-1)**j*.53,.24)
  motif=[0,7,12,third,14,12,7,third] if not second else [12,7,third,0,14,7,12,19]
  for j in range(16):
   if (j%2==1 and section in (1,3,6,7)) or (bridge and j%4==3):continue
   note('arp',at+.25*j,root+24+motif[j%8],.16,.074 if not bridge else .14,.62*sin(.71*j+bar),.45)
  if section in (1,2,5,7) or section==4 and i>=4:
   for off,n,d in (hook2 if second else hook1)[bar%4]:
    if i>=4 and n==12 and section in (2,7):n+=12
    note('pluck' if second else 'lead',at+off,(50 if second else 54)+n,d,.226,.07,.52)
    if section in (2,7):note('lead',at+off,(38 if second else 42)+n,d,.107,-.31,.28)
  elif section in (0,3,6) and (i%2 or section==6):
   for k,n in enumerate([12,19,24,22 if second else 21]):note('pluck',at+[0,.75,1.5,2.75][k],root+12+n,.39,.136,-.18,.44)
 for i,g in enumerate([.62,.34,.21,.12,.071,.042]):
  skip=round(sr*beat*.75*(i+1))
  synth[skip:]+=echo[:-skip,::(-1 if not i%2 else 1)]*g
 t=np.arange(length)/sr
 synth*=np.minimum(1,.44+4.3*(t/beat%1))[:,None]
 mix=np.tanh(1.06*(drums+synth))
 mix*=.135/np.sqrt((mix**2).mean())
 mix*=np.minimum(1,(t[-1]-t)*.64)[:,None]
 subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','-','-c:a','aac','-b:a','160k',str(out/(name+'.m4a'))],input=mix.tobytes(),check=True)
 mono=mix.mean(axis=1)
 frames=np.lib.stride_tricks.sliding_window_view(mono,4096)[::round(sr/24)]
 bins=np.abs(np.fft.rfft(frames*np.hanning(4096),axis=1))
 edges=np.rint(np.geomspace(3,1540,33)).astype(int)
 freq=np.array([bins[:,a:max(a+1,b)].max(axis=1) for a,b in zip(edges,edges[1:])]).T
 def pack(x):
  return base64.b64encode(np.clip(x*255,0,255).astype('u1').tobytes()).decode()
 norm=freq/(np.percentile(freq,97,axis=0)+.0001)
 flux=np.maximum(0,np.diff(norm,axis=0,prepend=0)).mean(axis=1)
 power=np.sqrt((frames**2).mean(axis=1))
 data=dict(fps=sr/round(sr/24),bands=pack(norm**.72),rms=pack(power/.21),flux=pack(flux/np.percentile(flux,98)),phrases=[dict(time=0,motion=1)])
 (out/(name+'-data.js')).write_text('export default '+json.dumps(data)+'\n')
 print(name,t[-1],mix.max(),flush=True)
render('afterburn',142,False)
render('icebreaker',166,True)
