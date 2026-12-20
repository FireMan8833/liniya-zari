'use strict';

// Short authored bridges between playable chapters. The original prologue
// still plays independently. These scenes reuse the game's existing art/voice;
// the telegraph never impersonates an actor.
window.noirMoments = (() => {
  const N = 1280, M = 720;
  const images = Object.fromEntries(Object.entries({
    city: 'intro/city.jpg',
    horizon: 'art/horizon.jpg',
    bridge: 'flow-media/bridge.jpg',
    irma: 'art/cutscene.jpg'
  }).map(([name, src]) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    return [name, img];
  }));

  const legacyWind = Object.freeze({
    speaker:'Аврам · рация',
    line:'Порывы идут волнами. Когда загудят тросы — прячься за опору и пережди.',
    time:4.85,
    audio:'flow-media/l2_wind.ogg'
  });
  const sceneMap = Object.freeze({
    end1:{duration:13.6, voice:'r12_ep3', voiceAt:.25,
      cues:[[9.6,'signal']]},
    open2:{duration:7.55, voiced:legacyWind, voiceAt:1.55,
      cues:[[.65,'switch']]},
    close2:{duration:6.25, voiceAt:0,
      cues:[[.48,'switch'],[2.62,'tick'],[2.93,'tick'],[3.31,'signal']]}
  });
  let active = null;
  const sat = v => Math.max(0, Math.min(1, v));
  const ease = v => { const x=sat(v); return x*x*(3-2*x); };
  const fract = x => x-Math.floor(x);
  const signNoise = k => fract(Math.sin(k*41.09+5.73)*43758.5453);
  const swap = (t,a,b) => ease((t-a)/(b-a));
  function wide(g,name,zoom=1,px=.5,py=.5) {
    const i=images[name];
    g.fillStyle='#0b131e';g.fillRect(0,0,N,M);
    if(!i?.complete||!i.naturalWidth)return;
    const s=Math.max(N/i.naturalWidth,M/i.naturalHeight)*zoom;
    const w=i.naturalWidth*s,h=i.naturalHeight*s;
    g.drawImage(i,(N-w)*px,(M-h)*py,w,h);
  }
  function over(g,color,a=1){
    const was=g.globalAlpha;
    g.globalAlpha*=a;g.fillStyle=color;g.fillRect(0,0,N,M);g.globalAlpha=was;
  }
  function alpha(g,a,draw){
    g.save();g.globalAlpha*=sat(a);draw();g.restore();
  }
  function spot(g,x,y,w,h,rgb,strength){
    if(strength<=0)return;
    g.save();g.translate(x,y);g.scale(w,h);
    const l=g.createRadialGradient(0,0,0,0,0,1);
    l.addColorStop(0,`rgba(${rgb},${strength})`);
    l.addColorStop(.28,`rgba(${rgb},${strength*.48})`);
    l.addColorStop(1,`rgba(${rgb},0)`);
    g.fillStyle=l;g.fillRect(-1,-1,2,2);g.restore();
  }
  function envelope(g) {
    const grad=g.createLinearGradient(0,0,0,M);
    grad.addColorStop(0,'#07101ab0');
    grad.addColorStop(.24,'#0a111e1c');
    grad.addColorStop(.62,'#080c1400');
    grad.addColorStop(1,'#080d17ed');
    over(g,grad);
    g.fillStyle='#060b11';
    g.fillRect(0,0,N,26);g.fillRect(0,M-30,N,30);
  }
  function flecks(g,t,reduced,color,amount=36,wind=.75){
    if(reduced)return;
    g.strokeStyle=color;g.lineWidth=1.1;g.beginPath();
    for(let i=0;i<amount;i++){
      const d=.32+.68*signNoise(i+39.4);
      const x=fract(signNoise(i+9.22)-t*(.045+.128*d)*wind)*N;
      const y=26+fract(signNoise(i+8.81)+t*(.036+.04*d))*612;
      g.moveTo(x,y);g.lineTo(x-3-7*d*wind,y+1+4*d);
    }
    g.stroke();
  }
  function rule(g,x1,y1,x2,y2,c,w=1){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
  }
  function typ(g,s,x,y,max,size,color,font='Golos Text',align='left'){
    g.textAlign=align;g.textBaseline='alphabetic';
    g.font=`500 ${size}px "${font}", sans-serif`;g.fillStyle=color;
    g.fillText(s,x,y,max);
  }
  function lower(g,c1,c2,a=1, y=525){
    const x=80;
    alpha(g,a,()=>{
      rule(g,x,y-24,x+42,y-24,'#d7c484',3);
      typ(g,c1,x,y,960,18,'#e1cc91','Oswald');
      typ(g,c2,x,y+59,1080,52,'#f1e9d7','Oswald');
    });
  }
  function bridge(g,t,reduced) {
    const drift=reduced?0:sat(t/7.55);
    wide(g,'bridge',1+.04*drift,.51,.51);
    over(g,'#0c182b',.12);
    const breath=reduced?.7:.68+.10*Math.sin(t*1.26);
    spot(g,1023,333,119,78,'213,247,233',.39*breath);
    spot(g,627,468,113,96,'224,158,92',.30);
    flecks(g,t,reduced,'#d4e5e744',40,1.35);
  }
  function end1(g,t,reduced,witness) {
    const drift=reduced?0:Math.min(t*.09,.8);
    if(t<6.45){
      wide(g,'city',1.045+.064*drift,.46,.54);
      over(g,'#19273a',.19);
      spot(g,942,346,280,174,'231,167,108',.20);
      flecks(g,t,reduced,'#e9cdae45',23,.30);
    }
    if(t>5.55&&t<9.5){
      alpha(g,swap(t,5.55,6.45),()=>{
        wide(g,'horizon',1.018+.046*drift,.55,.44);
        over(g,'#101d2e',.17);
        flecks(g,t,reduced,'#a8c1d245',18,.5);
      });
    }
    if(t>=8.65)alpha(g,swap(t,8.65,9.5),()=>bridge(g,t-8.65,reduced));
    envelope(g);
    if(t>9.75){
      const blend=swap(t,9.75,10.43);
      // The white light answers the call; this is a match cut, not a flash.
      spot(g,1023,333,116,76,'223,250,241',blend*.31);
      lower(g,witness?'ОРСО  /  ОКНО № 40':'ОРСО  /  НОЧНОЙ ОБХОД','Кто-то впереди ждал этот состав',blend,466);
    }
  }
  function open2(g,t,reduced,witness) {
    bridge(g,t,reduced);
    if(t>=4.0){
      alpha(g,.88*swap(t,4.0,5.35),()=>{
        wide(g,'irma',1.065+(reduced?0:.045*sat((t-4)/3.45)),.57,.47);
        over(g,'#14223a',.47);
      });
    }
    envelope(g);
    if(t<3.05)lower(g,'ГЛАВА II  /  НОЧНАЯ ВЕТКА','Мост Сумерек',swap(t,.13,.61)*(1-swap(t,2.52,3.05)),487);
    if(t>5.85)lower(g,witness?'БЕЛЫЙ ПОСТ  /  ПОДСКАЗКА ИЗ ОКНА № 40':'БЕЛЫЙ ПОСТ  /  ЖУРНАЛ ДЕЖУРНОГО',
      'Лента ждёт на другом берегу',swap(t,5.87,6.45),477);
  }
  function telegraph(g,t,choice,reduced){
    wide(g,'irma',1.24,.66,.46);
    over(g,'#0c1726',.59);
    flecks(g,t,reduced,'#bdc9d035',17,.55);
    envelope(g);
    const p=swap(t,.08,.52), x=129,y=230,w=1020,h=246;
    alpha(g,p,()=>{
      spot(g,887,354,420,167,'239,178,109',.25);
      g.fillStyle='#0c1521d9';g.fillRect(x,y,w,h);
      g.strokeStyle='#aa97756e';g.strokeRect(x+.5,y+.5,w-1,h-1);
      const mark=choice==='copy'?'ОРСО  /  ПУТЕВОЙ ТЕЛЕГРАФ':'БЕРЕГОВАЯ  /  ЗАКРЫТАЯ ЛИНИЯ';
      typ(g,mark,x+43,y+57,w-155,23,'#e6cc8b','Oswald');
      rule(g,x+43,y+72,x+w-43,y+72,'#b3a38158');
      const dots=choice==='copy'?'КОПИЯ П‑17 ПРИНЯТА':'...  ...  ...';
      const text=choice==='copy'?'Держим состав у белого огня.':'ЖДИТЕ';
      const readiness=swap(t,.65,1.72), outcome=swap(t,2.8,3.38);
      alpha(g,readiness*(1-.83*outcome),()=>typ(g,dots,x+43,y+121,w-90,25,'#d6bd91','Oswald'));
      alpha(g,outcome,()=>typ(g,text,x+42,y+180,w-90,44,'#e9ead7','Oswald'));
      // Three relay ticks are visible in addition to the audio cues.
      for(let i=0;i<3;i++){
        const s=(reduced?Number(t>=2.62+i*.32):swap(t,2.62+i*.32,2.73+i*.32));
        const lx=x+w-126+i*29;
        g.fillStyle=i===2&&choice!=='copy'?'#dca789':'#e2cb8f';
        alpha(g,.18+.78*s,()=>g.fillRect(lx,y+44,14,7));
      }
    });
  }
  function paint(g,s) {
    const {id,t,options,witness,choice}=s;
    const reduced=Boolean(options?.reduced);
    g.save();
    try {
      g.setTransform(g.canvas.width/N,0,0,g.canvas.height/M,0,0);
      if(id==='end1')end1(g,t,reduced,witness);
      if(id==='open2')open2(g,t,reduced,witness);
      if(id==='close2')telegraph(g,t,choice,reduced);
      if(!reduced)over(g,'#050a11',
        1-Math.min(swap(t,0,.33),1-swap(t,s.data.duration-.42,s.data.duration)));
    } finally { g.restore(); }
  }

  function start(id,{options={}, startVoice, stopVoice, subtitle, onEnd, cue, witness=false,choice='listen'} = {}) {
    const data=sceneMap[id];if(!data)return false;
    cancel();
    const voiced=data.voiced||window.noirLines?.[data.voice];
    active={id,t:0,data,voice:voiced?{...voiced,audio:voiced.audio||data.voice}:null,
      options,startVoice,stopVoice,subtitle,onEnd,cue,witness,choice,suspended:false,cues:0,spoke:false};
    return true;
  }
  function cleanup(s){
    s?.stopVoice?.();
    s?.subtitle?.();
  }
  function cancel(){
    const s=active;active=null;cleanup(s);
  }
  function end(){
    const s=active;active=null;cleanup(s);s?.onEnd?.();
  }
  function tick(dt,g) {
    if(!active)return false;
    const s=active;
    if(s.suspended)return true;
    const next=s.t+Math.max(0,Math.min(.15,Number(dt)||0));
    if(next>=s.data.duration){end();return true;}
    s.t=next;
    const ready=s.voice&&next>=s.data.voiceAt;
    if(ready&&!s.spoke){
      s.spoke=true;s.startVoice?.(s.voice.audio);
    }
    while(s.cues<s.data.cues.length&&next>=s.data.cues[s.cues][0]){
      const [,cue]=s.data.cues[s.cues++];s.cue?.(cue);
    }
    let who='',line='';
    if(ready&&next<=s.data.voiceAt+s.voice.time){who=s.voice.speaker;line=s.voice.line;}
    else if(s.id==='close2'&&next>3.32){
      who='Телеграф';line=s.choice==='copy'?'Копия П‑17 принята. Держим состав у белого огня.':'Береговая: «ЖДИТЕ».';
    }else if(s.id==='open2'&&next>6.42){
      who='Белый пост';
      line=s.witness?'Девочка у окна № 40 видела, как дежурный спрятал ленту.':'Ленту спрятали в приёмнике на дальнем берегу.';
    }
    s.subtitle?.(who,line);
    if(g)paint(g,s);
    return true;
  }
  return Object.freeze({start,tick,end,cancel,
    suspend(){if(active)active.suspended=true;},
    resume(){if(active)active.suspended=false;},
    get active(){return Boolean(active);},
    get id(){return active?.id||null;}
  });
})();
