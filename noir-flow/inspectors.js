'use strict';

// Window 40: an optional circuit carried across three districts. No extra
// station indices or checkpoints: every clean pulse is a permanent contact.
window.noirInspectors = (() => {
  const plans = {
    1: { floor:8, speed:1.16, tolerance:56, marks:[0] },
    3: { floor:8, speed:1.39, tolerance:49, marks:[64,-64] },
    5: { floor:9, speed:1.58, tolerance:43, marks:[-71,71,-48] }
  };
  const pulseId = (zone, i) => 'window40:'+zone+':'+i;
  const circuits = () => Object.entries(plans).filter(([z, plan]) =>
    plan.marks.every((_, i) => file.done.includes(pulseId(z, i)))).length;

  function create(zone, roofs) {
    const plan = plans[zone];
    if (!plan) return null;
    const r = roofs[plan.floor];
    const p = { ...plan, zone, post:r.x+133, center:r.x+480, y:r.y, charge:0,
      exposure:0, cool:0, drag:0, mistake:0, width:78+zone*3 };
    while (p.charge < p.marks.length && file.done.includes(pulseId(zone,p.charge))) p.charge++;
    locate(p, 0);
    return p;
  }

  // The lens itself, the timing cue and the light all share a single clock.
  // Reduced motion still shows that clock; it only removes cosmetic motion.
  function locate(p, t) {
    p.off = p.charge === p.marks.length;
    if (p.off) { p.x ??= p.center; p.ready=false; return; }
    p.x = p.center + 122 * Math.sin(t*p.speed + p.zone);
    p.target = p.center + p.marks[p.charge];
    p.ready = Math.abs(p.x-p.target) <= p.tolerance;
  }

  const atPost = (p,w) => w.floor === p.floor && Math.abs(w.x-p.post) <= 123;
  function press(p,w) {
    if (p.off || !atPost(p,w)) return;
    if (!p.ready) {
      p.mistake = .65;
      sound.cue('tick');
      return;
    }
    file.done.push(pulseId(p.zone,p.charge++));
    save();
    p.mistake = 0;
    locate(p,w.time);
    sound.cue(p.off?'lock':'signal');
    if (p.off) {
      p.drag = p.exposure = 0;
      const count = circuits();
      const arc = [
        'Вагон № 40 обесточен. В списках он пуст.',
        'В вагоне № 40 кто-то стучит в стекло.',
        'В вагоне № 40 зажёгся свет. За стеклом мелькнула ладонь.'
      ];
      notice('Питание '+count+'/3  ·  '+arc[count-1], 3.8, 'good');
    }
  }

  function advance(p,w,dt) {
    if (p.off) return;
    locate(p,w.time);
    p.cool = Math.max(0,p.cool-dt);
    p.drag = Math.max(0,p.drag-dt);
    p.mistake = Math.max(0,p.mistake-dt);
    // Only the light on the lower deck is live. A jump immediately releases
    // the boots; no damage, retries or changed airborne physics.
    const lit = w.floor>=0 && w.y===p.y && Math.abs(w.x-p.x)<p.width;
    p.exposure = lit && !p.cool ? Math.min(1,p.exposure+dt/.57) : 0;
    if (p.exposure===1) {
      p.drag=.92;
      p.cool=3.3;
      p.exposure=0;
      sound.cue('switch');
    }
    if (w.floor<0) p.drag=0;
  }

  function hint(p,w) {
    if (p.off) return '';
    if (atPost(p,w)) {
      const n = (p.charge+1)+'/'+p.marks.length;
      if (p.ready) return 'Сейчас!  E  ·  Вернуть свет в вагон № 40  ·  '+n;
      if (p.mistake>0) return 'Дождись, когда глаз окажется между белыми метками';
      return 'Нажми E, когда глаз между белыми метками  ·  Или обойди сверху';
    }
    if (p.drag>0) return 'Смотритель примагнитил ботинки!  ·  Прыгни';
    if (!p.cool && w.x>p.post+120 && w.x<p.center+228 && w.floor>=0 && w.y===p.y)
      return 'Смотритель  ·  Не задерживайся в луче  ·  Прыгай или беги';
    if (w.x>p.post-445 && w.x<p.post-122 && w.floor!==p.floor)
      return 'Впереди Смотритель  ·  Пульт на нижней крыше или обход по балкам';
    return '';
  }

  function paint(g,p,w,reduced,tools) {
    if (p.center < w.camera-260 || p.post > w.camera+1400) return;
    const {box,bulb,halo,label,metal,line} = tools;
    const brass='#daac73', ivory='#fff3cd', dark='#121a20', mint='#a2e8ce';
    const y=p.y, x=p.x, cy=y-68;
    const lamp=p.off?mint:p.cool?'#a2b3b6':p.exposure?'#ff7850':'#ffb554';
    const close=atPost(p,w);
    const edge=p.tolerance;
    // Ceramic insulators and return wire from the post to the carriage.
    g.save();
    line(p.post,y-35,p.center+161,y-35,dark,5);
    line(p.post,y-36,p.center+161,y-36,p.off?mint:'#987755',1.5);
    for (const sign of [-1,1]) {
      const a=p.center+sign*165;
      metal(a-5,cy-16,10,49);
      bulb(a,cy-12,5,brass);
    }
    metal(p.center-171,cy-15,342,7);

    // The white bracket lives on the rail, not in an unrelated popup.
    if (!p.off) {
      const target=p.ready?mint:ivory;
      box(p.target-edge,cy-19,2*edge,7,p.ready?mint:'#ecdcba99');
      for (const side of [-1,1]) {
        const a=p.target+edge*side;
        line(a,cy-26,a,cy+19,dark,9);
        line(a,cy-24,a,cy+18,target,4);
        line(a,cy-23,a-8*side,cy-23,target,4);
        line(a,cy+17,a-8*side,cy+17,target,4);
      }
      if (close) {
        const sign=p.ready?'E  ·  СЕЙЧАС':'ИМПУЛЬСЫ   '+p.charge+' из '+p.marks.length;
        box(p.center-95,y+23,190,33,dark);
        box(p.center-95,y+23,190,2,target);
        label(sign,p.center,y+40,19,target);
      }
    }

    if (!p.off && !p.cool) {
      const cone=g.createLinearGradient(x,cy,x,y);
      cone.addColorStop(0,lamp+'d6');
      cone.addColorStop(.63,lamp+'51');
      cone.addColorStop(1,lamp+'86');
      g.beginPath(); g.moveTo(x-7,cy+8); g.lineTo(x-p.width,y);
      g.lineTo(x+p.width,y); g.lineTo(x+7,cy+8); g.closePath();
      g.fillStyle=cone; g.fill();
      for (const sign of [-1,1]) {
        line(x+sign*7,cy+8,x+sign*p.width,y,lamp,1.8);
        line(x+sign*p.width,y-11,x+sign*p.width,y+3,ivory,3);
      }
      line(x-p.width,y,x+p.width,y,lamp,4);
      halo(x,y-5,70,lamp,.34);
      if (p.exposure>0) {
        box(x-41,y+6,82,9,dark); box(x-39,y+8,78*p.exposure,5,ivory);
      }
    }

    // Brass rail automaton: counter-rotating pulley wheels, split shroud
    // and a single luminous eye. A closed eyelid also identifies standby.
    for (const d of [-1,1]) {
      const a=x+d*23;
      bulb(a,cy-9,10,dark); bulb(a,cy-9,8,'#9b7955'); bulb(a,cy-9,6,dark);
      const theta=reduced ? 0 : d*x/9;
      line(a,cy-9,a+6*Math.cos(theta),cy-9+6*Math.sin(theta),brass,2);
      line(x+d*9,cy+9,a+d*8,cy-3,dark,11);
      line(x+d*9,cy+9,a+d*8,cy-3,'#af7647',3.3);
      bulb(a+d*8,cy-3,3,ivory);
    }
    bulb(x,cy,20,dark); bulb(x,cy,17,brass); bulb(x,cy,15,'#41352d');
    bulb(x,cy,12,dark);
    if (p.off || p.cool) line(x-10,cy,x+10,cy,lamp,3);
    else {
      halo(x,cy,45,lamp,.48); bulb(x,cy,10,lamp); bulb(x,cy,6,'#652d1d');
      bulb(x,cy,3,ivory); bulb(x-5,cy-5,2,ivory);
    }
    if (p.drag>0) {
      halo(w.x,w.y-5,55,'#ff8152',.45);
      for (const d of [-1,1]) line(w.x+d*11,w.y-3,w.x+d*28,w.y-3,ivory,3);
    }
    metal(p.post-18,y-72,36,72);
    metal(p.post-31,y-72,62,29);
    box(p.post-28,y-70,56,24,dark);
    for (let j=0;j<p.marks.length;j++) {
      const a=p.post+(j-(p.marks.length-1)/2)*17;
      bulb(a,y-58,6,brass); bulb(a,y-58,5,j<p.charge?mint:'#473b35');
    }
    line(p.post,y-16,p.post+(p.off?22:-22),y-38,brass,5);
    bulb(p.post+(p.off?22:-22),y-38,8,p.off?mint:'#b4543f');
    const color=p.off || p.ready?mint:p.mistake?'#f6a07c':ivory;
    const a=p.post;
    box(a-62,y-228,124,30,'#0e161cde');
    label('ВАГОН  № 40',a,y-213,17,color);
    bulb(a,y-172,20,dark); bulb(a,y-172,18,color); bulb(a,y-172,15,dark);
    label(p.off?'✓':'E',a,y-172,20,color,'center','Golos Text');
    g.restore();
  }

  // Repaint just the last window within the moving locomotive transform.
  function litWindow(g,x,y,t) {
    if (circuits()!==3) return;
    g.save();
    g.translate(x,y);
    const glow=g.createRadialGradient(0,0,9,0,0,81);
    glow.addColorStop(0,'#ffb05f82'); glow.addColorStop(1,'#ffb05f00');
    g.fillStyle=glow; g.fillRect(-81,-81,162,162);
    g.fillStyle='#221d1d'; g.fillRect(-34,-37,68,76);
    g.fillStyle='#94653c'; g.fillRect(-31,-34,62,70);
    const pane=g.createLinearGradient(0,-29,0,32);
    pane.addColorStop(0,'#be8146'); pane.addColorStop(.4,'#ffe0a2'); pane.addColorStop(1,'#d18043');
    g.fillStyle=pane; g.fillRect(-28,-31,56,63);
    g.fillStyle='#382623';
    g.fill(new Path2D('M-25 32 L-20 18 Q-20 14 -11 11 L-12 8 Q-17 5 -16 0 Q-19 1 -19 6 Q-25 4 -23 0 Q-22 -6 -16 -4 C-13 -13 1 -12 1 -4 L1 0 L4 3 L1 4 Q2 9 -5 8 L-4 12 Q2 11 5 20 L8 32 Z'));
    const handX=14+Math.sin(t*5.5)*5;
    g.beginPath(); g.moveTo(1,17); g.lineTo(11,14); g.lineTo(handX,-1);
    g.lineCap='round'; g.strokeStyle='#382623'; g.lineWidth=6.5; g.stroke();
    g.beginPath(); g.arc(handX,-4,3.8,0,Math.PI*2); g.fill();
    for (let i=-1;i<=1;i++) {
      g.beginPath(); g.moveTo(handX,-4); g.lineTo(handX+4*i,-10+Math.abs(i)*2); g.lineWidth=1.8; g.stroke();
    }
    g.fillRect(-30,-21,60,4);
    g.fillRect(-30,-31,5,63); g.fillRect(25,-31,5,63);
    g.fillRect(-34,29,68,4);
    g.strokeStyle='#ffe0b63b'; g.lineWidth=1;
    for (const a of [-20,-5,11,16]) {
      g.beginPath(); g.moveTo(a,-30); g.lineTo(a-4,17); g.stroke();
    }
    g.restore();
  }
  return {create, press, advance, hint, paint, circuits, litWindow};
})();
