# Small helper: notes in beats -> two soundfont stems -> hall reverb -> mastered stereo wav.
import numpy as np, mido, subprocess, os, sys
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile
SR=48000
MS='/usr/share/sounds/sf3/MuseScore_General_Full.sf3'; FL='/usr/share/sounds/sf2/FluidR3_GM.sf2'
N={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def m(n):
    if isinstance(n,(int,np.integer)): return int(n)
    k=N[n[0]]; i=1
    while n[i] in '#b': k+=1 if n[i]=='#' else -1; i+=1
    return k+12*(int(n[i:])+1)
class Song:
    def __init__(s,spb,seed=1): s.spb=spb; s.tr={}; s.r=np.random.default_rng(seed)
    def track(s,name,prog,db=-24,pan=0,wet=.3,sf=MS,bank=0,lp=None): s.tr[name]=dict(prog=prog,db=db,vol=1,pan=pan,wet=wet,sf=sf,bank=bank,lp=lp,ev=[],cc=[]); return name
    def n(s,tr,t,note,dur,vel=80,hum=1,lay=0):
        T=t*s.spb+(s.r.normal(0,.006)*hum if hum else 0)+lay; v=int(np.clip(vel+s.r.normal(0,3)*hum,8,125)); s.tr[tr]['ev'].append((max(0,T),m(note),max(.05,dur*s.spb),v))
    def swell(s,tr,pts): # (beat, 0..1) expression curve
        P=[(a*s.spb,b) for a,b in pts]
        for (a,x),(b,y) in zip(P,P[1:]):
            k=max(1,int((b-a)/.08))
            for i in range(k): s.tr[tr]['cc'].append((a+(b-a)*i/k,int(np.clip(127*(x+(y-x)*i/k),0,127))))
    def stem(s,name,L):
        T=s.tr[name]; mid=mido.MidiFile(ticks_per_beat=960); t=mido.MidiTrack(); mid.tracks.append(t); drum=T['prog']=='drum'; ch=9 if drum else 0; E=[]
        for a,n,d,v in T['ev']: E+= [(a,2,mido.Message('note_on',note=n,velocity=v,channel=ch)),(a+d,1,mido.Message('note_off',note=n,velocity=0,channel=ch))]
        for a,v in T['cc']: E.append((a,0,mido.Message('control_change',control=11,value=v,channel=ch)))
        t.append(mido.MetaMessage('set_tempo',tempo=500000))
        if not drum: t.append(mido.Message('control_change',control=0,value=T['bank'],channel=ch)); t.append(mido.Message('program_change',program=T['prog'],channel=ch))
        E.sort(key=lambda e:(e[0],e[1])); last=0
        for a,_,msg in E: k=int(round(a*1920)); t.append(msg.copy(time=k-last)); last=k
        import hashlib; key=hashlib.md5(repr([(str(z[2]),z[0]) for z in E]+[T['prog'],T['bank'],T['sf']]).encode()).hexdigest(); f='/tmp/stem_'+key
        if not os.path.exists(f+'.npy'):
            mid.save(f+'.mid'); subprocess.run(['fluidsynth','-ni','-q','-R','0','-C','0','-g','1.0','-r',str(SR),'-F',f+'.wav',T['sf'],f+'.mid'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            r,x=wavfile.read(f+'.wav'); os.remove(f+'.mid'); os.remove(f+'.wav'); np.save(f+'.npy',(x.astype(np.float32)/32768))
        x=np.load(f+'.npy').astype(np.float64)
        y=np.zeros((L,2)); k=min(L,len(x)); y[:k]=x[:k]
        fr=np.sqrt((y[:L//2400*2400].mean(1).reshape(-1,2400)**2).mean(1)); act=fr[fr>fr.max()*.12]; y*=10**(T['db']/20)/(np.sqrt((act**2).mean())+1e-9)
        if T['lp']: y=sosfilt(butter(2,T['lp'],'low',fs=SR,output='sos'),y,axis=0)
        mono=y.mean(1); p=T['pan']; w=.55; L_=(y[:,0]*w+mono*(1-w)); R_=(y[:,1]*w+mono*(1-w)); a=(p+1)*np.pi/4
        return np.stack([L_*np.cos(a),R_*np.sin(a)],1)*1.414*T['vol']
def hall(dur=3.4,pre=.024,seed=5,dark=5200):
    r=np.random.default_rng(seed); n=int(dur*SR); t=np.arange(n)/SR; out=np.zeros((n+int(pre*SR),2))
    for ch in range(2):
        x=r.normal(0,1,n); lo=sosfilt(butter(2,[180,dark*.45],'band',fs=SR,output='sos'),x)*10**(-3*t/dur); hi=sosfilt(butter(2,[dark*.45,dark*1.7],'band',fs=SR,output='sos'),x)*10**(-3*t/(dur*.5)); y=lo+hi*.7; y*=np.minimum(1,t/.018)
        for k in range(9): d=int((.008+.055*r.random())*SR); y[d]+=r.choice([-1,1])*9*.8**k
        out[int(pre*SR):,ch]=y
    return out/np.sqrt((out**2).sum(0)).mean()
def mix(song,total,out,wetgain=1.0,lufs=-15.5,fade_in=.05,fade_out=2.5):
    L=int((total+4)*SR); dry=np.zeros((L,2)); send=np.zeros((L,2))
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(3) as ex: S=dict(zip(song.tr,ex.map(lambda k:song.stem(k,L),song.tr)))
    for k,x in S.items(): dry+=x; send+=x*song.tr[k]['wet']; print(f"{k:10s} rms {20*np.log10(np.sqrt((x**2).mean())+1e-9):6.1f} dB  peak {abs(x).max():.2f}")
    h=hall(); wet=np.stack([fftconvolve(send[:,c],h[:,c])[:L] for c in range(2)],1); x=dry+wet*wetgain
    x=sosfilt(butter(2,32,'high',fs=SR,output='sos'),x,axis=0); k=int(total*SR); x=x[:k]
    env=np.ones(k); a=int(fade_in*SR); b=int(fade_out*SR); env[:a]=np.linspace(0,1,a); env[-b:]*=np.cos(np.linspace(0,np.pi/2,b))**1.4; x*=env[:,None]
    x/=abs(x).max()*1.05; wavfile.write(f'/tmp/pre_{os.getpid()}.wav',SR,(x*32000).astype(np.int16))
    # gentle glue, then two-pass loudness with a true-peak ceiling
    import json,re
    flt='acompressor=threshold=-20dB:ratio=1.8:attack=30:release=350:makeup=1'
    j=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',f'/tmp/pre_{os.getpid()}.wav','-af',flt+f',loudnorm=I={lufs}:TP=-1.5:LRA=14:print_format=json','-f','null','-'],capture_output=True,text=True).stderr; q=json.loads(j[j.rindex('{'):j.rindex('}')+1])
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'/tmp/pre_{os.getpid()}.wav','-af',flt+f",loudnorm=I={lufs}:TP=-1.5:LRA=14:measured_I={q['input_i']}:measured_TP={q['input_tp']}:measured_LRA={q['input_lra']}:measured_thresh={q['input_thresh']}:offset={q['target_offset']}:linear=true",'-ar','48000',out],check=True); print('in',q['input_i'],'LUFS lra',q['input_lra'],'->',out)
