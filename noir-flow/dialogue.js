// Орсо • portraits from the original p_* archive, at native resolution.
// Presentation only: never replace/re-route audio, advance a line or touch a save.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const hud = byId('hud'), bar = byId('subtitle'), name = byId('speaker');
  const audio = byId('dialogue-track'), reduced = byId('reduced');
  if (!hud || !bar || !name) return;

  // Per-clip vowel energy from the original MP3s. 30 Hz, 0..f. Sampling the
  // media clock allows pausing, seeking and late playback without lip drift.
  // This also works offline/file:// and never requires a second audio context.
  const curves = {
  "e1": "00009ecda8898765410000000000000000698ffd30bf9e743efb002ffb239eb06edc75658dda850797532000000000000000000bfff5500395100000a9113cfc024bfcceb0109da109f9cfb9c804ea00166530000000000000000bbfbabedc8102bfc32aebaba976775300062000000000000000000cdda202698556a97d63a996102400000000000",
  "e2": "9defd7128f999ffcafec9feffb2baecdedb6cc940000a97876532000000000000000122c8b724007cbba83aca861000000000122a99b969b987302100000000000004af7edcdc75ba8244543100000",
  "l2_b": "bacffb308d65008ffb1323aec81006f8ededba9841000000000007d7dfb8868b9320557b8602022563000000",
  "l3_a": "0077fedb66675c53af8406b97985043200000000000000021005cfffc408cec079af36bff9bd028b002ac459bcca8407ec368eb6040000000000000000000058dfc56cfebbeec98a899aa09cec810246300000000",
  "l3_ice": "efffea576de7431009e0845ba7400000000000006eddefdc81ae8302cb8cbccba9865200000",
  "r12_0b": "0000000000dd901019e7dc64ec92217a986300000000000000000000cdfec67bcbabb967deddcbaa842228a4ba746ddfffd600000000001fd02cceb73aceff800dec8adcc3386d9321eca4058ba8883000000000000000dcbbbccdfffffebca03079e900db200004b9503000865000000000000000000deffeeddba45c609baaccbb647aa886530000000004fa400cf900000b962000000bc206ceea8ffca9cc822218a7420000000",
  "r12_1a": "000028cccdeffeb500cd20cc93324ceedc50acb8878765431000000000000000000adcba30bdadfeccb37efc20000efddcaeddfe8001ceca843666632000000000234bbcffe90004ec54cffdb30bdcdbba6237765300000000",
  "r12_1c": "0000000006fe4034639eb800448800009c9620000000000dfffc404adfeb77edb202ba48a5398400300000000000000000bffecca3001cdc87aefeeeb03fe1111bb820000008b7effdc75545fda200019c9760001530000000000000000007ffeddfc924431cdbbbbb7200000000b8eebcedcb710aa0453cca9993288577316874100000000",
  "r12_2c": "0000224537dd99bffdcbdfe9208eccdbdcba7632004654dff900050bfa03cccc65314fd7864fda6aec5003cba762016875100000000000000079bed23322edddda06776ff800100003dffdeeebddbbdec3024ceb244acda7046ac8dca86667764200000000000000000755cf9eeffef82db188dd9cca878752000000000000444cb6cfda647ff4348750523876598700875118997434762007995300030000000",
  "r12_3a": "0000379bdd29db23437fec58432000000000000000000655cdc93ac5489ca9500443000000000000000000000000668cb6124dc76ced9beec6002ffe9cca610000000000000464bdbc7affeeb8dca7dfedffefffbaffc6a92223200000000000000000000000aedeaaab75300000000000000009fcceed89fea654a889700785a53200000000",
  "r12_3b": "00008ecbc9602039f802eeb8db94322dffca7510020000000000000000c7f9007e11fd30024efe88cacb59c239aaa50009ccc9000cfa29db96cb8102dddfdb12b98640006650000000000000009fd402f79a956abb800103ea025a61000f620fb973000340020000000",
  "r12_3c": "000000000ceb98850000000000000000cfb3006fb20104afdfedeeda830000cedec43100afc9248d92009ff63309a2040cccbceedbba986555300000000000002aeb9832325dffa1810d8139fab644dfdefa5bfec654459851000000168cfedc6bedbac8bfd868610664000000000000000000079bdbb94afe84ad504ceecddb9866699aaba400acdec79eccedcec3000aec84bb79487676310000000",
  "r12_3d": "000000dfecb2001ddbbbcb76cec7be95adbc80007ba9550000b8500000000000000000000cfa08da01cedefcb89feecbccccfe70200cfef8fd5222adcbbbc9757ec800009b701dc830000895300000000000000000fcfffd7774ffc99dc534cb72020000000000000effd7000bfddd705fd30cb5202b89610200000",
  "r12_ep3": "00ade87200007efeb730000242bffc7df801cfeddec80112cddbb60ac5033227b97000000000000000000000000cdeed998fffccdccdcb6009c67acdddcdfc82000000008ec700ae9cffea67879ffecbccc900ba754bb8652000000000000000004bdfeecda332d602bddefd879eddcbb80891000db7bebcbb904bca7455bb975454ada655300000000000000000000003101ffd13f810003ff8fe9758abba950002eda66bdca66678ceba9992008a60980000a930005974000000000",
  "r_grapple": "000006ec92106bfca8ebc99dcbdcba9753000000000000007bcdedcdddd6141fcffffd6000000008eeed91ce9489fe634ccbc76520000",
  "r_start": "00eff9aba955000007bedbfffc5430000003683affa315afe7a84320000000000002fdabec136c9767dd910dedc31000b8469fb459acc95862000001005fdacec434cfa466abaaa825cb51000000000000009de88edddd813cb445debdbbd713c92004edcac71000039909f7244acbb505ae7520e906ebbb9ab6fa6426d9ef756adbb96300000000",
  "r_start2": "cffeccfcaaa99700000382db62ca41baa99a8610000000efccdda7771000000",
  "r_vent": "efed80aeffed43bdddbdea0001cb871100000000069aaba6adbedb9ca200cddffd86730300000",
  "s6": "0000cfdeffd343afee91afdbb84544100000000001affc769bc9143ba7bcb9767776200000000000000fea42006fcbdda554188640000000000003dda950224dc61015952000000000000004ff7000c8100000000002a6cb96238532100000"
};
  const shapes = {
    // Crop x/y/size; eyes cx/cy/width/inclination; lip seam x/y/width/tilt.
    irma:  { crop:[59,35,259], eyes:[[171,151,31,.10],[229,159,21,.03]], lips:[198,223,40,.02] },
    avram: { crop:[12,12,270], eyes:[[113,124,23,.06],[173,125,29,.07]], lips:[138,200,45,.05], facesLeft:true },
    mara:  { crop:[46,32,175], eyes:[[133,116,24,.03],[177,117,16,-.02]], lips:[158,164,34,0], matte:true },
    teo:   { crop:[37,13,181], eyes:[[126,99,21,-.03],[167,100,14,.01]], lips:[146,149,32,-.05], matte:true },
    veil:  { crop:[21,20,209], eyes:[[120,115,26,-.09],[177,117,24,.06]], lips:[149,185,39,.015] }
  };
  const names = {ирма:'irma',аврам:'avram',тео:'teo',мара:'mara',вейл:'veil',архив:'archive',хроника:'archive'};
  for (const [id, info] of Object.entries(shapes)) {
    info.img = new Image();
    info.img.src = 'portraits/p_' + id + (id === 'irma' || id === 'avram' ? '.jpg' : '.webp');
  }
  function portrait(className) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    canvas.className = 'transmission-face ' + className;
    canvas.setAttribute('aria-hidden', 'true');
    return { canvas, g: canvas.getContext('2d'), previous: '' };
  }
  const left = portrait('face-left'), right = portrait('face-right');
  bar.prepend(left.canvas);
  bar.append(right.canvas);
  bar.setAttribute('aria-atomic', 'true');

  const skip = document.createElement('button');
  skip.type = 'button';
  skip.id = 'skip-exchange';
  skip.setAttribute('aria-keyshortcuts', 'Enter');
  skip.innerHTML = 'Пропустить <kbd>Enter</kbd>';
  skip.hidden = true;
  hud.append(skip);
  skip.addEventListener('click', () => {
    if (hud.hidden || document.body.dataset.exchange !== 'scene') return;
    for (const type of ['keydown', 'keyup']) {
      window.dispatchEvent(new KeyboardEvent(type, {code:'Enter', key:'Enter', cancelable:true}));
    }
    skip.blur();
  });

  // Move the eyelid over the iris using the skin painted just above that eye.
  // The lightly curved lash follows the lid, not the brow.
  function blink(g, img, eye, amount) {
    if (amount < .02) return;
    const [x,y,w,tilt] = eye, h = .217*w;
    const eyelid = h * (1.7*amount - 1);
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.beginPath();
    g.ellipse(0,0,w*.51,h,0,0,Math.PI*2);
    g.clip();
    g.drawImage(img, x-w*.5, y-h*1.52, w,h*.5, -w*.5,-h,w,h+eyelid+.1);
    g.beginPath();
    g.moveTo(-w*.5,0);
    g.quadraticCurveTo(0,eyelid*1.52,w*.5,0);
    g.lineWidth = w*.09;
    g.strokeStyle = '#281617';
    g.stroke();
    g.restore();
  }

  // Local jaw deformation. Preserve the character's own lower lip, moustache
  // and skin rather than compositing a universal animated mouth onto the face.
  function speak(g, img, lips, amount) {
    if (amount < .04) return;
    const [x,y,w,tilt] = lips;
    const h = amount*w*.205, half = w*(.45-.05*amount);
    g.save();
    g.translate(x,y);
    g.rotate(tilt);
    g.beginPath();
    g.ellipse(0,0,w*.52,w*.62,0,0,Math.PI);
    g.clip();
    g.drawImage(img,x-w*.51,y+.4,w*1.02,w*.62,-w*.51,h*.81,w*1.02,w*.62-h*.81);
    g.fillStyle = '#2c1719';
    g.beginPath();
    g.moveTo(-half,0);
    g.quadraticCurveTo(0,-h*.23,half,0);
    g.bezierCurveTo(half*.56,h*1.23,-half*.48,h*1.23,-half,0);
    g.fill();
    g.clip();
    g.fillStyle = '#95555799';
    g.beginPath();
    g.ellipse(0,h,half*.7,h*.37,0,0,Math.PI*2);
    g.fill();
    if (amount>.34) {
      g.fillStyle = 'rgba(217,180,148,' + (.67 * amount) + ')';
      g.fillRect(-half*.73,0,half*1.46,Math.min(h*.29,w*.052));
    }
    g.restore();
  }

  // The document has a narrator, not a fictional person on the radio.
  function seal(g, value, t) {
    g.save();
    g.fillStyle = '#15191a';
    g.fillRect(0,0,320,320);
    g.translate(160,160);
    for(let i=0;i<60;i++){
      g.fillStyle = i % 5 ? '#7a684c' : '#cbb184';
      g.fillRect(-1.5,-131,3,i%5 ? 7 : 18);
      g.rotate(Math.PI/30);
    }
    g.strokeStyle = '#cab28a';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0,0,98,0,Math.PI*2);
    g.stroke();
    g.fillStyle = '#dab680';
    for (let i=-6; i<=6; i++) {
      const h = 6 + (7-Math.abs(i))*(1.9+value*8*Math.abs(Math.sin(t*14+i)));
      g.fillRect(12*i-3,-h,6,h*2);
    }
    g.restore();
  }

  function draw(face, role, active, value, t, age, still) {
    const {g, canvas} = face;
    if (canvas.dataset.face !== role) {
      canvas.dataset.face = role;
      face.previous = '';
    }
    canvas.classList.toggle('is-speaking', active);
    if (!role || !g) return;
    const info = shapes[role];
    if (info && !info.img.naturalWidth) return;
    if (still && face.previous === role) return;
    face.previous = role;
    if (!info) return seal(g, value, t);
    const {img,crop:[sx,sy,size]} = info;
    const side = face === left ? 1 : -1;
    const flip = Boolean(info.facesLeft) !== (side === -1);
    const tick = still ? 0 : (t + (side < 0 ? 1.4 : 0));
    const breathe = Math.sin(tick*2.35);
    const nod = still ? 0 : Math.sin(age*7.9)*Math.exp(-age*2.4);
    const pulse = still || !active ? 0 : value;
    const eyelid = (tick + .9) % (side > 0 ? 3.93 : 4.65);
    const blinkAmount = Math.max(0,1-Math.abs(eyelid-.11)/.106);
    g.save();
    // Gentle reversible push-in; the face is always looking towards its partner.
    g.translate(160,160 + breathe*2 + (active ? 3 : 7)*nod + pulse*2);
    g.rotate(.011*breathe + .019*nod*side);
    const mag = 320/size * (1.045 + (active && !still ? .014*Math.min(1,age*.85) : 0));
    g.scale(flip ? -mag : mag, mag);
    g.translate(-sx-size/2,-sy-size/2);
    g.drawImage(img,0,0);
    for (const eye of info.eyes) blink(g,img,eye,blinkAmount);
    speak(g,img,info.lips,pulse);
    if (info.matte) {
      // The old companion sprites were painted on white. Replace that glare
      // with the cab's blue sidelighting by multiplying the edge areas only.
      const light = g.createRadialGradient(sx+size*.64,sy+size*.59,0,sx+size*.64,sy+size*.59,size*.45);
      light.addColorStop(0,'#ffecdb');
      light.addColorStop(.49,'#cbd2d2');
      light.addColorStop(1,'#48555b');
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = light;
      g.fillRect(-10,-10,345,345);
    }
    g.restore();
    // Falloff along the bottom, as if lit from the train window.
    const shade = g.createLinearGradient(0,182,0,320);
    shade.addColorStop(0,'#09111700');
    shade.addColorStop(1,'#091117b8');
    g.fillStyle = shade;
    g.fillRect(0,182,320,138);
  }

  function energy(id, age) {
    const samples = curves[id];
    if (!samples) return 0;
    const clocked = audio && audio.getAttribute('src')?.endsWith('/'+id+'.mp3');
    if (clocked && audio.ended) return 0;
    const pos = (clocked && (!audio.paused || audio.currentTime) ? audio.currentTime : age) * 30;
    const i = Math.floor(pos);
    const sample = n => Number.parseInt(samples[n] || '0',16) / 15;
    const smooth = n => sample(n-1)*.19 + sample(n)*.55 + sample(n+1)*.26;
    return smooth(i)*(1-pos+i) + smooth(i+1)*(pos-i);
  }

  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let last = 0, began = 0, current = '';
  function paint(now) {
    requestAnimationFrame(paint);
    if (now - last < 28) return;
    last = now;
    const data = document.body.dataset;
    const inLevel = !hud.hidden && data.screen === 'hud';
    const scene = inLevel && data.exchange === 'scene';
    if (skip.hidden === scene) skip.hidden = !scene;
    const role = inLevel && !bar.hidden && names[name.textContent.trim().split(/\s+/)[0].toLowerCase()];
    if (!role) {
      if (current) {
        bar.removeAttribute('data-contact');
        bar.removeAttribute('data-speaking');
        left.canvas.classList.remove('is-speaking');
        right.canvas.classList.remove('is-speaking');
        current = '';
      }
      return;
    }
    const id = data.speech || audio?.getAttribute('src')?.match(/\/([^/]+)\.mp3$/)?.[1] || '';
    // Keep both seats fixed across a reply, including the intercepted call.
    // Never infer a partner from the previous radio line (saves can skip it).
    const intercept = id === 'r12_1c' || id === 'r12_2c';
    const local = intercept ? 'teo' : 'irma';
    const remote = intercept ? 'veil' : role === 'irma' ? 'avram' : role;
    const key = [id, role, scene].join(':');
    if (current !== key) {
      current = key;
      began = now;
      bar.dataset.contact = scene ? 'pair' : 'radio';
      bar.dataset.speaking = role === local ? 'local' : 'remote';
      if (!scene) {
        right.canvas.classList.remove('is-speaking');
        right.canvas.removeAttribute('data-face');
      }
    }
    const t = now / 1000, age = (now - began) / 1000;
    const still = reduced?.checked || lessMotion.matches;
    const level = still ? 0 : energy(id,age);
    draw(left, scene ? local : role, !scene || role === local, level,t,age,still);
    if (scene) draw(right,remote,role !== local, level,t,age,still);
  }
  requestAnimationFrame(paint);
})();
