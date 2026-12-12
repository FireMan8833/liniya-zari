'use strict';

window.zariCinema = (() => {
  const cvs = document.querySelector('canvas'), g = cvs.getContext('2d', {alpha:false});
  const W = 1600, H = 900, pi = Math.PI, a = {};
  const ready = Promise.all(['horizon','cutscene'].map(async name => {
    const img = new Image(); img.src = 'art/' + name + '.jpg';
    try { await img.decode(); a[name] = img; } catch (_) { /* procedural fallback */ }
  }));
  function mix(a,b,u){return a+(b-a)*u;}
  function clamp(u){return Math.max(0,Math.min(1,u));}
  function seq(u,a,b){const x=clamp((u-a)/(b-a));return x*x*(3-2*x);}
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
  function path(points,c,w=0){
    g.beginPath(); points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke();}
    else{g.closePath();g.fillStyle=c;g.fill();}
  }
  function disk(x,y,r,c){g.beginPath();g.arc(x,y,r,0,2*pi);g.fillStyle=c;g.fill();}
  function grad(x,y,v,w,stops){const p=g.createLinearGradient(x,y,v,w);stops.forEach(([u,c])=>p.addColorStop(u,c));return p;}
  function glow(x,y,r,c){const p=g.createRadialGradient(x,y,0,x,y,r);p.addColorStop(0,c);p.addColorStop(1,'#ffb86900');rect(x-r,y-r,2*r,2*r,p);}
  function noise(n){return ((Math.sin(n*127.1+311.7)*43758.5453)%1+1)%1;}
  function brush(x,y,w,h,n,palette){
    for(let i=0;i<n;i++){
      const m=i*7+113;
      const X=x+noise(m)*w,Y=y+noise(m+3)*h,L=2+noise(m+4)*w*.15;
      path([[X,Y],[X+L,Y-1],[X+L*.84,Y+1.5],[X+2,Y+2]],palette[i%palette.length]);
    }
  }
  function sky(close=false){
    if(a.horizon){const im=a.horizon; const sx=close?600:0, sy=close?225:0, sw=close?1320:im.width;
      g.drawImage(im,sx,sy,sw,sw*H/W,0,0,W,H);
    }else rect(0,0,W,H,grad(0,0,0,H,[[0,'#181e38'],[.46,'#b35950'],[.70,'#e28e5a'],[1,'#252432']]));
  }
  function cloud(x,y,u,size,reduced){
    for(let i=0;i<11;i++){const f=(i/11+u*.88)%1, n=noise(i+60)-.5;
      const X=x+size*(-f*200+n*f*31),Y=y-size*(f*112+n*f*22),R=size*(8+f*43);
      const p=g.createRadialGradient(X,Y,0,X,Y,R);
      p.addColorStop(0,'rgba(233,196,177,'+((1-f)*(reduced?.37:.55))+')');p.addColorStop(1,'#d7c0bd00');rect(X-R,Y-R,R*2,R*2,p);
    }
  }
  function rail(y,slope,u,sections){
    g.save();g.translate(0,y);g.rotate(slope);
    for(const [x,end] of sections){
      rect(x-1,4,end-x+2,58,grad(0,0,0,65,[[0,'#77706e'],[.22,'#36323b'],[1,'#171b26']]));
      for(let j=x;j<end;j+=90){path([[j,15],[j+43,57],[j+85,15]],'#51434a',5);disk(j+44,55,3,'#807171');}
      for(let i=x-((u*70)%36);i<end-10;i+=36)if(i>x+5)path([[i,-4],[i+16,-4],[i+19,19],[i-8,20]],'#412e33');
      path([[x,0],[end,0]],'#b49379',4);path([[x,57],[end,57]],'#252330',5);
    }
    g.restore();
  }
  function pivot(x,y,r,phase){
    g.save();g.translate(x,y);disk(0,0,r+4,'#121620');disk(0,0,r,'#705a58');disk(0,0,r-4,'#252632');g.rotate(phase);
    for(let i=0;i<7;i++){g.rotate(2*pi/7);path([[0,0],[r-4,0]],'#a98167',3);}
    disk(0,0,r*.31,'#695251');disk(0,0,r*.13,'#c38b63');g.restore();
  }
  function car(x,y,s,phase,detail,engine=false,tail=false){
    g.save();g.translate(x,y);g.scale(s,s);
    const roof=engine?-115:-83;
    rect(0,-17,328,14,'#171924');rect(3,-23,316,10,'#7c5c58');
    [42,88,228,275].forEach((v,i)=>pivot(v,-5,18,phase+i*.14));
    path([[1,-18],[6,roof+8],[37,roof],[286,roof],[318,roof+13],[320,-18]],grad(0,roof,0,-13,[[0,'#5e6770'],[.22,'#364550'],[.68,'#283842'],[1,'#181e2a']]));
    path([[5,roof+9],[37,roof],[286,roof],[318,roof+13]],'#9c7d6a',4);
    path([[8,-37],[314,-37]],'#8f584f',5);
    for(let i=0;i<8;i++){
      const X=18+i*36;
      rect(X,roof+19,25,25,'#1b202b');rect(X+2,roof+21,21,21,grad(0,roof+21,0,roof+42,[[0,'#7b433e'],[.55,'#de935d'],[1,'#ffcc7c']]));
      path([[X+13,roof+21],[X+13,roof+43]],'#52363b',2);
      path([[X+29,-74],[X+29,-23]],'#9d86765d',2);
      if((i+detail)%4===0)glow(X+12,roof+32,20,'#ffc47143');
    }
    brush(14,roof+14,280,-roof-35,135,['#d194713a','#b3bab323','#14152735','#e0bc892d']);
    path([[12,-22],[313,-22]],'#c28f69',2);
    for(let i=0;i<18;i++)disk(13+i*17,-27,1.3,'#c79c7d');
    path([[-18,-20],[10,-20]],'#553b3b',7);path([[313,-20],[348,-20]],'#8c6358',7);
    if(engine){path([[214,roof],[222,roof-23],[221,roof-45],[246,roof-44],[245,roof-18],[252,roof]],'#2a2633');path([[220,roof-44],[247,roof-44]],'#9c7160',4);rect(21,roof-14,57,15,'#2e3442');rect(29,roof-11,13,9,'#e5a878');}
    if(tail){disk(5,-48,5,'#ff9271');glow(5,-48,31,'#f3524262');}
    g.restore();
  }
  function sparks(x,y,u,count=17){
    for(let i=0;i<count;i++){
      const j=noise(i+19), f=clamp(u-j*.30); if(f<=0||f>.70)continue;
      const X=x+(noise(i+90)-.50)*320*f,Y=y-(50+130*j)*f+320*f*f;
      g.save();g.globalAlpha=1-f/.7;path([[X,Y],[X+4+9*j,Y-8*j]],i%2?'#ffbb7d':'#fff0c4',i%3+1);g.restore();
    }
  }
  function textRail(label,x,y){
    g.textAlign='left'; g.font='600 17px system-ui, sans-serif';g.letterSpacing='3px';
    rect(x,y-22,g.measureText(label).width+29,32,'#171b28d6'); rect(x,y-22,3,32,'#d9aa77');g.fillStyle='#ffe2ab';g.fillText(label,x+14,y);g.letterSpacing='0px';
  }
  function limb(pathPoints,c,width){g.lineJoin='round';g.lineCap='round';path(pathPoints,'#1a202b',width+5);path(pathPoints,c,width);}
  // Side-view cutout rig, with independent head, arms, cape, and foot contacts.
  function irma(x,y,s,pose){
    const p=pose||{},lean=p.lean||0, wind=p.wind||0, step=p.step||0, reach=p.reach||0, crouch=p.crouch||0;
    g.save();g.translate(x,y);g.scale(s,s);
    const hip=[0,-74+crouch*24], shoulder=[18+lean*28,-130+crouch*34], head=[24+lean*31,-158+crouch*37];
    const front=[15+step*32,0],back=[-17-step*30,0];
    const knee=[10+step*8,-41+crouch*24], rearKnee=[-15-step*12,-42+crouch*16];
    const hand=p.radio?[head[0]+12,head[1]+13]:[49+reach*39,-121+crouch*35+reach*19];
    limb([hip,rearKnee,back], '#433543',18);limb([back,[back[0]+17,0]],'#3a3038',13);
    limb([shoulder,[6,-99+crouch*25],[24,-85+crouch*20]],'#6c5148',15);
    g.beginPath();g.moveTo(shoulder[0]-6,shoulder[1]-10);g.bezierCurveTo(-31,-139+crouch*15,-68,-111+wind*12,-119,-125+wind*17);g.quadraticCurveTo(-96,-99+wind*28,-53,-103+wind*21);g.lineTo(-72,-80+wind*15);g.quadraticCurveTo(-30,-72+wind*6,7,-96+crouch*24);g.closePath();g.fillStyle=grad(-105,-128,40,-80,[[0,'#713e45'],[.28,'#4e4b54'],[.53,'#344e5b'],[1,'#253541']]);g.fill();g.strokeStyle='#e49a654d';g.lineWidth=2;g.stroke();
    limb([hip,knee,front],'#70534e',21);limb([front,[front[0]+16,0]],'#4f393a',15);
    g.save();g.translate(hip[0],hip[1]);g.rotate(lean*.22);
    rect(-24,-62,26,63,grad(-24,0,0,0,[[0,'#4d3636'],[.42,'#ce8b59'],[1,'#6a413d']]));
    path([[-27,-48],[1,-48]],'#ceaf8c',5);path([[-27,-12],[1,-12]],'#b57855',5);g.restore();
    path([[-12,hip[1]+3],[-1,shoulder[1]-4],[shoulder[0]+15,shoulder[1]+2],[hip[0]+15,hip[1]+7]],'#415361');
    path([[-9,shoulder[1]+4],[hip[0]+10,hip[1]+2]],'#a27159',7);rect(0,hip[1]-2,11,8,'#c69a66');
    limb([shoulder,[shoulder[0]+15,-102+crouch*20],hand],'#c3a787',16);disk(hand[0],hand[1],8,'#705247');
    if(p.radio){rect(hand[0]+2,hand[1]-14,9,19,'#262530');path([[hand[0]+8,hand[1]-15],[hand[0]+9,hand[1]-23]],'#4f4143',2);disk(hand[0]+4,hand[1]-8,1.8,'#ffe6a3');}
    g.save();g.translate(head[0],head[1]);g.rotate((p.pitch||0)+lean*.15);
    path([[-23,-7],[-25,-22],[-13,-31],[9,-31],[22,-23],[20,-13],[28,-7],[23,-3],[22,9],[7,15],[-9,4]],'#b47d66');
    path([[-31,-8],[-29,-28],[-12,-36],[12,-34],[24,-23],[12,-21],[6,-8],[-2,-16],[-13,2],[-25,3],[-20,-9]],grad(-10,-32,7,5,[[0,'#ac654e'],[.42,'#6c4245'],[1,'#382c3a']]));
    path([[14,-13],[22,-11]],'#49333b',2);path([[17,-11],[23,-10]],'#ffe0b0',1);disk(20,-10,1.4,'#252633');path([[19,4],[25,2]],'#58383f',1.8);g.restore();
    g.restore();
  }
  function shot0(u, m, reduced){
    sky();
    const x=mix(65,249,u);
    rail(624,-.02,m,[[0,1695]]);
    for(let i=0;i<4;i++){const X=x+300*i; g.save();g.translate(X,625-X*.02);g.rotate(-.02);car(0,0,.92,m*12,i,i===3,i===0);g.restore();}
    cloud(x+3*300+218,467,m,.96,reduced);
    const I=x+470;irma(I,625-I*.02-76,.83,{radio:u>.22,pitch:-.09,lean:.02,wind:Math.sin(22*m),crouch:.12*(1-seq(u,0,.29))});
    textRail('ХАЛЬДА / ПОЛЗУЩИЙ ГОРОД ОРСО',74,97);
  }
  function shot1(u,m,reduced){
    sky();
    const s=-.118, split=seq(u,.23,.93), front=585+180*split, tail=188-145*split;
    rail(572,s,m,[[0,1670]]);
    g.save();g.translate(tail,572+tail*s);g.rotate(s);car(0,0,1.18,m*10,3,false,true);g.restore();
    g.save();g.translate(front,572+front*s);g.rotate(s);car(0,0,1.18,m*9,2);car(407,0,1.18,m*9,1,true);g.restore();
    cloud(front+677,445+front*s,m,.8,reduced);
    const x=tail+387, y=572+x*s-22, hand=front-16, up=572+hand*s-22;
    if(u<.28)path([[x,y],[mix(x,hand,.32),mix(y,up,.32)+6],[mix(x,hand,.61),mix(y,up,.61)+7],[hand,up]],'#987664',5);
    else {
      const t=seq(u,.28,.7), spin=Math.sin(m*24)*(1-t);
      path([[x,y],[x+23,y+17+t*21],[x+19+spin*9,y+33+t*37]],'#b08769',5);
      path([[hand,up],[hand-26,up+13+t*21],[hand-24-spin*11,up+25+t*41]],'#b08769',5);
      if(!reduced)sparks(mix(x,hand,.52),mix(y,up,.52),(u-.28)*1.6);
    }
    const lampX=tail+54;g.save();g.globalAlpha=.7+.3*Math.sin(m*13);glow(lampX,510+tail*s,27,'#f9ad69d6');g.restore();
    textRail('ХВОСТОВОЙ ВАГОН / УКЛОН',74,97);
  }
  function shot2(u,m,reduced){
    if(a.cutscene)g.drawImage(a.cutscene,0,0,W,H);else{sky();irma(445,870,4.1,{lean:.3,crouch:.3,reach:.7});}
    // Crop the original painted plate, then independently articulate the brake cover.
    const move=seq(u,.15,.55), hand=seq(u,.37,.76), x=1153+move*101, y=459-move*9;
    g.save();
    const panel=grad(790,220,1540,780,[[0,'#1c2632'],[.46,'#464853'],[.55,'#5e5159'],[1,'#282936']]);
    path([[846,260],[1494,242],[1545,306],[1534,663],[1489,705],[848,717],[782,654],[782,327]],'#171b28');
    path([[841,271],[1490,257],[1528,310],[1519,657],[1482,691],[854,702],[795,650],[796,333]],panel);
    brush(835,295,610,356,205,['#ec9c7150','#ab9f8c31','#18192369','#d2aa8938']);
    path([[824,330],[1498,313],[1489,625],[839,647]],'#191d2a');
    const inset=[[838,338],[1482,325],[1478,615],[851,632]];
    path(inset,'#2a2631');
    if(a.cutscene){
      g.save();g.beginPath();inset.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();
      g.drawImage(a.cutscene,1330,433,331,425,836,321,648,317);
      rect(835,321,651,321,'#252633a1');g.restore();
    }
    for(let i=0;i<8;i++){disk(826+i*95,297+(i%2)*2,6,'#262838');disk(825+i*95,296+(i%2)*2,2.4,'#c29673');disk(851+i*90,677-(i%2)*2,6,'#262838');}
    g.save();g.translate(1080,505);g.rotate(-.92+move*.9);
    path([[-80,-25],[208,-27],[238,0],[214,23],[-84,28]],grad(0,-29,0,28,[[0,'#d0a47b'],[.25,'#77616a'],[.6,'#493e4a'],[1,'#ba8267']]));
    path([[-64,-17],[199,-18]],'#e4b388',2);pivot(-76,1,29,move*3);g.restore();
    g.save();g.translate(x,y);g.rotate(-.18+move*.13);
    const wax=grad(-36,-47,34,40,[[0,'#e76b56'],[.48,'#a13e43'],[1,'#5d2435']]);
    const rim=Array.from({length:36},(_,i)=>{const a=i*pi/18,r=38+5*Math.sin(i*pi/2);return [Math.cos(a)*r,Math.sin(a)*r];});
    path(rim,wax);disk(0,0,29,'#692b38');disk(-1,-2,26,'#98313d');path([[-14,8],[-1,-14],[4,10],[14,-7]],'#d16b57',3);
    if(hand>.05)glow(0,0,69, 'rgba(255,132,84,'+(hand*.24)+')');
    g.restore();
    // She drags her glove off the brake after identifying the still-warm seal.
    const armX=mix(961,1194,move), armY=mix(763,573,move)+hand*110;
    limb([[830,915],[926,797],[armX,armY]],'#b98a70',66);
    limb([[armX-50,armY+90],[armX-13,armY+32]],'#5a3d3f',68);
    path([[armX-42,armY+42],[armX-39,armY+12],[armX-11,armY-21],[armX+28,armY-43],[armX+40,armY-36],[armX+25,armY-11],[armX+61,armY-44],[armX+74,armY-40],[armX+71,armY-28],[armX+45,armY+3],[armX+70,armY-7],[armX+80,armY+3],[armX+63,armY+20],[armX+11,armY+51],[armX-12,armY+64]],grad(armX-25,armY-42,armX+42,armY+40,[[0,'#ab7c62'],[.36,'#755047'],[1,'#48333b']]));
    path([[armX+19,armY+37],[armX+48,armY+18],[armX+63,armY+11]],'#a6775b',3);
    g.restore();
    textRail('ТОРМОЗ / СВЕЖАЯ ПЛОМБА',74,97);
  }
  function shot3(u,m,reduced){
    sky(true);
    const y=430, sign=seq(u,.20,.63);
    rail(y,.02,m*.3,[[0,810],[1126,1640]]);
    path([[781,440],[818,446],[825,464],[815,466],[834,485],[810,484],[806,492],[778,482]],'#45323a');
    path([[1139,463],[1121,469],[1119,488],[1136,481],[1143,492],[1169,483]],'#45323a');
    // Under-track beams and ties fall, then the night branch visually answers.
    for(let i=0;i<10;i++){
      const pull=.02*i, f=clamp((u-pull)*1.15), d=f*f;
      g.save();g.translate(809+i*6+f*(21+i*3),450+i*3+d*(185+i*37));g.rotate((d-.05)*(i%3?-2:4));
      path([[-11,-2],[7,-5],[15,1],[9,9],[-8,7]],i%2?'#6c4a4b':'#9a695a');g.restore();
    }
    path([[-80,667],[413,664],[745,636],[1190,582],[1660,557]],'#242d3e',31);
    path([[-80,651],[413,648],[745,622],[1190,565],[1660,542]],'#747b85',5);
    path([[-80,671],[413,669],[745,641],[1190,584],[1660,566]],'#3f4557',4);
    for(let i=0;i<14;i++){const x=i*122;const y=661-105*seq(i/14,.13,1);path([[x-4,y-13],[x+30,y+14]],'#624f59',8);}
    path([[1265,570],[1265,349]],'#2a2a3a',15);path([[1260,565],[1260,355]],'#997660',3);
    disk(1265,359,32,'#252936');disk(1265,359,20,sign>.5?'#bdf6e4':'#e26f57');
    glow(1265,359,96,sign>.5?'#a1f3df63':'#ff71675d');
    g.save();g.translate(1264,404);g.rotate(-.7+sign*1.22);path([[-3,-7],[161,-10],[162,8],[-3,9]],'#a9a898');for(let i=0;i<4;i++)path([[19+i*35,-8],[27+i*35,-8],[39+i*35,9],[30+i*35,9]],'#424555');disk(0,0,8,'#242630');g.restore();
    if(sign>.3){g.save();g.globalAlpha=sign;textRail('НОЧНАЯ ВЕТКА',1179,646);g.restore();}
    textRail('ВПЕРЕДИ РАЗРЫВ',74,97);
  }
  function shot4(u,m,reduced){
    sky();
    const target=seq(u,.06,.87), x=mix(680,822,target);
    rail(723,.02,m,[[0,1670]]);
    car(-51,712,2.2,m*12,2);
    g.save();g.translate(x,747+x*.02);g.rotate(.02);car(0,0,1.98,m*10,2,false,true);g.restore();
    // Gantry and swinging ring make a third route, higher than the landing gap.
    path([[923,540],[923,224],[1040,223],[1133,290]],'#2e303c',23);
    path([[923,537],[923,224],[1040,223],[1133,290]],'#a98272',4);
    path([[923,229],[963,295],[1040,228]],'#594c55',9);
    const bob=Math.sin(m*6.6)*8*(1-seq(u,.48,.98)), ringX=1116+bob, ringY=334+bob*.13;
    path([[1133,290],[ringX,ringY]],'#bd927a',4);disk(ringX,ringY,14,'#dcac82');disk(ringX,ringY,8,'#373746');
    const prep=seq(u,.20,.63), stance=seq(u,.66,.97);
    // Hero visually steps forward and braces at the lip, then aims at the wagon.
    const ix=504+63*prep+37*stance, iy=535+(Math.sin(prep*pi)*-15);
    irma(ix,iy,1.7,{lean:.08+.3*stance,wind:Math.sin(m*18)*.7,crouch:.34*stance,reach:.7*stance,pitch:.08*stance,step:Math.sin(prep*pi)*.7+stance*.35});
    if(u>.47){
      const f=seq(u,.47,.86), cx=mix(ix+92,ringX,f), cy=mix(iy-172,ringY,f);
      const ox=ix+84,oy=iy-177;g.beginPath();g.moveTo(ox,oy);g.quadraticCurveTo((cx+ox)/2,(cy+oy)/2+18*(1-f),cx,cy);g.strokeStyle='#e4b482';g.lineWidth=2;g.stroke();
      disk(cx,cy,4,'#f3bf85');
    }
    const call=seq(u,.43,.69);
    if(call>0){g.save();g.globalAlpha=call;
      path([[670,490],[747,477],[812,481],[892,512]],'#ffe0a2',2);
      path([[878,493],[892,512],[869,516]],'#ffe0a2',2);
      path([[x+115,586],[x+115,571],[x+291,571],[x+291,586]],'#f7cb89',4);glow(x+203,577,60,'#ffb86955');
      textRail('ПРЫЖОК НА ХВОСТОВОЙ ВАГОН',937,554);
      g.restore();
    }
    textRail('ДОГНАТЬ ВАГОН АВРАМА',74,97);
  }
  const scenes=[shot0,shot1,shot2,shot3,shot4];
  function draw(shot,t,reduced=false){
    const u=clamp(t/Math.max(.01,shot.duration||4));
    const m=reduced?u*.6:u;
    g.save();
    try{
      g.setTransform(cvs.width/W,0,0,cvs.height/H,0,0);
      g.globalAlpha=1;g.globalCompositeOperation='source-over';g.lineCap='butt';g.lineJoin='miter';
      (scenes[shot.scene]||scenes[0])(u,m,reduced);
      rect(0,684,W,216,grad(0,684,0,900,[[0,'#0e122200'],[1,'#0f131ee0']]));
      rect(0,0,W,29,'#101322');rect(0,871,W,29,'#101322');
      if(!reduced){
        brush(32,34,1535,825,61,['#f8e1ae08','#08071914','#c3937c0d']);
      }
    }finally{g.restore();}
  }
  return {ready,draw};
})();
