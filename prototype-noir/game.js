'use strict';

const byId = id => document.getElementById(id);
const pages = ['home', 'settings', 'cinema', 'hud', 'pause', 'journal', 'finish'];
const gameKey = 'liniya-zari.noir.v1';
const sound = railwaySound;
const keys = new Set();
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const defaults = {
  volume: 65, sound: true, voice: true, subs: true,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
};
const file = { options: defaults, checkpoint: null, done: [], seconds: 0 };
try {
  const saved = JSON.parse(localStorage.getItem(gameKey));
  if (Number.isInteger(saved?.checkpoint) && saved.checkpoint >= 0 && saved.checkpoint <= 700) {
    file.checkpoint = saved.checkpoint;
    file.done = Array.isArray(saved.done) ? saved.done.filter(id=>typeof id==='string').slice(0,64) : [];
    file.seconds = Number.isFinite(saved.seconds) ? Math.max(0,saved.seconds) : 0;
  }
  for (const key of Object.keys(defaults)) {
    if (typeof saved?.options?.[key] === typeof defaults[key]) defaults[key] = saved.options[key];
  }
  defaults.volume = clamp(defaults.volume, 0, 100);
} catch {
  byId('storageWarning').hidden = false;
}
const options = file.options;
let screenName = 'loading', beforeSettings = 'home', beforePause = 'hud';
let world, film, filmTime = 0, menuTime = 0;
let lastTime = performance.now(), accumulator = 0;
const dialogueAudio = byId('dialogue-track');
const introScore = byId('intro-score');
let dialogueId = '';
if (dialogueAudio) dialogueAudio.preload = 'auto';

function mix() {
  if (dialogueAudio) {
    dialogueAudio.volume = options.sound && options.voice ? options.volume / 100 : 0;
    dialogueAudio.muted = !options.sound || !options.voice || options.volume === 0;
  }
  const speaking = dialogueAudio && !dialogueAudio.paused && !dialogueAudio.ended && !dialogueAudio.muted;
  if (introScore) introScore.volume = options.sound ? (options.volume / 100) * (speaking ? .16 : .49) * Math.min(1, film?.elapsed || 0) : 0;
  sound.volume(speaking ? { ...options, volume: options.volume * .55 } : options);
}
if (dialogueAudio) for (const event of ['playing', 'pause', 'ended', 'error']) dialogueAudio.addEventListener(event, mix);

function stopVoice() {
  if (!dialogueAudio) return;
  dialogueAudio.pause();
  dialogueId = '';
  mix();
}

function startVoice(id) {
  stopVoice();
  if (!dialogueAudio || !id) return;
  dialogueId = id;
  dialogueAudio.src = id.startsWith('intro/') ? id : `voice/${id}.mp3`;
  resumeVoice();
}

function resumeVoice() {
  if (!dialogueAudio || !dialogueId || dialogueAudio.ended || !options.sound || !options.voice || !options.volume) return;
  dialogueAudio.play().catch(mix);
}

function resumeScore() {
  if (introScore && introScore.getAttribute('src') && !introScore.ended && options.sound) {
    introScore.play().catch(() => {});
  }
}

function stopScore() {
  if (!introScore) return;
  introScore.pause();
  if (introScore.readyState > 0) introScore.currentTime = 0;
}

function save() {
  try {
    localStorage.setItem(gameKey, JSON.stringify(file));
  } catch {
    byId('storageWarning').hidden = false;
  }
}

function checkpoint(index) {
  if (file.checkpoint === index) return;
  file.checkpoint = index;
  save();
}

function refreshSettings() {
  for (const key of ['sound', 'voice', 'subs', 'reduced']) if (byId(key)) byId(key).checked = options[key];
  byId('volume').value = options.volume;
  byId('percent').textContent = options.volume + '%';
  document.querySelector('.sound').textContent = options.sound && options.volume ? 'Звук включён' : 'Звук выключен';
  mix();
}

function text(id, value) {
  if (byId(id).textContent !== value) byId(id).textContent = value;
}

function subtitle(who = '', line = '') {
  byId('subtitle').hidden = !options.subs || !line;
  text('speaker', who);
  text('dialogue', line);
}

function show(name) {
  keys.clear();
  subtitle();
  screenName = name;
  document.body.dataset.screen = name;
  for (const page of pages) byId(page).hidden = page !== name;
  if (name === 'home') {
    stopVoice();
    stopScore();
    document.querySelector('[data-action="continue"]').hidden = file.checkpoint === null || file.checkpoint === COMPLETE;
    refreshSettings();
  }
  if (name === 'hud' || name === 'cinema') {
    document.activeElement.blur();
    sound.unlock(options);
  } else {
    const first = byId(name).querySelector('button:not([hidden]), input');
    first?.focus({ preventScroll: true });
  }
  if (['pause', 'journal', 'settings'].includes(name)) {
    dialogueAudio?.pause();
    introScore?.pause();
    sound.pause();
  } else if (name === 'finish') stopVoice();
}

const originalIntro = window.zariOriginalIntro;
const intro = [{ scene: -1, duration: .8 },
  ...originalIntro.shots.map((shot, scene) => ({ ...shot, scene, duration: shot.voiceSeconds + 1.8 })),
  { scene: originalIntro.shots.length, duration: 5.5 }];

function startFilm(shots) {
  film = { shots, shot: 0, elapsed: 0 };
  filmTime = 0;
  stopVoice();
  stopScore();
  show('cinema');
  if (introScore) {
    if (introScore.getAttribute('src') !== originalIntro.music) introScore.src = originalIntro.music;
    mix();
    resumeScore();
  }
}

function endFilm() {
  stopVoice();
  stopScore();
  startAt(file.checkpoint ?? 0);
}

function frameFilm(dt) {
  filmTime += dt;
  film.elapsed += dt;
  let shot = film.shots[film.shot];
  if (filmTime >= shot.duration) {
    filmTime -= shot.duration;
    shot = film.shots[++film.shot];
    if (!shot) return endFilm();
    startVoice(shot.audio);
  }
  if (shot.line && filmTime <= shot.voiceSeconds + .25) subtitle(shot.who, shot.line);
  else subtitle();
  mix();
  window.zariCinema.draw(shot, filmTime, options.reduced);
}


// Seven connected districts; geometry is local to each one. The final tower
// and the coupling have fixed scenic anchors; other gaps follow the roof edges.
const districts = [
  {
    name: 'Крыши Орсо', goal: 'Выйти на переднюю линию',
    hint: 'Иди вправо. Подбери ключ у дежурного поста и открой два шлюза. Прыгать лучше за один шаг до края.',
    tiles: [[970,454,76],[815,420,0],[890,420,94],[710,379,102],[805,462,28],[980,462,92],[660,396,80],[850,422,0],[990,422,88],[842,390,115],[790,466,0],[870,466]],
    stations: [
      [0,.67,'key','Ключ обходчицы','Ключ на поясе. Теперь можно открыть южный люк.'],
      [2,.62,'lever','Южный люк','Шлюз открыт. На кожухе пустое место от пломбы.'],
      [5,.42,'note','Окно № 40','На стекле пальцем выведено: «Дед, оставь свет. Я найду вагон».'],
      [7,.56,'tune','Рация хвостового вагона','Есть связь! Аврам услышит меня даже на ночной линии.'],
      [10,.62,'pattern','Вход в док','Дверь поддалась. Из щелей тянет ледяным ветром.']
    ],
    lines: [[0,'r_start','r_start2']], vents: [], lifts: [6]
  },
  {
    name:'Ледяной док', goal:'Отогреть стрелку в доке',
    hint:'В доке скользко. Отпусти движение перед краем. У пульта отогрей замки и верни питание подъёмникам.',
    tiles:[[840,429,98],[704,384,100],[840,420,72],[565,415,80],[870,475,0],[930,475,99],[670,399,85],[875,439,38],[915,457,95],[750,423,97],[700,363,100],[980,443,0],[790,443]],
    stations:[
      [1,.41,'heat','Обогреватель башмака','Лёд треснул. Надо пустить тепло по второму контуру.'],
      [4,.72,'switch','Обходной контур','Питание есть. Вперёд, на подъёмник.'],
      [7,.24,'note','График дежурств','Вахта в доке закончилась три дня назад. Новую почему-то не назначили.'],
      [8,.56,'heat','Ледяная защёлка','Стрелка свободна. Осталось снять блокировку.'],
      [11,.6,'lever','Стопор дока','Створки разошлись. Прямо за ними — котельная.']
    ],
    lines:[[0,'l3_a'],[5,'l3_ice']], vents:[], lifts:[3,6,10]
  },
  {
    name:'Паровой цех',goal:'Уравнять давление',
    hint:'Пар обжигает. Решётка накаляется перед выбросом: пережди его или перепрыгни. Сбрось давление в обоих контурах.',
    tiles:[[930,465,0],[920,465,78],[780,415,101],[744,443,85],[753,381,74],[816,455,0],[1210,455,86],[816,417,82],[756,377,88],[922,454,0],[990,454,101],[791,418]],
    stations:[
      [2,.56,'heat','Котёл № 1','Первый контур в норме. Вентиль второго за верхним мостком.'],
      [5,.48,'pattern','Отсечные клапаны','Заслонки отвели пар на дренаж.'],
      [7,.30,'note','Записка механика','«Не топите всё сразу. Если ехать порознь, хвост замёрзнет ещё до моста».'],
      [9,.58,'heat','Котёл № 2','Давление выровнялось. Слышишь? Заработал грузовой кран.'],
      [11,.53,'switch','Грузовая клеть','Клеть наверху. За ней уже виден разрыв.']
    ],
    lines:[[0,'r_vent']], vents:[[0,.55],[1,.49],[3,.55],[4,.67],[6,.32],[6,.73],[8,.43],[10,.34],[10,.78]], lifts:[4]
  },
  {
    name:'Подвесные фермы',goal:'Пройти над разрывом',
    hint:'У красной ленты прыгни вправо и держи E. Клюв подхватит кольцо. Не отпускай до конца взмаха.',
    tiles:[[871,423,80],[764,396,86],[810,430,490],[760,430,90],[780,370,85],[905,430,95],[845,400,72],[744,430,490],[768,430,87],[773,382,82],[914,456,0],[960,456]],
    stations:[
      [1,.48,'tune','Сигнал крана','Маяк загорелся. Красная лента укажет на кольцо.'],
      [4,.47,'lever','Лебёдка','Трос натянут. Держит!'],
      [5,.66,'note','Бирка на тросе','«Не списывать. Второй крюк держит нагрузку с тройным запасом».'],
      [6,.60,'switch','Контакторы крана','Второй кран под током.'],
      [10,.47,'pattern','Грузовая цепь','Внизу оторвался вагон. Нужно спуститься на крышу!']
    ],
    lines:[[0,'l2_b'],[2,'r_grapple']], vents:[], lifts:[4,9]
  },
  {
    name:'Беглый вагон', goal:'Вернуть вагон в состав',
    hint:'Прыгни на третий вагон. Чтобы свести сцепку, держи ↓ или S и отпусти в светлой зоне. Дальше разблокируй служебный перегон.',
    tiles:[[680,426,110],[610,410,154],[630,410,0],[825,410,91],[862,471,0],[908,471,95],[830,409,86],[772,453,105],[786,417,90],[818,370,103],[808,443,0],[795,443]],
    stations:[
      [3,.78,'lever','Страховочный замок','Замок встал на место. Не зря Аврам держал для меня свет.'],
      [5,.38,'note','Свинцовая пломба','Не оплавилась. Её аккуратно срезали со стороны машиниста.'],
      [6,.65,'pattern','Служебный заслон','Цепь снята. Кто-то запер нам выход изнутри.'],
      [9,.55,'tune','Частота диспетчера','Кто-то перехватил линию. Это голос Вейла.'],
      [11,.46,'switch','Ввод на пост','Пост открыт. Приказ должен быть здесь.']
    ],
    lines:[[0,'r12_0b'],[7,'r12_1c']],vents:[[4,.54],[7,.37],[8,.68],[10,.44]],lifts:[]
  },
  {
    name:'Сигнальный двор',goal:'Вернуть ночной маршрут',
    hint:'В шкафу Гильдии сохранилась запись. Сними запрет на ночную ветку и проверь оба сигнала перед башней.',
    tiles:[[830,450,86],[850,417,81],[665,388,90],[800,442,90],[748,369,75],[824,429,0],[917,429,95],[805,372,104],[785,433,87],[870,370,79],[740,433,81],[830,414,0],[740,414]],
    stations:[
      [0,.51,'archive','Журнал Гильдии','На полях запись: «Орсо — лишний». Под ней чужая печать.'],
      [2,.62,'switch','Шкаф маршрутов','Обход был на старой схеме. Тео, ты это видишь?'],
      [4,.52,'note','Перфолента','С последнего белого сигнала уже пришёл ответ. Но мы ещё не передавали позывной.'],
      [5,.54,'tune','Запись диспетчера','В записи слышно, как кто-то диктует Вейлу новый маршрут.'],
      [7,.51,'pattern','Входной семафор','Первый сигнал открыт. Остался предохранитель у башни.'],
      [10,.50,'switch','Выходной семафор','На ветке зелёный. Осталось опустить мост вручную.'],
      [12,.50,'lever','Рубильник башни','Электричество пропало. У стрелки только ручной привод.']
    ],
    lines:[[1,'e1'],[3,'e2'],[6,'r12_2c'],[9,'r12_3c']],vents:[[3,.54],[8,.61],[11,.53]],lifts:[4,9]
  },
  {
    name:'Ночная стрелка',goal:'Опустить мост для Орсо',
    hint:'На ферме держи E в прыжке. После кольца доберись до самого края нижних мостков. Прыгни вправо, удерживая E, и повисни на тросе.',
    tiles:[[680,426,105],[615,410,110],[650,410,40],[480,430,490],[410,430,120],[370,488]],
    stations:[[1,.56,'lever','Защёлка моста','Ручной привод на той стороне. Клюв, нам пора!']],
    lines:[[0,'r12_3a'],[2,'r12_3b']], vents:[], lifts:[]
  }
];
// Cable freight crossings: the trolley runs on a separate line. Irma must
// feather the current under load; coasting cools the motor without a timer.
for (const [zone,length,name] of [[1,2280,'Ледовый паром'],[3,2570,'Канатная клеть'],[5,2730,'Дрезина связи']]) {
  const part=districts[zone], y=part.tiles.at(-1)[1];
  part.haul={floor:part.tiles.length,length};
  part.stations.push([part.tiles.length,.58,'ride',name,'Опора под ногами. Сходи по правому борту.']);
  part.tiles.push([358,y,0],[535,y]);
  part.hint+=' На переправе чередуй тягу E и движение накатом.';
}
const COMPLETE = 700;
const track = { roofs:[], hitch:1320, pivot:{x:2845,y:123}, rope:4170,
  brakeStart:154, brakeMin:22, brakeMax:72, closedGap:25, paint:paintDistrict };
const stationKinds = {ride:'Запустить',key:'Взять',lever:'Потянуть',note:'Прочитать',archive:'Вскрыть',heat:'Повернуть',tune:'Настроить',pattern:'Снять замок',switch:'Соединить'};
const warm = '#edbb86', cold = '#a1cbc4', paper = '#f1e7d4';
const right = () => keys.has('KeyD') || keys.has('ArrowRight');
const left = () => keys.has('KeyA') || keys.has('ArrowLeft');
const stride = () => keys.has('ShiftLeft') || keys.has('ShiftRight');
const finishedTask = s => file.done.includes(s.id);
const evidence = () => file.done.filter(id => id.endsWith(':note')).length;
const encode = (zone,floor) => zone*100 + floor;
const zoneAt = index => Math.floor(index/100);
const caption = index => String(index+1).padStart(2,'0');
function newRun() {
  file.done = [];
  file.seconds = 0;
  file.checkpoint = 0;
  save();
}

function loadDistrict(zone) {
  const part = districts[zone];
  let edge = -80;
  track.roofs = part.tiles.map(([width,y,gap=0],i) => {
    const lift = part.lifts.includes(i);
    const kind = lift ? 'lift' : zone===0 || zone===4 || (zone===6 && i<4) ||
      (zone===1 && [0,1,7,8].includes(i)) || (zone===2 && [0,1,5,6].includes(i)) ? 'wagon' : 'walkway';
    const roof={x:edge,y,base:y,width,kind,gap};
    edge+=width+gap;
    return roof;
  });
  // The travelling roof slides over the short service apron. Keep the
  // running surface continuous after its 129-pixel coupling stroke.
  if(zone===4){
    const apron=track.brakeStart-track.closedGap;
    track.roofs[3].x-=apron;
    track.roofs[3].width+=apron;
  }
  if(part.haul){
    const {floor,length}=part.haul;
    const r=track.roofs[floor];
    r.kind='lift';r.trolley=true;r.dock=r.x;
    const arrived=file.done.includes(zone+':'+(part.stations.length-1)+':ride');
    if(arrived)r.x+=length;
    track.roofs[floor+1].x+=length;
    edge+=length;
  }
  const point=([floor,ratio]) => track.roofs[floor].x+track.roofs[floor].width*ratio;
  track.stations=part.stations.map((data,index)=>{
    const [floor,ratio,kind,label,result]=data;
    return {floor,kind,label,result,x:point(data),id:zone+':'+index+':'+kind,order:index};
  });
  track.vents=part.vents.map((data,index)=>({x:point(data),floor:data[0],phase:index*.93,period:3.85+.22*(index%3)}));
  track.rings=track.roofs.flatMap((r,floor)=>r.gap>=430 ? [{x:r.x+r.width+r.gap*.5,y:123,floor}] : []);
  track.ring=track.rings[0] || null;
  track.showRing=!!track.ring;
  track.pivot=track.ring||{x:2845,y:123};
  track.final=zone===6;
  track.coupler=zone===4;
  track.end=edge-112;
  track.span=track.final ? 4810 : edge+42;
  track.zone=zone;
}
function radio(...clips) {
  for (const id of clips) {
    const clip=window.noirLines?.[id];
    if(clip) world.queue.push({ ...clip,id });
  }
}
function say(speaker,line,time,voiceId) {
  world.speaker=speaker;
  world.line=line;
  world.lineTime=time;
  if(voiceId) startVoice(voiceId);
}
function advanceRadio(w) {
  if(w.lineTime>0 || !w.queue.length) return;
  if(dialogueAudio && !dialogueAudio.paused && !dialogueAudio.ended && !dialogueAudio.muted) return;
  const clip=w.queue.shift();
  say(clip.speaker,clip.line,clip.time+.15,clip.id);
}
function onRoof(w,index) {
  if (index<=w.visited) return;
  w.visited=index;
  for (const [at,...clips] of districts[w.zone].lines) if (at===index) radio(...clips);
  checkpoint(encode(w.zone,index));
}
function notice(message,duration=2,kind='warn') {
  world.notice=message; world.noticeTime=duration; world.kind=kind;
}
function startAt(index,flags={}) {
  const zone=zoneAt(index), on=index%100;
  if(!Number.isInteger(index)||!districts[zone]?.tiles?.[on]) return startAt(0);
  const carryKeys=flags.transition ? [...keys].filter(code=>['ArrowLeft','ArrowRight','KeyA','KeyD','ShiftLeft','ShiftRight'].includes(code)) : [];
  stopVoice();
  loadDistrict(zone);
  const roof=track.roofs[on];
  const coupled=file.done.includes('coupled');
  const gap=coupled ? track.closedGap : track.brakeStart;
  if(track.coupler) track.roofs[2].x=track.hitch+gap;
  const x=on===0 ? 175 : roof.x+100;
  world={
    zone, x, floor:on, y:roof.y, vx:0,vy:0,face:1, step:0, time:0,
    jumpBuffer:0,coyote:.12,gap,camera:clamp(x-400,0,track.span-1280),
    mode:track.coupler && on===2 && !coupled ? 'brake':'run',queue:[],
    weight:0,crossing:0,miss:0,braking:false,notice:'',noticeTime:0,death:0,
    lineTime:0,landImpact:0,airTime:0,moveInput:0,jumpIntent:false,
    visited:on-1,workTime:0,arrival:flags.respawn ? 0 : 2.3
  };
  if(flags.respawn) world.visited=on;
  onRoof(world,on);
  show('hud');
  for(const key of carryKeys)keys.add(key);
  updateHUD();
}
function failedBrake(message) {
  const w=world;
  w.miss=.8; w.braking=false;w.mustRelease=true;
  notice(message,1.3);
  sound.cue('miss');
}
function brakeStep(dt) {
  const w=world;
  const pressed=keys.has('ArrowDown')||keys.has('KeyS');
  if(!pressed) w.mustRelease=false;
  if(w.miss>0) {
    w.miss-=dt;
    w.gap+=(track.brakeStart-w.gap)*Math.min(1,7*dt);
  } else if(pressed&&!w.mustRelease) {
    if(!w.braking){sound.cue('brake');w.braking=true;w.noticeTime=0;}
    w.gap-=65*dt;
    if(w.gap<track.brakeMin) failedBrake('Поздно! Отпусти тормоз и попробуй ещё раз.');
  } else if(w.braking) {
    if(w.gap>track.brakeMax) failedBrake('Рано! Отпусти в светлой зоне.');
    else {w.mode='couple';w.braking=false;}
  }
  if(w.mode==='couple') {
    w.gap+=(track.closedGap-w.gap)*Math.min(1,dt*9);
    if(Math.abs(w.gap-track.closedGap)<.8){
      w.gap=track.closedGap; w.mode='run';
      if(!file.done.includes('coupled')) file.done.push('coupled');
      save();
      sound.cue('lock');notice('Сцепка держит. Проверь страховку на следующей крыше.',2.5,'good');
      radio('r12_1a');
    }
  }
  track.roofs[2].x=track.hitch+w.gap;
  w.x=track.roofs[2].x+120;
}
function grabRing(w) {
  const dx=w.x-track.pivot.x,dy=w.y-111-track.pivot.y;
  w.angle=Math.atan2(dx,Math.max(48,dy));
  w.radius=Math.hypot(dx,dy); w.omega=1.65;
  w.mode='swing';w.face=1;w.jumpBuffer=0;
  sound.cue('grip');
}
function swingStep(w,dt) {
  w.radius+=(267-w.radius)*Math.min(1,dt*7);
  w.omega-=7.3*Math.sin(w.angle)*dt;
  w.angle+=w.omega*dt;
  w.x=track.pivot.x+Math.sin(w.angle)*w.radius;
  w.y=track.pivot.y+Math.cos(w.angle)*w.radius+111;
  if(w.angle>=.87||!keys.has('KeyE')){
    w.mode='run'; w.vx=340; w.vy=w.angle>.48 ? -447:-145;
    w.coyote=0; w.released=true;w.coast=.46;
  }
}
function fall(message) {
  world.mode='fall';world.death=.68;
  notice(message,.75);sound.cue('miss');
}
function weightStep(w,dt) {
  if(!keys.has('KeyE'))return fall('Не отпускай E до зелёного сигнала.');
  w.weight=Math.min(1,w.weight+dt/1.9);
  w.x+=(track.rope-w.x)*Math.min(1,dt*13);
  w.y+=(382+w.weight*139-w.y)*Math.min(1,dt*14);
  if(w.weight===1){
    w.x=track.rope;w.mode='crossing';sound.cue('lock');
    radio('r12_3d');
  }
}
function crossingStep(w,dt){
  const before=w.crossing;
  w.crossing+=dt;
  if(before<.7&&w.crossing>=.7)sound.cue('whistle');
  if(w.crossing>=9.05&&!w.ending&&((!w.queue.length&&w.lineTime<=0)||w.crossing>=18)){
    w.ending=true;
    const finish=byId('finish');
    const p=finish.querySelector('p');
    if(p){
      if(!p.dataset.original)p.dataset.original=p.textContent;
      p.textContent=p.dataset.original;
      const intro = document.createElement('span');
      intro.style.cssText='display:block;color:var(--gold);font-size:.84em;margin-top:1em';
      const seconds=Math.round(file.seconds);
      intro.textContent='В пути: '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+'   ·   Найдено записей: '+evidence()+'/6';
      p.appendChild(intro);
    }
    checkpoint(COMPLETE);
    show('finish');
    startVoice('r12_ep3');
  }
}


// Machine panels never depend on colour alone. Each has a mechanical state:
// a mix valve, a pulse lock, an interlocked circuit or a radio dial.
function nearestStation(w){
  return track.stations.find(s=>!finishedTask(s)&&w.floor===s.floor&&Math.abs(w.x-s.x)<128);
}
function gate() {
  return track.stations.find(s=>s.kind!=='note'&&!finishedTask(s));
}
function circuitFlip(value,pos) {
  return value^((7<<pos)>>1 & 31);
}
function circuitHint(value) {
  // A 5-lamp interlock has a small nullspace. Find a shortest correction
  // from the *current* wiring, even after an unintended extra toggle.
  let best=null;
  for(let m=1;m<32;m++){
    let v=value, list=[];
    for(let i=0;i<5;i++) if(m & (1<<i)){v=circuitFlip(v,i);list.push(i+1);}
    if(v===31&&(!best||list.length<best.length))best=list;
  }
  return best||[];
}
function beginWork(w,s){
  if(!s||w.mode!=='run') return;
  const seed=w.zone*13+s.order*5;
  w.noticeTime=0;
  w.face=w.x>s.x ? -1:1;
  w.vx=0;w.jumpBuffer=0;
  const work=w.work={s,age:0,round:0,progress:0,cursor:2,turns:0,point:10+(seed%13),
    targets:[60+(seed%27),16+(seed%14),55+(seed%35)],value:31,band:7,error:0};
  work.pattern=Array.from({length:Math.min(7,4+Math.floor(w.zone/2))},
    (_,i)=>[1,-1,1,1,-1,-1,1,-1,-1,1,1,1,-1][(seed+i)%13]);
  for(const n of [seed%5,(seed+2)%5,(seed+3)%5])work.value=circuitFlip(work.value,n);
  w.mode='work';
  sound.cue('switch');
  if(s.kind==='key'||s.kind==='note'||s.kind==='archive')finishWork(w);
}
function finishWork(w){
  const s=w.work.s;
  if(!finishedTask(s))file.done.push(s.id);
  if(s.kind==='archive')radio('s6');
  s.opened=w.time;
  w.work=null;
  w.mode='run';
  w.workTime=.35;
  w.jumpBuffer=0;
  w.popup={x:s.x,y:track.roofs[s.floor].y,time:1.1};
  sound.cue(s.kind==='note'||s.kind==='key'?'tick':'lock');
  notice(s.kind==='note'?'Запись '+evidence()+'/6  ·  '+s.result:s.result,s.kind==='note'?5.5:3.2,'good');
  save();
}
function cancelWork(w) {
  w.mode='run';w.work=null;w.workTime=0;w.jumpBuffer=0;
  notice('Подойди к механизму и нажми E, чтобы вернуться.',1.8);
}
function workInput(w,code){
  const q=w.work,kind=q.s.kind;
  const dir=['KeyD','ArrowRight'].includes(code)?1:['KeyA','ArrowLeft'].includes(code)?-1:0;
  const confirm=code==='KeyE'||code==='Space';
  if(code==='KeyS'||code==='ArrowDown'){
    if(kind==='ride')startAt(file.checkpoint,{respawn:true});
    else cancelWork(w);
    return;
  }
  if(kind==='pattern' && dir){
    if(q.pattern[q.round]===dir){
      q.round++;sound.cue('tick');
      if(q.round===q.pattern.length)finishWork(w);
    }else{
      q.error=.45;q.round=Math.max(0,q.round-1);sound.cue('miss');
    }
  }else if(kind==='switch'){
    if(dir){q.cursor=(q.cursor+dir+5)%5;sound.cue('tick');}
    if(confirm){
      q.value=circuitFlip(q.value,q.cursor);q.turns++;sound.cue('switch');
      if(q.value===31)finishWork(w);
    }
  }else if(kind==='tune'||kind==='heat'){
    if(dir)q.point=clamp(q.point+dir*1.8,0,100);
    if(confirm){
      if(Math.abs(q.point-q.targets[q.round])<=q.band){
        q.round++;sound.cue(kind==='heat'?'steam':'signal');
        if(q.round>=(kind==='heat'?3:2))finishWork(w);
      }else{ q.error=.5;sound.cue('miss'); }
    }
  }
}
function workStep(w,dt) {
  const q=w.work, s=q.s;
  q.age+=dt;q.error-=dt;
  w.workTime=.2;w.moveInput=0;
  w.x+=(s.x-39*w.face-w.x)*Math.min(1,dt*11);
  if(s.kind==='ride'){
    const r=track.roofs[s.floor], {length}=districts[w.zone].haul;
    const pressing=keys.has('KeyE');
    if(!pressing&&q.point<38)q.trip=false;
    const power=pressing&&!q.trip;
    const slope=1+Math.sin(q.progress*Math.PI*4+w.zone)*.17;
    q.point=clamp(q.point+(power?31*slope:-47)*dt,0,100);
    if(q.point===100&&!q.trip){q.trip=true;sound.cue('alarm');}
    q.speed=clamp((q.speed||0)+dt*(power?161:-68)*slope,0,207);
    const advance=Math.min(length-(r.x-r.dock),q.speed*dt);
    r.x+=advance;s.x+=advance;w.x+=advance;
    q.progress=(r.x-r.dock)/length;
    if(q.progress>.99999)finishWork(w);
  }else if(s.kind==='lever'){
    q.progress=clamp(q.progress+(keys.has('KeyE')?1:-.42)*dt/1.35,0,1);
    if(q.progress===1)finishWork(w);
  }else if(s.kind==='heat'||s.kind==='tune') {
    q.point=clamp(q.point+(right()-left())*dt*(stride()?18:39),0,100);
  }
}
function workPrompt(q) {
  if(q.error>0)return 'Мимо метки. Ещё раз!';
  switch(q.s.kind){
    case 'ride':return q.trip?'Перегрев! Отпусти E и остуди мотор':'Держи E для тяги  ·  Отпускай до красной черты, чтобы остыть  ·  ↓ к причалу';
    case 'lever':return 'Удерживай E, пока рычаг не войдёт в паз  ·  ↓ отойти';
    case 'pattern':return 'Повтори стрелки по порядку  ·  A / D или ← / →  ·  ↓ отойти';
    case 'switch':return '← / → выбор  ·  E меняет лампу и соседние  ·  Зажги все пять  ·  ↓ отойти';
    default:return '← / → к светлой метке  ·  E закрепить  ·  Shift точнее  ·  ↓ отойти';
  }
}
function steamState(w,v){
  const t=(w.time+v.phase)%v.period;
  return t<1.32?'live':t>v.period-.75?'hot':'safe';
}
function liftStep(w,dt){
  for(const [i,r] of track.roofs.entries()) if(r.kind==='lift'&&!r.trolley){
    const y=r.base+26*Math.sin(w.time*1.47+i);
    if(w.floor===i)w.y+=y-r.y;
    r.y=y;
  }
  if(track.rings.length>1){
    const first=track.rings[0];
    track.pivot=w.x<first.x+1100?first:track.rings[1];
  }
}
function land(w,floor){
  const old=w.visited;
  w.floor=floor;w.y=track.roofs[floor].y;
  w.landImpact=clamp(w.vy/730,.14,1);
  w.airTime=0;w.vy=0;w.released=false;
  if(w.landImpact>.2)sound.cue(w.zone===1?'ice':'land');
  onRoof(w,floor);
  if(track.coupler&&floor===2&&!file.done.includes('coupled')){
    w.mode='brake';w.vx=0;w.x=track.roofs[2].x+120;w.jumpBuffer=0;
    w.noticeTime=0;
  } else if(old<floor&&track.rings.some(r=>r.floor===floor)){
    notice('Красная лента! Прыгни у края и держи E.',2.4,'good');
  }
}
function runStep(w,dt){
  const direction=Number(right())-Number(left());
  w.moveInput=direction;w.jumpIntent=w.jumpBuffer>0;
  if(track.coupler&&!file.done.includes('coupled')){
    w.gap=154+19*Math.sin(w.time*1.22);track.roofs[2].x=track.hitch+w.gap;
  }
  if(direction)w.face=direction;
  if(w.coast>0)w.coast-=dt;
  else {
    const onIce=w.zone===1&&w.floor>=0;
    const accel=(w.floor<0?1620:onIce?(direction?1020:770):1990)*dt;
    const pace=stride()?314:w.floor<0?254:186;
    w.vx+=clamp(direction*pace-w.vx,-accel,accel);
  }
  w.coyote=w.floor>=0 ? .13 : Math.max(0,w.coyote-dt);
  if(w.jumpBuffer>0&&w.coyote>0) {
    w.vy=-755;w.jumpBuffer=w.coyote=0;
    w.floor=-1;
    if(direction&&Math.sign(w.vx)===direction) w.vx=direction*Math.max(222,Math.abs(w.vx));
    sound.cue('jump');
  }
  w.jumpBuffer=Math.max(0,w.jumpBuffer-dt);
  const closed=gate();
  const limit=closed?closed.x+63:track.final?track.rope+125:track.end+2;
  const oldX=w.x;
  w.x=clamp(w.x+w.vx*dt,46,limit);
  if(w.x===limit&&w.vx>0||w.x===46&&w.vx<0)w.vx=0;
  if(!track.final&&!closed&&w.x>=track.end&&w.floor===track.roofs.length-1){
    const next=encode(w.zone+1,0);
    checkpoint(next);startAt(next,{transition:true});return;
  }
  if(w.floor>=0) {
    const r=track.roofs[w.floor];
    w.step+=Math.abs(w.x-oldX)/29;
    if(w.x<r.x-5||w.x>r.x+r.width+5){
      const on=track.roofs.findIndex(q=>q!==r&&Math.abs(q.y-w.y)<1&&w.x>=q.x-5&&w.x<=q.x+q.width+5);
      if(on>=0)land(w,on);
      else w.floor=-1;
    }
  }
  for(const v of track.vents){
    const state=steamState(w,v);
    if(state==='live'&&v.last!=='live'&&Math.abs(w.x-v.x)<620)sound.cue('steam');
    v.last=state;
    if(state==='live'&&Math.abs(w.x-v.x)<30&&w.y>track.roofs[v.floor].y-91){
      fall('Перепрыгни струю или пережди выброс у решётки.');return;
    }
  }
  if(w.floor>=0)return;
  const previous=w.y;
  w.vy+=1930*dt;
  w.y+=w.vy*dt;
  if(keys.has('KeyE')&&!w.released){
    if(track.showRing&&w.x>track.pivot.x-390&&w.x<track.pivot.x-8&&w.y<414){
      grabRing(w);return;
    }
    if(track.final && w.visited>=5&&Math.abs(w.x-track.rope)<125&&w.y<492){
      w.mode='weight';w.face=1;sound.cue('grip');return;
    }
  }
  if(w.vy>=0) {
    const floor=track.roofs.findIndex(r=>previous<=r.y+1&&w.y>=r.y&&w.x>=r.x-5&&w.x<=r.x+r.width+5);
    if(floor>=0)land(w,floor);
  }
  if(w.y>683)fall(track.showRing&&Math.abs(w.x-track.pivot.x)<350?'Прыгни у красной ленты. Держи E до конца взмаха.':
    track.final&&w.x>3950?'Прыгни вправо и держи E у троса.':'Начни прыжок у кромки, не отпускай направление.');
}
function step(dt){
  const w=world;
  w.time+=dt;file.seconds+=dt;
  w.noticeTime-=dt;w.arrival-=dt;w.lineTime-=dt;w.workTime=Math.max(0,w.workTime-dt);
  w.landImpact=Math.max(0,w.landImpact-dt/.18);
  w.airTime=w.floor<0?w.airTime+dt:0;
  if(w.popup)w.popup.time-=dt;
  liftStep(w,dt);
  advanceRadio(w);
  switch(w.mode){
    case 'run':runStep(w,dt);break;
    case 'brake':case 'couple':brakeStep(dt);break;
    case 'work':workStep(w,dt);break;
    case 'swing':swingStep(w,dt);break;
    case 'weight':weightStep(w,dt);break;
    case 'crossing':crossingStep(w,dt);break;
    case 'fall':
      w.death-=dt;
      if(w.death<=0){
        const hint=w.notice;
        startAt(file.checkpoint,{respawn:true});notice(hint,1.9);
      }
      break;
  }
  const target=clamp(w.x-408+(track.final&&w.x>3700?50:0),0,track.span-1280);
  w.camera+=(target-w.camera)*Math.min(1,7*dt);
}
function promptFor(w){
  if(w.mode==='crossing')return '';
  if(w.mode==='work')return workPrompt(w.work);
  if(w.mode==='weight')return 'Держи E до зелёного сигнала';
  if(w.mode==='swing')return 'Держи E  ·  Клюв отцепится сам';
  if(w.mode==='couple')return 'Вагоны сходятся…';
  if(w.mode==='brake'){
    if(w.noticeTime>0)return w.notice;
    if(w.mustRelease)return 'Отпусти тормоз';
    return w.braking&&w.gap<=track.brakeMax?'Сейчас! Отпусти ↓':'Удерживай ↓ или S  ·  отпусти в светлой зоне';
  }
  if(w.mode==='run'){
    const s=nearestStation(w);
    if(s)return (s.kind==='lever'?'Держи E':'E')+'  ·  '+stationKinds[s.kind]+'  ·  '+s.label;
  }
  if(w.noticeTime>0)return w.notice;
  if(track.final&&w.x>3580)return 'С края прыгни вправо и держи E у троса';
  if(track.showRing&&w.x>=track.pivot.x-700&&w.x<track.pivot.x)return 'У края прыгни вправо и держи E  ·  Клюв';
  if(track.vents.some(v=>v.x>w.x-38&&v.x<w.x+335))return 'Пар  ·  пережди выброс или перепрыгни струю';
  if(w.zone===0&&w.visited===0&&w.x<450)return 'A / D или ← →  ·  Shift бег  ·  Пробел прыжок  ·  E действие';
  const r=track.roofs[w.floor];
  if(r&&r.gap>10&&r.x+r.width-w.x<260)return 'Пробел у края  ·  удерживай направление';
  if(r?.trolley)return finishedTask(track.stations.at(-1))?'Сходи вправо  ·  причал':'Дойди до пульта  ·  E запустить';
  if(r&&r.kind==='lift')return 'Подъёмник  ·  прыгни с верхней точки';
  if(!track.final&&w.x>track.end-560)return 'Вправо  ·  '+districts[w.zone+1].name;
  return '';
}
function updateHUD() {
  const w=world;
  const ready=w.mode==='brake'&&w.braking&&w.gap<=track.brakeMax;
  const part=districts[w.zone];
  const next=gate();
  const goal=w.mode==='crossing'?'Ночной путь открыт':track.coupler&&!file.done.includes('coupled')?'Вернуть вагон в состав':
    next?next.label:track.final?part.goal:'Дальше: '+districts[w.zone+1].name;
  text('goal',caption(w.zone)+' / 07   ·   '+part.name+'   /   '+goal);
  text('prompt',promptFor(w));
  byId('prompt').className='prompt '+(w.noticeTime>0?w.kind:ready?'good':'');
  if(w.lineTime>0)subtitle(w.speaker,w.line);
  else subtitle();
}
function openJournal(){
  const current=world.zone;
  const route=byId('route');
  route.replaceChildren();
  districts.forEach((zone,index)=>{
    const line=document.createElement('li');
    line.className=index<current?'done':index===current?'active':'';
    line.textContent=caption(index)+'   '+zone.name+'   ·   '+zone.goal;
    route.appendChild(line);
  });
  const task=world.work;
  const tip=task?.s.kind==='switch'?'Контакты слева направо: '+circuitHint(task.value).join(' → ')+'.':
    task?workPrompt(task):districts[current].hint;
  text('journalNote','Записи: '+evidence()+'/6. '+tip);
  show('journal');
}


// Paint mechanisms in the same world layer as Irma: no separate interaction
// windows or HTML overlays that can drift away from the actual collision box.
function paintDistrict(g,w,scene,t){
  const visible=(x,margin=220)=>x>w.camera-margin&&x<w.camera+1280+margin;
  const box=(x,y,b,h,c)=>{g.fillStyle=c;g.fillRect(x,y,b,h);};
  const line=(x,y,a,b,c,k=2)=>{
    g.strokeStyle=c;g.lineWidth=k;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke();
  };
  const bulb=(x,y,r,c)=>{
    g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  };
  const halo=(x,y,r,c,power=.3)=>{
    const glow=g.createRadialGradient(x,y,0,x,y,r);glow.addColorStop(0,c);glow.addColorStop(1,c+'00');
    g.save();g.globalAlpha*=power;box(x-r,y-r,2*r,2*r,glow);g.restore();
  };
  function label(msg,x,y,size,color,align='center',style='Oswald'){
    g.font='550 '+size+'px "'+style+'",sans-serif';
    g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.fillText(msg,x,y);
  }
  function metal(x,y,b,h){
    const c=g.createLinearGradient(x,y,x+b,y+h);
    c.addColorStop(0,'#615348');c.addColorStop(.24,'#30383c');c.addColorStop(.85,'#151e23');c.addColorStop(1,'#443933');
    box(x-2,y-2,b+4,h+4,'#10151b');box(x,y,b,h,c);
    line(x,y,x+b,y,'#b49a7a',1.5);line(x+1,y,x+1,y+h,'#8a7057',1);
  }
  function lantern(x,y,c,r=5){
    bulb(x,y,r+5,'#201e1c');bulb(x,y,r+3,'#93755e');bulb(x,y,r+1,'#151f22');
    bulb(x,y,r,c);halo(x,y,r*5,c,.38);
  }
  g.save();
  for(const [i,r] of scene.roofs.entries()){
    if(!visible(r.x,r.width+80))continue;
    const edge=r.x+r.width;
    if(r.trolley){
      const length=districts[w.zone].haul.length;
      for(const x of [r.dock-20,r.dock+length+r.width+15]){
        metal(x-10,81,20,r.y-80);line(x-48,86,x+48,86,'#ab8c67',5);
        lantern(x,87,cold,8);
      }
      for(const y of [86,101]){
        line(r.dock-50,y,r.dock+length+r.width+50,y,'#12181e',10);
        line(r.dock-50,y-4,r.dock+length+r.width+50,y-4,'#88765c',2);
      }
      for(const x of [r.x+22,edge-22]){
        line(x,101,x,r.y,'#171e24',8);line(x,111,x,r.y,'#a78158',2);
        metal(x-21,78,42,37);
        for(const y of [90,103])bulb(x,y,6,'#161c24');
      }
      for(let j=1;j<10;j++){
        const x=r.dock+j*length/10+150;
        if(!visible(x))continue;
        line(x,101,x,143,'#232b2e',5);
        lantern(x,151,x<r.x+185?cold:warm,4);
      }
    }else if(r.kind==='lift'){
      for(const x of [r.x+20,edge-20]){
        line(x,38,x,r.y,'#141c25',5);line(x-1,36,x-1,r.y,'#7f7970',1.4);
        metal(x-10,r.y-19,20,17);
      }
      for(let j=0;j<r.width-12;j+=28)line(r.x+j,r.y+4,r.x+j+13,r.y+16,'#a37f53',6);
    }
    if(r.gap>40||scene.final&&i===5){
      for(let j=1;j<=4;j++)line(edge-14*j,r.y+13,edge-14*j+9,r.y+2,'#d7ad75',5);
      if(r.gap>300){
        line(edge-42,r.y,edge-42,r.y-88,'#312a25',8);
        line(edge-42,r.y-83,edge-90,r.y-75+5*Math.sin(t*5),'#b85c48',12);
      }
    }
    if(i>0&&i%3===0&&r.kind!=='lift'&&visible(r.x+65)){
      const x=r.x+68,y=r.y;
      box(x-3,y-146,6,146,'#242325');
      metal(x-31,y-147,62,47);
      label(caption(w.zone)+'·'+caption(i),x,y-124,17,'#ddc6a9');
      lantern(x,y-157,w.visited>=i?cold:warm,4);
    }
  }
  for(const v of scene.vents) {
    if(!visible(v.x))continue;
    const y=scene.roofs[v.floor].y;
    const heat=steamState(w,v);
    metal(v.x-40,y-9,80,18);
    for(let i=-3;i<=3;i++)box(v.x+i*9-2,y-8,5,12,heat==='safe'?'#0c1618':heat==='hot'?'#c37849':'#ecd6a2');
    if(heat!=='safe')halo(v.x,y-3,60,'#fb9145',.41);
    if(heat==='live'||heat==='hot')for(let i=0;i<17;i++){
      const p=((i*.168+t*1.72)%1),x=v.x+(i%5-2)*7-15*p;
      const h=heat==='live'?126:33;
      halo(x,y-5-p*h,10+p*35,'#c7d7de',(1-p)*.64);
    }
  }
  for(const s of scene.stations){
    if(!visible(s.x))continue;
    const y=scene.roofs[s.floor].y;
    const done=finishedTask(s),color=done?cold:warm;
    const close=Math.abs(w.x-s.x)<128&&w.floor===s.floor;
    const animated=options.reduced?1:clamp((w.time-(s.opened??-2))*1.65,0,1);
    const q=w.work?.s===s?w.work:null;
    g.save();g.translate(s.x,y);
    if(s.kind!=='note'&&s.kind!=='ride'){
      const u=done?animated:q?.progress||0;
      metal(91,-168,11,166);
      metal(86,-170,21,32);
      lantern(96,-159,color,6);
      g.save();g.translate(96,-26);g.rotate(-Math.PI*.5*(1-u));
      metal(0,-5,108,10);
      for(let i=8;i<100;i+=20)box(i,-4,9,8,'#d2a268');
      g.restore();
      bulb(96,-26,13,'#121b20');bulb(96,-26,9,'#836c53');
      bulb(96,-26,5,'#292725');
    }
    if(s.kind==='note'||s.kind==='archive'){
      metal(-33,-39,66,37);box(-29,-28,58,4,'#8e755f');
      if(!done){
        g.save();g.translate(0,-40);g.rotate(-.16);
        box(-15,-21,38,22,'#d8c397');
        for(let i=0;i<3;i++)line(-11,-17+i*4,11-i*3,-17+i*4,'#685344',1);
        bulb(17,-4,5,'#8c4333');g.restore();
        halo(2,-50,37,warm,.40);
      }
    }else{
      metal(-26,-74,52,73);metal(-31,-92,62,27);box(-21,-85,42,12,'#191c1f');
      for(let i=0;i<3;i++)bulb(-13+13*i,-79,3.8,done?cold:i===1?warm:'#725748');
      if(s.kind==='key'){
        box(-19,-64,38,53,'#242624');box(-17,-62,34,49,'#131e21');
        if(!done){
          halo(0,-38,30,warm,.45);
          bulb(0,-51,9,'#d7ad72');bulb(0,-51,5,'#262727');
          line(0,-44,0,-20,'#eec78f',5);
          line(0,-21,9,-21,'#eec78f',4);line(0,-28,6,-28,'#eec78f',3);
        }
      }else if(s.kind==='heat'||s.kind==='tune'){
        bulb(0,-40,24,'#131a21');bulb(0,-40,18,'#8a6855');bulb(0,-40,13,'#1c2226');
        const a=(q?q.point/100:done?1:0)*Math.PI*1.6;
        for(let i=0;i<4;i++)line(0,-40,18*Math.cos(a+i*Math.PI/2),-40+18*Math.sin(a+i*Math.PI/2),'#c08056',4);
        bulb(0,-40,6,'#b58e66');
      }else if(s.kind==='switch'||s.kind==='pattern'){
        for(let i=-1;i<=1;i++){
          box(i*12-3,-54,6,34,'#0e161b');
          box(i*12-4,done?-52:-32,8,7,'#c6a380');
        }
      }else{
        const pull=done?1:s.kind==='ride'&&q?Math.min(1,(q.speed||0)/180):q?.progress||0;
        line(1,-39,32-65*pull,-74,'#dfba8c',6);bulb(32-65*pull,-74,9,'#984c30');bulb(1,-39,8,'#90745a');
      }
    }
    if(!done&&!q){
      const offset=s.kind==='note'?99:153;
      const sx=s.kind==='note'?0:10;
      const bright=close?paper:color;
      halo(sx,-offset,35,color,.25);
      bulb(sx,-offset,17,'#10191ee8');bulb(sx,-offset,15,bright);bulb(sx,-offset,13,'#11212a');
      label(s.kind==='note'?'✦':'E',sx,-offset,17,bright);
      if(!close&&s.kind!=='note'){
        box(-105,-offset-47,230,25,'#0a1119c9');
        label(s.label,sx,-offset-34,14,bright,'center','Golos Text');
      }
    }
    g.restore();
  }
  if(!scene.final&&visible(scene.end,400)){
    const y=scene.roofs.at(-1).y;
    metal(scene.end-20,y-221,19,218);
    metal(scene.end-163,y-220,231,51);
    label(districts[w.zone+1].name.toUpperCase()+'   ›',scene.end-47,y-194,18,paper);
    lantern(scene.end-12,y-234,cold);
  }
  if(w.mode==='work'){
    const q=w.work;
    const c=q.error>0?'#ec9a70':cold;
    const ox=clamp(w.x-w.camera+160,412,870);
    g.save();g.translate(w.camera+ox,110);
    box(-272,0,544,142,'#080e15ef');box(-271,0,542,2,'#a98c65');
    box(-270,140,540,1,'#89775d');
    for(const i of [-1,1])for(const j of [9,133])bulb(i*262,j,2.7,'#967f64');
    label(q.s.label.toUpperCase(),0,26,21,paper);
    const info=msg=>label(msg,0,117,15,c,'center','Golos Text');
    if(q.s.kind==='ride'){
      box(-195,52,390,13,'#484440');box(-195,52,390*q.progress,13,cold);
      box(-195,77,390,10,'#402e2c');box(-195,77,3.9*q.point,10,q.point>=80?'#dc7145':warm);
      line(185,72,185,93,'#ed7752',4);
      info(q.trip?'ОТПУСТИ E  ·  ОХЛАЖДЕНИЕ':'ПЕРЕПРАВА   '+Math.floor(q.progress*100)+' %    /    НАГРЕВ   '+Math.ceil(q.point)+' %');
    }else if(q.s.kind==='lever') {
      box(-187,65,374,13,'#484440');box(-187,65,374*q.progress,13,c);
      line(-187+374*q.progress,55,-187+374*q.progress,85,paper,4);
      info('УДЕРЖИВАЙ   E');
    }else if(q.s.kind==='pattern'){
      for(let i=0;i<q.pattern.length;i++){
        const x=(i-(q.pattern.length-1)/2)*56;
        const color=i<q.round?cold:i===q.round?warm:'#817f7d';
        box(x-20,49,40,39,i===q.round?'#705338':'#17232b');
        line(x-19,89,x+19,89,color,2);
        label(q.pattern[i]===1?'→':'←',x,68,25,color,'center','Golos Text');
      }
      info('ПОВТОРИ   ·   '+q.round+' / '+q.pattern.length);
    }else if(q.s.kind==='switch'){
      for(let i=0;i<5;i++){
        const x=(i-2)*67,on=q.value&(1<<i);
        lantern(x,66,on?cold:'#41362e',10);
        if(on)label('✓',x,66,14,'#162124','center','Golos Text');
        if(q.cursor===i)line(x-19,92,x+19,92,warm,3);
      }
      const hint=circuitHint(q.value);
      info(q.age>6||q.turns>=3?'СЛЕВА НАПРАВО   ·   '+hint.join('  →  '):'ЗАЖГИ ПЯТЬ ЛАМП');
    }else {
      const px=n=>-203+n*4.06;
      const aim=q.targets[q.round];
      box(-203,59,406,22,'#3b3e40');
      box(px(aim-q.band),55,8.12*q.band,30,'#709d91');
      for(let i=0;i<=100;i+=2)line(px(i),81,px(i),i%10===0?66:76,'#e1d3bb81',1.5);
      line(px(aim),58,px(aim),80,'#f6edd6',2);
      line(px(q.point),47,px(q.point),94,warm,5);bulb(px(q.point),49,5,warm);
      info((q.s.kind==='heat'?'КОНТУР   '+(q.round+1)+' / 3':'ЧАСТОТА   '+(q.round+1)+' / 2')+'     ·     E   ЗАКРЕПИТЬ');
    }
    g.restore();
  }
  g.restore();
}

function pause() {
  if (screenName !== 'hud' && screenName !== 'cinema') return;
  beforePause = screenName;
  const retry = document.querySelector('[data-action="retry"]');
  retry.hidden = beforePause !== 'hud';
  show('pause');
}

function act(action) {
  sound.unlock(options);
  switch (action) {
    case 'new':
      newRun();
      startFilm(intro);
      break;
    case 'continue': startAt(file.checkpoint); break;
    case 'skip': endFilm(); break;
    case 'pause': pause(); break;
    case 'journal': openJournal(); break;
    case 'settings':
      beforeSettings = screenName;
      refreshSettings();
      show('settings');
      break;
    case 'back': show(beforeSettings); break;
    case 'resume': show(screenName === 'journal' ? 'hud' : beforePause); resumeVoice(); if (screenName === 'cinema') resumeScore(); break;
    case 'retry': startAt(file.checkpoint); break;
    case 'menu': show('home'); break;
    case 'repeat':
      newRun();
      startAt(0);
      break;
    case 'mute':
      if (!options.volume) {
        options.volume = 65;
        options.sound = true;
      } else options.sound = !options.sound;
      syncOptions();
      break;
  }
}

function syncOptions() {
  save();
  refreshSettings();
  sound.unlock(options);
  sound.cue('tick');
}

for (const key of ['sound', 'voice', 'subs', 'reduced', 'volume']) {
  byId(key)?.addEventListener('input', event => {
    const input = event.target;
    if (key === 'volume') {
      options.volume = Number(input.value);
      options.sound = options.volume > 0;
    } else {
      options[key] = input.checked;
      if (key === 'sound' && options.sound && options.volume === 0) options.volume = 65;
    }
    syncOptions();
  });
}
for (const button of document.querySelectorAll('button[data-action]')) {
  button.addEventListener('click', () => act(button.dataset.action));
  button.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && button.closest('.choices')) button.focus({ preventScroll: true });
  });
}

function selectRow(direction) {
  const controls = [...byId(screenName).querySelectorAll('button:not([hidden]), input')];
  const index = controls.indexOf(document.activeElement);
  controls[(index + direction + controls.length) % controls.length]?.focus({ preventScroll: true });
  sound.cue('tick');
}

addEventListener('keydown', event => {
  if (screenName === 'loading' || event.ctrlKey || event.metaKey || event.altKey) return;
  const code = event.code;
  if (code === 'Escape') {
    event.preventDefault();
    if (event.repeat) return;
    if (screenName === 'settings') act('back');
    else if (screenName === 'pause' || screenName === 'journal') act('resume');
    else if (screenName === 'finish') act('menu');
    else pause();
    return;
  }
  if (code === 'Tab' && ['journal', 'hud'].includes(screenName)) {
    event.preventDefault();
    if (!event.repeat && world.mode !== 'crossing') act(screenName === 'hud' ? 'journal' : 'resume');
    return;
  }
  if (screenName === 'cinema') {
    if (['Space', 'Enter', 'NumpadEnter'].includes(code)) {
      event.preventDefault();
      if (!event.repeat) endFilm();
    }
    return;
  }
  if (screenName === 'hud') {
    if (['ArrowLeft','ArrowRight','KeyA','KeyD','ArrowDown','KeyS','Space','KeyE','KeyR','ShiftLeft','ShiftRight'].includes(code)) {
      event.preventDefault();
      if (event.repeat || world.mode === 'crossing') return;
      keys.add(code);
      if (code === 'KeyR') { startAt(file.checkpoint,{respawn:true}); return; }
      if (world.mode === 'work') { workInput(world,code); return; }
      if (code === 'Space' && world.mode === 'run') world.jumpBuffer = .15;
      if (code === 'KeyE' && world.mode === 'run') beginWork(world,nearestStation(world));
    }
    return;
  }
  if (code === 'ArrowUp' || code === 'ArrowDown') {
    event.preventDefault();
    selectRow(code === 'ArrowDown' ? 1 : -1);
  } else if (code === 'Enter' || code === 'NumpadEnter') {
    event.preventDefault();
    const current = document.activeElement;
    if (!event.repeat && current.matches('button, input[type="checkbox"]')) current.click();
  } else if (event.repeat && code === 'Space') event.preventDefault();
});
addEventListener('keyup', event => keys.delete(event.code));
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    sound.pause();
  }
  lastTime = performance.now();
});

function frame(now) {
  const elapsed = Math.max(0, (now - lastTime) / 1000);
  const dt = Math.min(elapsed, .08);
  lastTime = now;
  if (screenName === 'home' || screenName === 'finish' ||
      (screenName === 'settings' && beforeSettings === 'home')) {
    menuTime += dt;
    artwork.home(options.reduced ? 0 : menuTime);
  } else if (screenName === 'cinema') {
    frameFilm(Math.min(elapsed, .3));
  } else if (screenName === 'hud') {
    accumulator += dt;
    const delta = 1 / 120;
    while (accumulator >= delta && screenName === 'hud') {
      step(delta);
      accumulator -= delta;
    }
    if (screenName === 'hud') {
      sound.advance(dt, world.mode === 'crossing', world.zone, world.vx, world.floor >= 0, world.footPhase);
      updateHUD();
      artwork.level(world, track, options.reduced);
    } else accumulator = 0;
  }
  requestAnimationFrame(frame);
}

Promise.all([artwork.ready, window.zariCinema?.ready]).then(() => {
  byId('loading').hidden = true;
  show('home');
  requestAnimationFrame(frame);
}).catch(() => {
  text('loading', 'Не удалось открыть иллюстрации. Проверь папку art и обнови страницу.');
});
