# "Noche de paz" (Franz Xaver Gruber, 1818, public domain), arranged for the interiors film.
# 3/4, crotchet = 80. Long version: small verse, middle verse, interlude, full verse; seven bars (15.75 s) for each city. B flat major.
from synth import *
s=Song(.75,seed=3); IN=6 # two bars in, in beats
P=lambda deg:deg # notes written in C, sounded a tone lower
T=-2
mel=[('G4',1.5),('A4',.5),('G4',1),('E4',3),('G4',1.5),('A4',.5),('G4',1),('E4',3), ('D5',2),('D5',1),('B4',3),('C5',2),('C5',1),('G4',3),
 ('A4',2),('A4',1),('C5',1.5),('B4',.5),('A4',1),('G4',1.5),('A4',.5),('G4',1),('E4',3), ('A4',2),('A4',1),('C5',1.5),('B4',.5),('A4',1),('G4',1.5),('A4',.5),('G4',1),('E4',3),
 ('D5',2),('D5',1),('F5',1.5),('D5',.5),('B4',1),('C5',3),('E5',3), ('C5',1),('G4',1),('E4',1),('G4',1.5),('F4',.5),('D4',1),('C4',5.6),(None,.4)]
assert abs(sum(d for _,d in mel)-72)<1e-6, sum(d for _,d in mel)
low=[('E4',3),('C4',3),('E4',3),('C4',3),('F4',3),('F4',3),('E4',3),('E4',3),('F4',3),('F4',3),('E4',3),('C4',3),('F4',3),('F4',3),('E4',3),('C4',3),('F4',3),('G4',3),('E4',3),('G4',3),('E4',3),('D4',3),('C4',6)]
ch1=['C','C','C','C','G7','G7','C','C7','F','F','C','C','F','F','C','C','G7','G7','C','Am','C','G7','C','C']
ch2=['C','Am','C','Em','Dm7','G7','C','C7','F','F','Em','Am','F','Dm7','C','E7','Dm7','G7','Am','F#d','C','G7','C','C']
V={'C':('C2',['G3','C4','E4']),'C7':('E2',['G3','Bb3','C4']),'G7':('G1',['F3','B3','D4']),'F':('F2',['F3','A3','C4']),'Am':('A1',['E3','A3','C4']),'Em':('E2',['G3','B3','E4']),'Dm7':('D2',['F3','A3','C4']),'E7':('E2',['G#3','B3','D4']),'F#d':('F#2',['A3','C4','E4'])}
box=s.track('box',10,-21,.12,.45); cel=s.track('celesta',8,-24,-.18,.42); st=s.track('strings',49,-23,0,.45,lp=7000); lowst=s.track('cello',42,-26,.2,.35); gt=s.track('guitar',24,-22.5,-.28,.26); hp=s.track('harp',46,-26,.32,.35); ooh=s.track('choir',52,-27,0,.6,lp=5200); fl=s.track('flute',73,-24.5,.12,.42); gl=s.track('glock',9,-31,.38,.5); tb=s.track('bells',14,-31,-.3,.6); pz=s.track('bass',32,-25,0,.10); pc=s.track('perc','drum',-37,.2,.35)
def melody(tr,t0,up,vel,leg=1.0,bars=(0,24),orn=0):
    t=0
    for n,d in mel:
        if n and bars[0]*3<=t<bars[1]*3:
            a=vel+(5 if t%3==0 else 0)+(6 if n in('F5','E5') else 0); s.n(tr,t0+t,m(n)+T+up,d*leg,a)
        t+=d
def harmony(tr,t0,up,vel,bars):
    t=0
    for n,d in low:
        if bars[0]*3<=t<bars[1]*3: s.n(tr,t0+t,m(n)+T+up,d*.98,vel)
        t+=d
def pads(t0,ch,vel,bars,tr=st,up=0):
    for b in range(*bars):
        bass,v=V[ch[b]]
        for k in v: s.n(tr,t0+b*3,m(k)+T+up,3.12,vel)
def arp(tr,t0,ch,vel,bars,up=0):
    for b in range(*bars):
        bass,v=V[ch[b]]; seq=[m(bass)+12,m(v[0]),m(v[1]),m(v[2]),m(v[1]),m(v[0])]
        for i,k in enumerate(seq): s.n(tr,t0+b*3+i*.5,k+T+up,1.6 if i==0 else 1.1,vel+(9 if i==0 else 0)-(3 if i%2 else 0))
def pasillo(t0,ch,vel,bars): # guitar: bass, then the two-chord push of a slow Andean waltz
    for b in range(*bars):
        bass,v=V[ch[b]]; s.n(gt,t0+b*3,m(bass)+12+T,1.4,vel+8)
        for off,dv,d in ((1.0,-6,.45),(1.5,-13,.45),(2.0,0,.95)):
            for i,k in enumerate(v): s.n(gt,t0+b*3+off,m(k)+T,d,vel+dv-2*i,lay=i*.012)
def bass(t0,ch,vel,bars):
    for b in range(*bars): s.n(pz,t0+b*3,m(V[ch[b]][0])+T+12,2.6,vel)
# in: the box winds up
for i,k in enumerate(['C5','G5','E6','C6','G5','E5','B4','G5','D6','F6','D6','B5']): s.n(box,i*.5,m(k)+T,1.5,44+i*1.6)
s.n(cel,0,m('C4')+T,3,42); s.n(cel,3,m('G3')+T,3,42)
A=IN; M=IN+72; I=M+72; B=I+36
# verse one: small and close
melody(box,A,24-12,74); arp(cel,A,ch1,40,(0,8),0); pads(A,ch1,46,(4,24)); s.swell(st,[(A+12,.15),(A+24,.45),(A+46,.55),(A+48,.6),(A+54,.85),(A+60,.7),(A+72,.4)])
arp(gt,A,ch1,58,(8,24)); melody(cel,A,12,50,1,(8,24)); harmony(cel,A,12,38,(16,24)); melody(fl,A,12,60,.98,(16,24)); s.swell(fl,[(A+48,.5),(A+54,.85),(A+59,.75),(A+60,.7),(A+72,.4)])
for b in (16,18,20,22): s.n(gl,A+b*3,m({16:'D6',18:'C6',20:'C6',22:'C6'}[b])+T,2,48)
for i in range(6): s.n(hp,A+69+i*.5,m(['C3','G3','C4','E4','G4','C5'][i])+T,2.5,50+i*3)
# middle verse: flute and guitar by the window, then the cello takes the tune
melody(fl,M,12,62,.98,(0,8)); melody(lowst,M,0,74,1.02,(8,16)); melody(fl,M,12,66,.98,(16,24)); pasillo(M,ch1,50,(0,8)); arp(gt,M,ch2,52,(8,16)); pasillo(M,ch1,54,(16,22)); arp(gt,M,ch1,50,(22,24))
pads(M,ch1,42,(4,8)); pads(M,ch2,46,(8,16)); pads(M,ch1,50,(16,24)); arp(cel,M,ch2,38,(8,16),12); harmony(cel,M,12,36,(16,24)); bass(M,ch1,46,(8,8)); bass(M,ch2,48,(8,16)); bass(M,ch1,52,(16,22)); melody(box,M,12,50,1,(16,24))
s.swell(fl,[(M,.62),(M+12,.72),(M+22,.6),(M+24,.4),(M+47,.45),(M+48,.65),(M+54,.92),(M+60,.8),(M+72,.5)]); s.swell(st,[(M,.4),(M+24,.5),(M+36,.58),(M+48,.62),(M+54,.82),(M+60,.7),(M+72,.5)]); s.swell(lowst,[(M,.4),(M+24,.72),(M+36,.92),(M+48,.6)])
for b in (4,6,12,14,18,22): s.n(gl,M+b*3,m({4:'D6',6:'C6',12:'A5',14:'G5',18:'C6',22:'C6'}[b])+T,2,46)
# interlude: music box and flute answer each other over guitar and harp
chi=['F','F','C','C','F','F','C','C','C','G7','C','G7']
inter=[('A5',1.5),('C6',.5),('A5',1),('F5',2),('A5',1),('G5',1.5),('E5',.5),('G5',1),('E5',3),('A5',1),('G5',1),('F5',1),('A5',2),('C6',1),('G5',1.5),('A5',.5),('G5',1),('E5',3),('C6',1),('G5',1),('E5',1),('D5',1),('F5',1),('B5',1),('C6',3),(None,3)]
assert abs(sum(d for _,d in inter)-36)<1e-6
t=0
for n,d in inter:
    if n: s.n(box if t<12 or 24<=t<30 else fl,I+t,m(n)+T,d,64 if t<12 else 60); (t>=24 and s.n(cel,I+t,m(n)+T-12,d,42))
    t+=d
arp(hp,I,chi,48,(0,11)); arp(gt,I,chi,50,(4,12)); pads(I,chi,44,(0,12)); bass(I,chi,46,(4,12)); s.swell(st,[(I,.5),(I+12,.45),(I+24,.55),(I+35.5,.5)]); s.swell(fl,[(I,.5),(I+12,.6),(I+24,.7),(I+33,.6)])
for i in range(6): s.n(hp,I+33+i*.5,m(['G2','D3','G3','B3','D4','F4'][i])+T,max(.5,2.9-i*.5),50+i*4)
# last verse: the whole house joins
melody(st,B,12,64,1.02,(0,24)); pads(B,ch2,50,(0,24)); s.swell(st,[(B,.5),(B+12,.62),(B+24,.70),(B+46,.82),(B+54,1.0),(B+60,.92),(B+66,.7),(B+76,.45),(B+90,.0)])
melody(box,B,12,60,1,(0,24)); pasillo(B,ch2,60,(0,20)); arp(gt,B,ch2,56,(20,24)); bass(B,ch2,58,(0,22)); harmony(fl,B,12,56,(8,15)); melody(fl,B,24-12,66,.98,(16,20)); s.swell(fl,[(B,.0),(B+24,.6),(B+36,.7),(B+48,.7),(B+54,.95),(B+60,.6)])
arp(hp,B,ch2,46,(8,20),12); pads(B,ch2,60,(8,24),ooh); melody(ooh,B,0,58,1,(8,24)); s.swell(ooh,[(B,.0),(B+24,.35),(B+36,.65),(B+48,.75),(B+54,1.0),(B+60,.9),(B+72,.55),(B+88,.0)])
for b in range(8,20): s.n(lowst,B+b*3,m(V[ch2[b]][0])+12+T,3.05,58)
s.swell(lowst,[(B+24,.4),(B+36,.6),(B+54,.95),(B+60,.7)])
for b in range(8,20):
    for q in (0,1,2): s.n(pc,B+b*3+q,83,.3,(40 if q==0 else 26)+(b>15)*6)
for b in range(12,20):
    for q in range(6): s.n(pc,B+b*3+q*.5,70,.2,(30 if q%2==0 else 18))
for b,k in ((0,'C4'),(8,'F4'),(12,'F4'),(16,'G4'),(18,'A4'),(19,'F#4'),(20,'C5'),(22,'C5')): s.n(tb,B+b*3,m(k)+T,2.6,50+(b>=16)*8)
for b in (8,10,12,14,16,17,18,19,20,22): s.n(gl,B+b*3,m({8:'A5',10:'G5',12:'A5',14:'G5',16:'D6',17:'F6',18:'C6',19:'E6',20:'C6',22:'C6'}[b])+T,2,52)
s.n(pc,B+48,81,1,40); s.n(pc,B+54,81,1,46)
# out: last bars settle
C_=B+72; pads(C_,['F','C','C'],44,(0,2)); pads(C_,['F','C','C'],44,(0,2),ooh); arp(gt,C_,['F','C','C'],48,(0,1)); melody_tail=[('A5',1.5),('C6',.5),('A5',1),('G5',3)]
t=0
for n,d in melody_tail: s.n(box,C_+t,m(n)+T,d,54-t*2); s.n(cel,C_+t,m(n)+T-12,d,40); t+=d
for i,k in enumerate(['C3','G3','C4','E4','G4','C5','E5','G5','C6']): s.n(hp,C_+3+i*.33,m(k)+T,5,48+i*2)
s.n(box,C_+6,m('C6')+T,3,46); s.n(box,C_+6,m('E6')+T,3,40); s.n(gl,C_+6,m('C6')+T,3,40)
mix(s,4.5+189+6.75,'noche-de-paz.wav',wetgain=1.0)
