
import os, sys, re, json, math, subprocess, wave, shutil
from pathlib import Path
import cv2
import numpy as np
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parents[1]
out=Path(os.environ.get('ZARI_RENDER_DIR',str(root/'tools'/'build'))); out.mkdir(parents=True,exist_ok=True)

import imageio_ffmpeg
ff=imageio_ffmpeg.get_ffmpeg_exe()
W,H,F=1280,720,24
AH=568; top=76
names=['planet','crash','cover','city','fault','cover']
data=json.loads((root/'intro-data.js').read_text(encoding='utf-8-sig').split('=',1)[1].strip().rstrip(';'))
a=root/'intro'
dur=[11.5,8,11.5,10,10.5,10.6]
start=np.cumsum([0]+dur[:-1])
end=sum(dur)
length=end+5.25
shots=[]
for n in names:
    im=cv2.imread(str(a/(n+'.jpg')))
    shots.append(cv2.resize(im,(1440,810),interpolation=cv2.INTER_CUBIC))
S=.5
Y,X=np.ogrid[0:AH,0:W]
vign=(1-.31*np.clip(((X-W*.51)/(W*.70))**2+((Y-AH*.50)/(AH*.79))**2,0,1)).astype('float32')
vig=(vign*255).astype('uint8')
vig=cv2.merge([vig]*3)
rng=np.random.default_rng(12853)
motes=[rng.uniform(size=(240,7)).astype('float32') for i in range(6)]
fog=[]
for i in range(4):
    tex=np.zeros((AH//2,W//2),np.float32)
    for k,g in enumerate([5,12,24,52]):
        field=rng.normal(size=(g//2+2,g)).astype('float32')
        tex+=cv2.resize(field,(W//2,AH//2),interpolation=cv2.INTER_CUBIC)*(0.55**k)
    tex= np.clip(tex*.26+.39,0,1)**2
    fog.append(tex)
xx,yy=np.meshgrid(np.arange(W//2,dtype=np.float32),np.arange(AH//2,dtype=np.float32))
# Separate the burning ship from the painted backdrop. Leave the main plume painted into the background.
cr=shots[1]
poly=[(.267,.622),(.285,.469),(.332,.371),(.434,.255),(.522,.132),(.615,.077),(.644,.149),(.648,.260),(.623,.313),(.587,.355),(.508,.454),(.457,.508),(.406,.610),(.345,.683),(.301,.686)]
pm=np.zeros(cr.shape[:2],np.uint8)
cv2.fillPoly(pm,[np.array([(int(x*1440),int(y*810)) for x,y in poly],np.int32)],255)
small=cv2.resize(cr,(720,405)); sm=cv2.resize(pm,(720,405))
ip=cv2.inpaint(small,cv2.dilate(sm,np.ones((9,9),np.uint8)),7,cv2.INPAINT_TELEA)
clean=cv2.GaussianBlur(cv2.resize(ip,(1440,810)),(0,0),3)
mask=cv2.GaussianBlur(pm,(0,0),4)
mask3=cv2.merge([mask]*3)
powers=[(.25,.68,.60),(.80,.41,.38),(.76,.80,.52),(.64,.85,.67),(.85,.56,.63),(.45,.76,.53)]
def clamp(x): return min(1,max(0,x))
def smooth(x): x=clamp(x);return x*x*(3-2*x)
def lerp(a,b,t):return a+(b-a)*t
def trans(src,z,cx,cy,ox=0,oy=0):
    sc=max(W/1440,AH/810)*z
    M=np.float32([[sc,0,W/2-cx*1440*sc+ox],[0,sc,AH/2-cy*810*sc+oy]])
    return cv2.warpAffine(src,M,(W,AH),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
# Per-shot camera, plus atmosphere rendered at a separate depth from the original illustrations.
cam=[(1.05,1.15,.496,.508,.47,.49),(1.11,1.04,.512,.488,.48,.52),(1.11,1.04,.51,.49,.48,.50),(1.12,1.22,.47,.52,.52,.51),(1.05,1.18,.49,.52,.52,.48),(1.34,1.50,.61,.66,.415,.405)]
def shot(i,t):
    p=smooth(t/dur[i])
    z0,z1,x0,x1,y0,y1=cam[i]
    z,cx,cy=lerp(z0,z1,p),lerp(x0,x1,p),lerp(y0,y1,p)
    src=shots[i]
    if i==1:
        base=trans(clean,z,cx,cy)
        dx=-8*p-3*math.sin(1.7*t); dy=9*p+2*math.sin(.9*t)
        fg=trans(cr,z,cx,cy,dx,dy)
        alpha=trans(mask3,z,cx,cy,dx,dy)
        orig=trans(cr,z,cx,cy)
        a0=trans(mask3,z,cx,cy)
        base=cv2.add(cv2.multiply(base,a0,scale=1/255),cv2.multiply(orig,255-a0,scale=1/255))
        fr=cv2.add(cv2.multiply(fg,alpha,scale=1/255),cv2.multiply(base,255-alpha,scale=1/255))
    else: fr=trans(src,z,cx,cy)
    atmos=np.zeros((AH//2,W//2,3),np.uint8)
    if i!=0:
        sm=cv2.remap(fog[i%4],(xx-((7+i*2)*t)).astype('float32'),(yy+1.6*t).astype('float32'),cv2.INTER_LINEAR,borderMode=cv2.BORDER_WRAP)
        low=np.exp(-((yy-AH*(.39 if i in (0,1,2,5) else .34))/(AH*.15))**2)
        a1=np.clip(sm*low*(46 if i in (2,3) else 36),0,40)
        ci=[(4,4,4),(1,.57,.35),(.55,.78,1),(1,.67,.40),(.37,.63,1),(.67,.87,1)][i]
        for k in range(3):atmos[:,:,k]=(a1*ci[k]).astype('uint8')
        fr=cv2.add(fr,cv2.resize(atmos,(W,AH),interpolation=cv2.INTER_LINEAR))
    flash=(math.exp(-((t-4.1)/.23)**2)*.14+math.exp(-((t-4.35)/.48)**2)*.05 if i==1 else
        math.exp(-((t-3.20)/.28)**2)*.31+math.exp(-((t-3.53)/.58)**2)*.08 if i==4 else 0)
    if flash:
        sx,sy=(.56,.31) if i==1 else (.25,.49)
        bloom=np.exp(-(((X-W*sx)/(W*.37))**2+((Y-AH*sy)/(AH*.40))**2))
        ll=np.uint8(np.clip(bloom*flash*255,0,255))
        glow=cv2.merge([ll//3,(ll*.65).astype('uint8'),ll])
        fr=cv2.add(fr,glow)
    overlay=np.zeros_like(fr)
    for k,(x,y,v,w,s,h,j) in enumerate(motes[i][: (32 if i==0 else 96 if i in (1,4) else 61)]):
        if i==0:
            px=(x*W-t*(2+v*5))%W;py=(y*AH+t*(w-.5)*3)%AH
        elif i==1:
            age=(t+h*4)%4
            px=W*(.47+.12*(x-.5))+age*(35+180*v)
            py=AH*(.46+.25*(y-.5))-age*(9+w*35)+age**2*(10+20*j)
            if px>W or py<0 or py>AH:continue
        else:
            px=(x*W+t*(15+v*56))%W;py=(y*AH-t*(8+w*24))%AH
        bright=(.44+.56*math.sin(1.35*t+j*70)**2)*(0.2+0.8*h)
        if i==1: bright *= (1-clamp(age/4))*(.8+1.8*flash)
        color0=(100,145,220) if i in (1,4) else (156,193,221) if i in (2,3,5) else (100,110,135)
        color=tuple(int(c*bright) for c in color0)
        if i in (1,4) and h>.62:
            d=(4+s*9)*h
            cv2.line(overlay,(int(px-d*.8),int(py+d*.52)),(int(px),int(py)),color,1,cv2.LINE_AA)
        else:
            cv2.circle(overlay,(int(px),int(py)),1+int(s>.9),color,-1,cv2.LINE_AA)
    glow=cv2.GaussianBlur(overlay,(0,0),1.85)
    fr=cv2.add(fr,cv2.addWeighted(overlay,.60,glow,1.15,0))
    fr=cv2.multiply(fr,vig,scale=1/255)
    return fr
def centered(d,txt,y,font,fill,spacing=0):
    if not spacing:
        d.text((W/2,y),txt,font=font,fill=fill,anchor='mt')
    else:
        widths=[d.textlength(c,font=font) for c in txt]
        x=(W-sum(widths)-(len(txt)-1)*spacing)/2
        for c,ww in zip(txt,widths):
            d.text((x,y),c,font=font,fill=fill,anchor='lt');x+=ww+spacing
oswald=root/'fonts'/'Oswald.ttf'
golos=root/'fonts'/'GolosText.ttf'
titlefont=ImageFont.truetype(str(oswald),65)
smallfont=ImageFont.truetype(str(golos),14)
tinyfont=ImageFont.truetype(str(golos),12)
def title(t):
    # Hold the last shot under the chapter slate; avoid cutting to a separate title screen.
    fr=shot(5,dur[5])
    reveal=smooth(t/1.26)
    fade=1-smooth((t-4.1)/1.15)
    grade=(1-.86*reveal*np.clip(1-X/(W*.79),0,1)**1.35)
    grade=np.asarray(grade,dtype=np.float32)*(.95+.05*fade)*fade
    graded=cv2.multiply(fr,cv2.merge([np.tile(grade,(AH,1))]*3),dtype=cv2.CV_8U)
    base=np.full((H,W,3),6,np.uint8)
    base[top:top+AH]=graded
    canvas=Image.fromarray(base[:,:,::-1])
    d=ImageDraw.Draw(canvas)
    appear=smooth((t-.36)/1.25)*fade
    warm=lambda c:tuple(int(c[i]*appear+(19,24,31)[i]*(1-appear)) for i in range(3))
    if appear<.035:
        return np.asarray(canvas)[:,:,::-1].copy()
    d.text((103,266),'ХАЛЬДА  /  ОРСО',font=smallfont,anchor='lt',fill=warm((202,163,122)))
    d.text((99,303),'ПОСЛЕДНЕЕ ОКНО',font=titlefont,
           fill=warm((245,229,210)),anchor='lt',stroke_width=0)
    d.line((103,398,103+402*smooth((t-.35)/2),398),fill=warm((178,122,82)),width=2)
    d.text((103,424),'ГЛАВА  I',font=tinyfont,fill=warm((199,184,167)),anchor='lt')
    return np.asarray(canvas)[:,:,::-1].copy()
def frame(t):
    if t>=end:
        return title(t-end)
    i=min(5,max(0,int(np.searchsorted(start,t,side='right')-1)))
    ti=t-start[i]
    fr=shot(i,ti)
    xf=[0,.24,.70,.70,.42,.90][i]
    if i and ti<xf:
        old=shot(i-1,dur[i-1]+ti*.35)
        p=smooth(ti/xf); fr=cv2.addWeighted(old,1-p,fr,p,0)
    f=smooth(t/.9)
    if f<1: fr=cv2.convertScaleAbs(fr,alpha=f)
    res=np.full((H,W,3),6,np.uint8)
    res[top:top+AH]=fr
    return res
def run(args):return subprocess.check_output([ff,'-hide_banner','-loglevel','error',*args])
def sound(with_voice=True, output="mix.wav"):
    rate=48000
    N=round(length*rate)
    sound=np.zeros((N,2),np.float32)
    def read(path):
        return np.frombuffer(run(['-i',str(path),'-ar',str(rate),'-ac','2','-f','f32le','-']),'<f4').reshape(-1,2).copy()
    def envelope(x,v,t0=0,t1=0):
        k=min(len(x),int(t0*rate));j=min(len(x),int(t1*rate))
        if k:x[:k]*=np.linspace(0,1,k)[:,None]
        if j:x[-j:]*=np.linspace(1,0,j)[:,None]
        return x*v
    voice=np.zeros_like(sound)
    attn=np.ones(N,np.float32)
    offs=[.52,.47,.36,.33,.41,.39]
    for i in range(6):
        x=read(a/f'i{i+1}.ogg')
        st=round((start[i]+offs[i])*rate)
        rms=math.sqrt(np.mean(x*x))
        g=min(2.4,.109/max(.01,rms))
        voice[st:st+len(x)]+=envelope(x,g,.024,.10)
        m1=max(0,st-int(rate*.25));m2=min(N,st+len(x)+int(rate*.4))
        attn[m1:st]=np.minimum(attn[m1:st],np.linspace(1,.46,st-m1))
        attn[st:min(m2,st+len(x))]=.46
        y=min(m2,st+len(x));attn[y:m2]=np.minimum(attn[y:m2],np.linspace(.46,1,m2-y))
    music=read(a/'music-original.mp3')
    if len(music)<N:music=np.tile(music,(math.ceil(N/len(music)),1))
    music=music[:N]
    music*=attn[:,None]
    sound+=envelope(music,.64,1.1,3.8)
    srng=np.random.default_rng(431)
    def cue(at,sec,style,amp,pan=0):
        st=round(at*rate);l=min(N-st,round(sec*rate));u=np.arange(l)/rate
        white=srng.normal(size=(1,l)).astype('float32')
        low=cv2.GaussianBlur(white,(321,1),58).reshape(-1)*10
        med=cv2.GaussianBlur(white,(45,1),8).reshape(-1)*2.5
        a1=np.minimum(1,u*2.7)*np.minimum(1,(sec-u)*.7)
        if style=='wind': q=(.72*low+.23*med)*a1*(.73+.27*np.sin(u*1.1+.3)**2)
        elif style=='rumble': q=(.30*np.sin(2*np.pi*(37*u+6*u*u))+.58*low+.15*med)*a1
        elif style=='impact': q=(.55*np.sin(2*np.pi*(52*u-5*u*u))+.65*low+.30*med)*(1-np.exp(-u*130))*np.exp(-u*1.8)*np.minimum(1,(sec-u)*2)
        elif style=='rail':
            b=(u*2.4)%1
            q=(.37*np.sin(2*np.pi*71*u)+.8*med)*np.exp(-b*22)*a1+.16*low*a1
        gain=np.column_stack(((1-pan*.55)*q,(1+pan*.55)*q))
        sound[st:st+l]+=gain*amp
    cue(0,10,'wind',.014)
    cue(10.8,8.0,'rumble',.029,-.27)
    cue(start[1]+4.10,3.1,'impact',.10,.42)
    cue(start[2],11.2,'rail',.016,.12)
    cue(start[3],10.6,'wind',.020,-.32)
    cue(start[4]+3.20,4.0,'impact',.12,-.15)
    cue(start[4],12,'wind',.028)
    cue(start[5],9,'wind',.015,.32)
    cue(end,5,'rumble',.022,0)
    sound=np.tanh((sound+voice if with_voice else sound)*1.12)
    with wave.open(str(out/output),'wb') as w:
        w.setparams((2,2,rate,N,'NONE','not compressed'));w.writeframes((sound*32767).astype('<i2').tobytes())
def stills():
    times=[4,15.6,24,35.6,44.7,53.8,64.7]
    mont=Image.new('RGB',(960,540),(6,9,15))
    for n,t in enumerate(times):
        f=frame(t);s=Image.fromarray(f[:,:,::-1])
        mont.paste(s.resize((320,180),Image.Resampling.LANCZOS),(320*(n%3),180*(n//3)))
    mont.save(out/'review.jpg',quality=92)
if len(sys.argv)>1 and sys.argv[1]=='preview':
    stills();sys.exit()
sound(); sound(False,"score-no-voice.wav")
stills()
encoding=[ff,'-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(F),'-i','-','-i',str(out/'mix.wav'),'-map','0:v','-map','1:a','-c:v','libx264','-preset','veryfast','-crf','19','-maxrate','2200k','-bufsize','3600k','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',str(out/'Liniya-Zari-Prologue-2D.mp4')]
proc=subprocess.Popen(encoding,stdin=subprocess.PIPE)
for f in range(round(length*F)):
    proc.stdin.write(frame(f/F).tobytes())
    if f%(F*10)==0:print(f'Encoded through {f/F:.0f} seconds',flush=True)
proc.stdin.close()
if proc.wait():sys.exit(1)
print(out/'Liniya-Zari-Prologue-2D.mp4',flush=True)

subprocess.run([ff,'-hide_banner','-loglevel','error','-y','-i',str(out/'score-no-voice.wav'),'-c:a','aac','-b:a','128k','-movflags','+faststart',str(out/'prologue-score.m4a')],check=True)
