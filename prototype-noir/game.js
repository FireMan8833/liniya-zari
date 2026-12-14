'use strict';

const byId = id => document.getElementById(id);
const pages = ['home', 'settings', 'cinema', 'hud', 'pause', 'journal', 'finish'];
const gameKey = 'liniya-zari.noir.v2';
const sound = railwaySound;
const keys = new Set();
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const defaults = {
  volume: 65, sound: true, voice: true, subs: true,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
};
const file = { options: defaults, checkpoint: null, done: [], seconds: 0 };
try {
  // Geometry is incompatible with v1. Only personal settings may cross
  // versions, never a roof number, elapsed time or repaired machine.
  const current = localStorage.getItem(gameKey);
  const saved = current ? JSON.parse(current) :
    { options: JSON.parse(localStorage.getItem('liniya-zari.noir.v1'))?.options };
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
  if (name !== 'hud') { delete document.body.dataset.exchange; delete document.body.dataset.speech; }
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


// The night route: climbs, broken spans, optional upper paths and a descent
// to the final switch. Each bay has one job, not a row of identical locks.
// A tile is [length, roof height, clear gap]; shelves are one-way floors
// [supporting tile, local x, width, rise]. Their numbering never enters saves.
const districts = [
  {
    name:'Крыши Орсо',goal:'Ответить Авраму',
    hint:'У дежурного поста висит ключ. Сочетай шаг и прыжок. По узким балкам над вагонами можно добраться до записок.',
    tiles:[[840,476,70],[495,405,56],[410,335,81],[601,415,80],[554,502,0],[735,502,55],[410,443,72],[462,371,60],[554,450,0],[565,450,73],[490,370,76],[599,313,78],[550,391,77],[610,490,0],[520,490]],
    stations:[
      [0,.72,'key','Ключ обходчицы','Разводной ключ Аврама. Гравировка: «Если замёрзло — не ломай».'],
      [3,.65,'lever','Заклинивший люк','Крышка поднялась. Дальше можно идти поверх вагонов.'],
      [5,.42,'note','Окно № 40','На стекле пальцем выведено: «Дед, оставь свет. Я найду вагон».'],
      [9,.61,'tune','Антенна хвоста','Частоту нашла. Аврам держит связь с последним вагоном.']
    ],
    shelves:[[4,156,380,107],[5,68,335,127],[5,445,95,101]],
    lines:[],vents:[],lifts:[7],route:'На верхних мостках лежит письмо. Спустись с них клавишей ↓.'
  },
  {
    name:'Ледяной док',goal:'Отогреть стрелку в доке',
    hint:'Балкон над ледяным доком выше основного пути. Прыгай на перила снизу. За обогревателем лёд перестаёт скользить.',
    tiles:[[810,431,97],[430,354,80],[578,421,44],[420,497,62],[420,438,77],[506,370,66],[627,298,85],[527,417,85],[701,501,0],[617,501,85],[418,422,56],[587,380,78],[610,455,71],[390,393,78],[440,328,80],[615,451,0],[392,451]],
    stations:[
      [2,.49,'heat','Рубашка обогрева','Лёд оттаял. Тёплая сталь снова держит подошвы.'],
      [6,.49,'pattern','Ручная стрелка','Шплинты вошли в пазы. Теперь питанию есть куда идти.'],
      [8,.56,'note','График дежурств','Вахта в доке закончилась три дня назад. Новую почему-то не назначили.'],
      [11,.54,'switch','Два контура дока','Входной и выходной контуры замкнуты. Верхний подъёмник заработал.']
    ],
    shelves:[[8,175,339,110],[8,593,273,132],[9,254,152,105]],
    lines:[[0,'l3_a'],[1,'l3_ice']],vents:[],lifts:[4,13],
    route:'Лёд гасит торможение. Выше теплее, а ещё там висит журнал смен.'
  },
  {
    name:'Паровой цех',goal:'Отвести пар от фермы',
    hint:'Шипение предупреждает о выбросе. У котла дай стрелке войти в белую метку и отпусти E. На втором участке есть обход над трубами.',
    tiles:[[814,501,60],[550,420,65],[505,338,70],[402,415,83],[632,502,0],[720,502,74],[402,432,69],[594,359,54],[515,438,70],[444,504,0],[712,504,0],[644,504,70],[355,431,57],[429,374,60],[624,299,82],[605,451,70],[539,502]],
    stations:[
      [2,.49,'bleed','Сброс давления','Первый котёл остыл. За ним можно пройти прямо над клапаном.'],
      [7,.43,'heat','Распределитель пара','Поток ушёл в боковой коллектор. Обратная труба всё ещё горячая.'],
      [10,.62,'note','Записка механика','«Если пустить пар в голову, в хвосте замёрзнут дети. Оставь байпас открытым».'],
      [14,.47,'bleed','Обратный клапан','Контуры уравнены. Услышала, как натянулся трос снаружи.']
    ],
    shelves:[[9,155,271,101],[10,65,338,126],[10,492,299,126],[11,168,220,104]],
    lines:[[0,'r_vent']],vents:[[0,.53],[1,.49],[4,.54],[5,.5],[8,.56],[10,.36],[11,.53],[13,.52],[15,.47]],lifts:[6,12],
    route:'Развилка: пережди выброс внизу или поднимись на верхние трубы.'
  },
  {
    name:'Подвесные фермы',goal:'Переправить инструменты',
    hint:'Перед провалом прыгни у ленты с зажатой E. Клюв отцепится сам. На клеть подавай ток короткими нажатиями с накатом.',
    tiles:[[767,492,64],[415,405,65],[471,341,55],[582,430,490],[492,430,58],[597,364,63],[401,301,91],[565,418,75],[666,507,0],[663,507,68],[409,431,82],[540,368,80],[674,430,490],[592,430,60],[396,362,59],[554,448,0],[511,448]],
    stations:[
      [1,.55,'pattern','Таль первого крана','Трос натянут. У края колышется лента.'],
      [5,.58,'relay','Поворотная балка','Стрела смотрит поперёк разрыва. Следующий кран уже виден.'],
      [8,.72,'note','Бирка на тросе','«Не списывать. Второй крюк держит нагрузку с тройным запасом».'],
      [11,.45,'switch','Питание лебёдки','Контакторы сработали. Сначала кольцо, потом клеть до самого вагона.']
    ],
    shelves:[[8,180,270,99],[8,549,289,128],[9,235,201,101]],
    lines:[[0,'l2_b'],[3,'r_grapple']],vents:[],lifts:[6,10],route:'У фермы можно подняться за биркой на верхний трос.'
  },
  {
    name:'Беглый вагон',goal:'Вернуть последний вагон',
    hint:'На третьем вагоне удерживай ↓ или S и отпусти в светлой зоне. Дальше поднимись к перехватчику: оттуда видно хвост.',
    tiles:[[680,426,110],[610,410,154],[630,410,0],[561,410,74],[386,345,64],[565,448,63],[434,507,0],[788,507,0],[612,507,66],[403,439,60],[421,365,73],[530,309,83],[583,414,81],[545,491,68],[491,407,60],[589,337,75],[620,443]],
    stations:[
      [3,.55,'lever','Страховочный захват','Состав цел. На цепи след от инструмента.'],
      [7,.44,'note','Свинцовая пломба','Не оплавилась. Её аккуратно срезали со стороны машиниста.'],
      [9,.55,'bleed','Тормозная магистраль','Давление растёт в обе стороны. Теперь состав не разорвёт.'],
      [11,.57,'tune','Частота диспетчера','Кто-то перехватил линию. Я узнаю этот голос.'],
      [15,.50,'relay','Переход на пост','След срезанной пломбы ведёт в архив диспетчерской.']
    ],
    shelves:[[6,182,244,99],[7,64,329,128],[7,479,346,111],[8,104,224,112]],
    lines:[[0,'r12_0b']],vents:[[5,.5],[7,.53],[8,.55],[12,.5],[14,.48]],lifts:[],
    route:'Перила спасут от горячего пара. На верхней площадке блестит кусочек свинца.'
  },
  {
    name:'Сигнальный двор',goal:'Вернуть маршрут на карту',
    hint:'В архиве осталось подтверждение подлога. Восстанови схему маршрута, пройди по балкону или нижней линии и зажги семафор.',
    tiles:[[821,465,65],[522,382,60],[460,302,84],[665,406,71],[502,497,72],[385,425,57],[477,371,63],[558,307,72],[536,423,85],[489,515,0],[695,515,0],[645,515,58],[378,447,61],[415,386,56],[478,311,70],[633,438,80],[498,511,61],[583,446,69],[546,375,65],[634,453]],
    stations:[
      [0,.65,'archive','Журнал Гильдии','Орсо исключили из расписания ещё до аварии. Дед, ты слышал?'],
      [3,.53,'relay','Вырванный маршрут','Путь на схеме не кончается. За линией разрыва есть поворот.'],
      [7,.48,'tune','Архив Зари','Карта открыта. Тео смог разобрать подпись.'],
      [10,.41,'note','Белый сигнал','Кто-то ответил с дальнего поста прежде, чем мы отправили позывной.'],
      [14,.47,'switch','Выходной семафор','Ночная линия отвечает. Белый сигнал горит даже без питания.'],
      [18,.47,'pattern','Резервная муфта','Питание погасло. Остался ручной привод у моста.']
    ],
    shelves:[[9,176,286,109],[10,45,318,129],[10,450,310,118],[11,155,241,104]],
    lines:[],vents:[[4,.52],[10,.52],[11,.47],[15,.55],[17,.48]],lifts:[5,12,16],
    route:'Верхний обход минует пар. На балконе осталась запись, которой нет в архиве.'
  },
  {
    name:'Ночная стрелка',goal:'Опустить мост для Орсо',
    hint:'Выровняй замки. У красной ленты держи E в прыжке. С нижних мостков прыгни к тросу и повисни на нём всем весом.',
    tiles:[[680,480,105],[615,405,95],[665,331,40],[480,430,490],[410,430,120],[370,488]],
    stations:[[1,.56,'relay','Ручной привод моста','Ручной привод на той стороне. Клюв, нам пора!']],
    lines:[[0,'r12_3a'],[2,'r12_3b']], vents:[], lifts:[],shelves:[]
  }
];
const freight=districts[3];
freight.haul={floor:freight.tiles.length,length:2570};
freight.stations.push([freight.tiles.length,.58,'ride','Канатная клеть','Опора под ногами. Сходи по правому борту.']);
freight.tiles.push([358,448,0],[535,448]);

const COMPLETE = 700;
const track = { roofs:[], hitch:1320, pivot:{x:2845,y:123}, rope:4170,
  brakeStart:154, brakeMin:22, brakeMax:72, closedGap:25, paint:paintDistrict };
const stationKinds = {relay:'Перевести',bleed:'Сбросить',ride:'Запустить',key:'Взять',lever:'Потянуть',note:'Прочитать',archive:'Вскрыть',heat:'Повернуть',tune:'Настроить',pattern:'Снять замок',switch:'Соединить'};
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
  track.shelves=part.shelves.map(([floor,offset,width,rise],i)=>({
    x:track.roofs[floor].x+offset,y:track.roofs[floor].base-rise,width,floor,index:1000+i,kind:'shelf'
  }));
  const note=track.stations.find(s=>s.kind==='note');
  if(note&&track.shelves.length) {
    const shelf=track.shelves[1];
    note.floor=shelf.index;
    note.x=shelf.x+shelf.width*.53;
  }
  track.vents=part.vents.map((data,index)=>({x:point(data),floor:data[0],phase:index*.93,period:3.85+.22*(index%3)}));
  track.inspector=window.noirInspectors?.create(zone,track.roofs);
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
// The audio id is always paired with its own transcribed text. Exchanges
// take focus; fleeting gameplay tips stay on the radio while Irma moves.
function radio(...clips) {
  for(const id of clips) {
    const clip=window.noirLines?.[id];
    if(clip)world.queue.push({...clip,id});
  }
}
function say(speaker,line,time,voiceId) {
  world.speaker=speaker;
  world.line=line;
  world.lineTime=time;
  world.speech=voiceId||'';
  if(voiceId)startVoice(voiceId);
}
function advanceRadio(w) {
  const audible=dialogueAudio&&!dialogueAudio.paused&&!dialogueAudio.ended&&!dialogueAudio.muted;
  if(w.lineTime>0||audible&&w.lineTime> -3)return;
  w.speech='';
  if(w.queue.length){
    const clip=w.queue.shift();
    say(clip.speaker,clip.line,clip.time+.15,clip.id);
  }else if(w.mode==='exchange')endExchange(w);
}
function exchange(...clips) {
  const w=world;
  if(!clips.some(id=>window.noirLines?.[id])||(!options.subs&&(!options.sound||!options.voice||!options.volume)))return;
  w.mode='exchange';
  w.vx=0;w.jumpBuffer=0;
  keys.clear();
  radio(...clips);
  advanceRadio(w);
}
function endExchange(w){
  if(w.mode!=='exchange')return;
  w.queue=[];w.speech='';w.lineTime=0;
  w.mode='run';keys.clear();
  stopVoice();
  subtitle();
  delete document.body.dataset.speech;
  delete document.body.dataset.exchange;
  w.arrival=.6;
}

function surfaceAt(index) {
  return index>=1000 ? track.shelves[index-1000] : track.roofs[index];
}
function onRoof(w,index) {
  if(index>=1000)return;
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
  const carryRadio=flags.transition&&world ? {
    speaker:world.speaker,line:world.line,lineTime:world.lineTime,speech:world.speech,queue:world.queue.slice()
  }:null;
  if(!carryRadio)stopVoice();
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
  if(carryRadio)Object.assign(world,carryRadio);
  if(flags.respawn) world.visited=on;
  onRoof(world,on);
  show('hud');
  for(const key of carryKeys)keys.add(key);
  if(zone===0&&on===0&&!flags.respawn&&!file.done.length)exchange('r_start','r_start2');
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
  const talking=dialogueAudio&&!dialogueAudio.paused&&!dialogueAudio.ended&&!dialogueAudio.muted;
  if(w.crossing>=9.05&&!w.ending&&!w.queue.length&&w.lineTime<=0&&(!talking||w.lineTime<=-3)){
    w.ending=true;
    const finish=byId('finish');
    const p=finish.querySelector('p');
    if(p){
      if(!p.dataset.original)p.dataset.original=p.textContent;
      p.textContent=p.dataset.original;
      const lit=window.noirInspectors?.circuits()||0;
      if(lit===3)p.textContent='Из окна № 40 Ирме машет девочка. По бумагам в вагоне никого не было. Теперь Ирме надо выяснить, кто вычеркнул из расписания весь Орсо ещё до аварии.';
      const intro = document.createElement('span');
      intro.style.cssText='display:block;color:var(--gold);font-size:.84em;margin-top:1em';
      const seconds=Math.round(file.seconds);
      intro.textContent='В пути: '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+'   ·   Найдено записей: '+evidence()+'/6';
      if(lit)intro.textContent+='   ·   Окно № 40: '+lit+'/3';
      p.appendChild(intro);
      const closing=window.noirLines?.r12_ep3;
      if(options.subs&&closing){
        const caption=document.createElement('span');
        caption.style.cssText='display:block;color:var(--ink);font-size:.82em;line-height:1.45;margin-top:.7em';
        caption.textContent=closing.speaker+': '+closing.line;
        p.appendChild(caption);
      }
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
  if(s.kind==='bleed'){
    work.point=0;work.band=w.zone===2&&s.order===0?12:w.zone===2?9:7;
    work.targets=[49+(seed%14),74-(seed%11),39+(seed%19)];
    work.required=s.order===0?2:3;work.pressing=false;
  }
  if(s.kind==='relay'){
    const size=w.zone===3?3:w.zone===4?4:5;
    work.cursor=0;
    work.rotors=Array.from({length:size},(_,i)=>1+((seed+7*i)%3));
    work.angled=Array.from({length:size+1},(_,i)=>i===0||i===size?0:((seed+i)%2?1:-1));
    work.cascade=w.zone>=5;
  }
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

  s.opened=w.time;
  w.work=null;
  w.mode='run';
  w.workTime=.35;
  w.jumpBuffer=0;
  w.popup={x:s.x,y:surfaceAt(s.floor).y,time:1.1};
  if(s.kind==='archive')exchange('s6','e1','e2');
  if(s.kind==='tune'&&w.zone===4)exchange('r12_1c','r12_2c');
  if(s.kind==='tune'&&w.zone===5)radio('r12_3c');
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
  if(kind==='relay'){
    const count=q.rotors.length;
    if(dir){q.cursor=(q.cursor+dir+count)%count;sound.cue('tick');}
    if(confirm){
      q.rotors[q.cursor]=(q.rotors[q.cursor]+1)%4;
      if(q.cascade&&q.cursor+1<count)q.rotors[q.cursor+1]=(q.rotors[q.cursor+1]+3)%4;
      q.turns++;sound.cue('switch');
      if(q.rotors.every(n=>n===0))finishWork(w);
    }
  }else if(kind==='pattern' && dir){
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
  if(s.kind==='bleed'){
    const pressing=keys.has('KeyE');
    if(pressing&&!q.venting) {
      q.point=Math.min(100,q.point+dt*(31+w.zone*2+q.round*8));
      if(q.point===100){q.venting=true;q.error=.7;sound.cue('steam');}
    }
    if(!pressing&&q.pressing){
      if(!q.venting&&Math.abs(q.point-q.targets[q.round])<=q.band){
        q.round++;sound.cue('signal');
        if(q.round===q.required){finishWork(w);return;}
      }else{q.error=.53;sound.cue('miss');}
      q.point=0;q.venting=false;
    }
    q.pressing=pressing;
  }else if(s.kind==='ride'){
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
    case 'relay':return q.cascade?'← / → выбор  ·  E вращает звено и соседа справа  ·  Веди рельс слева направо':'← / → выбор  ·  E повернуть  ·  Соедини рельс по меткам  ·  ↓ отойти';
    case 'bleed':return q.venting?'Отпусти E и попробуй снова':'Держи E  ·  Отпусти внутри светлой полосы  ·  ↓ отойти';
    case 'ride':return q.trip?'Перегрев! Отпусти E и остуди мотор':'Держи E для тяги  ·  Отпускай до красной черты, чтобы остыть  ·  ↓ к причалу';
    case 'lever':return 'Удерживай E, пока рычаг не войдёт в паз  ·  ↓ отойти';
    case 'pattern':return 'Повтори стрелки по порядку  ·  A / D или ← / →  ·  ↓ отойти';
    case 'switch':return '← / → выбор  ·  E меняет лампу и соседние  ·  Зажги все пять  ·  ↓ отойти';
    default:return '← / → к светлой метке  ·  E закрепить  ·  Shift точнее  ·  ↓ отойти';
  }
}
function steamState(w,v){
  if(w.zone===2&&((v.floor===4&&finishedTask(track.stations[0]))||
      (v.floor===8&&finishedTask(track.stations[1]))||(v.floor===15&&finishedTask(track.stations[3]))))return 'safe';
  if(w.zone===4&&v.floor===12&&finishedTask(track.stations[2]))return 'safe';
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
  w.floor=floor;w.y=surfaceAt(floor).y;
  w.landImpact=clamp(w.vy/730,.14,1);
  w.airTime=0;w.vy=0;w.released=false;
  if(w.landImpact>.2)sound.cue(w.zone===1?'ice':'land',w.landImpact);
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
  if(track.inspector)window.noirInspectors.advance(track.inspector,w,dt);
  if(track.coupler&&!file.done.includes('coupled')){
    w.gap=154+19*Math.sin(w.time*1.22);track.roofs[2].x=track.hitch+w.gap;
  }
  if(direction)w.face=direction;
  if(w.coast>0)w.coast-=dt;
  else {
    const onIce=w.zone===1&&w.floor>=0&&w.floor<1000&&!finishedTask(track.stations[0]);
    const accel=(w.floor<0?1620:onIce?(direction?1020:770):1990)*dt;
    const pace=track.inspector?.drag>0 ? 93 : stride()?314:w.floor<0?254:214;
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
    const r=surfaceAt(w.floor);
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
    const touches=r=>previous<=r.y+1&&w.y>=r.y&&w.x>=r.x-5&&w.x<=r.x+r.width+5;
    const shelf=w.drop>0?null:track.shelves.find(touches);
    const floor=shelf?shelf.index:track.roofs.findIndex(touches);
    if(floor>=0)land(w,floor);
  }
  if(w.y>683)fall(track.showRing&&Math.abs(w.x-track.pivot.x)<350?'Прыгни у красной ленты. Держи E до конца взмаха.':
    track.final&&w.x>3950?'Прыгни вправо и держи E у троса.':'Начни прыжок у кромки, не отпускай направление.');
}
function step(dt){
  const w=world;
  w.time+=dt;file.seconds+=dt;
  w.drop=Math.max(0,(w.drop||0)-dt);
  w.noticeTime-=dt;w.arrival-=dt;w.lineTime-=dt;w.workTime=Math.max(0,w.workTime-dt);
  w.landImpact=Math.max(0,w.landImpact-dt/.18);
  w.airTime=w.floor<0?w.airTime+dt:0;
  if(w.popup)w.popup.time-=dt;
  if(w.mode==='exchange'){
    advanceRadio(w);
    return;
  }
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
  if(w.mode==='crossing'||w.mode==='exchange')return '';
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
    const inspectorHint=track.inspector&&window.noirInspectors.hint(track.inspector,w);
    if(inspectorHint)return inspectorHint;
  }
  if(w.noticeTime>0)return w.notice;
  if(track.final&&w.x>3580)return 'С края прыгни вправо и держи E у троса';
  if(track.showRing&&w.x>=track.pivot.x-700&&w.x<track.pivot.x)return 'У края прыгни вправо и держи E  ·  Клюв';
  if(w.floor>=1000)return 'Верхняя балка  ·  ↓ спуститься  ·  Пробел перейти на следующую';
  if(track.shelves[0]&&w.x>=track.shelves[0].x-345&&w.x<track.shelves[0].x+110)
    return 'Развилка  ·  Прыгни на балку за записью или иди внизу';
  if(track.vents.some(v=>v.x>w.x-38&&v.x<w.x+335&&steamState(w,v)!=='safe'))return 'Пар  ·  пережди выброс или перепрыгни струю';
  if(w.zone===0&&w.visited===0&&w.x<450)return 'A / D или ← →  ·  Shift бег  ·  Пробел прыжок  ·  E действие';
  const r=surfaceAt(w.floor);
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
  if(w.lineTime>0){
    const kind=w.mode==='exchange'?'scene':'radio';
    if(document.body.dataset.exchange!==kind)document.body.dataset.exchange=kind;
    if(document.body.dataset.speech!==w.speech)document.body.dataset.speech=w.speech||'';
    subtitle(w.speaker,w.line);
  }
  else {
    if(document.body.dataset.speech)delete document.body.dataset.speech;
    if(document.body.dataset.exchange)delete document.body.dataset.exchange;
    subtitle();
  }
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
  const lit=window.noirInspectors?.circuits()||0;
  const side=lit===3?' В окне № 40 снова горит свет.':lit||track.inspector?
    ' Вагон № 40: '+lit+'/3.'+(track.inspector&&!track.inspector.off?
      ' У пульта внизу нажми E, когда глаз Смотрителя между белыми метками.':''):'';
  text('journalNote','Записи: '+evidence()+'/6. '+tip+side);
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
    if(r.gap>10||scene.final&&i===5){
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
  // Service beams can be jumped through from below. Their luminous top
  // edge, cable anchors and exposed diagonal braces separate the two routes.
  for(const ledge of scene.shelves) {
    const {x,y,width}=ledge;
    if(!visible(x,width+120))continue;
    for(const edge of [x+14,x+width-14]){
      line(edge,15,edge,y,'#14222b',4);
      line(edge+1,0,edge+1,y,'#756b5a',1);
      metal(edge-9,y-14,18,16);
      bulb(edge,y-7,3,'#9b8c76');
    }
    const panels=Math.max(2,Math.floor(width/57));
    for(let i=0;i<panels;i++){
      const left=x+i*width/panels,right=x+(i+1)*width/panels;
      line(left,y+5,(left+right)*.5,y+29,'#14222c',7);
      line((left+right)*.5,y+29,right,y+5,'#14222c',7);
      line(left,y+4,(left+right)*.5,y+28,'#85765c',1);
    }
    metal(x,y,width,8);line(x,y,x+width,y,'#e1c390',2);
    line(x,y+30,x+width,y+30,'#1a272e',6);line(x,y+28,x+width,y+28,'#9a815f',1);
    for(const edge of [x+7,x+width-7])lantern(edge,y+17,cold,3);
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
  if(scene.inspector)window.noirInspectors.paint(g,scene.inspector,w,options.reduced,{box,bulb,halo,label,metal,line});
  for(const s of scene.stations){
    if(!visible(s.x))continue;
    const y=surfaceAt(s.floor).y;
    const done=finishedTask(s),color=done?cold:warm;
    const close=Math.abs(w.x-s.x)<128&&w.floor===s.floor;
    const animated=options.reduced?1:clamp((w.time-(s.opened??-2))*1.65,0,1);
    const q=w.work?.s===s?w.work:null;
    g.save();g.translate(s.x,y);
    if(['pattern','lever','switch'].includes(s.kind)){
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
      }else if(s.kind==='heat'||s.kind==='tune'||s.kind==='bleed'){
        bulb(0,-40,24,'#131a21');bulb(0,-40,18,'#8a6855');bulb(0,-40,13,'#1c2226');
        const a=(q?q.point/100:done?1:0)*Math.PI*1.6;
        for(let i=0;i<4;i++)line(0,-40,18*Math.cos(a+i*Math.PI/2),-40+18*Math.sin(a+i*Math.PI/2),'#c08056',4);
        bulb(0,-40,6,'#b58e66');
      }else if(s.kind==='switch'||s.kind==='pattern'||s.kind==='relay'){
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
    const actorX=w.x-w.camera;
    const ox=w.y<395 ? clamp(actorX+(actorX<640?347:-347),290,990) : clamp(actorX+160,412,870);
    g.save();g.translate(w.camera+ox,110);
    box(-272,0,544,142,'#080e15ef');box(-271,0,542,2,'#a98c65');
    box(-270,140,540,1,'#89775d');
    for(const i of [-1,1])for(const j of [9,133])bulb(i*262,j,2.7,'#967f64');
    label(q.s.label.toUpperCase(),0,26,21,paper);
    const info=msg=>label(msg,0,117,15,c,'center','Golos Text');
    if(q.s.kind==='relay'){
      const count=q.rotors.length;
      const span=68;const left=-count*span/2;
      for(let i=0;i<count;i++){
        const turn=q.rotors[i],cx=left+span*(i+.5);
        const ay=q.angled[i]*10,by=q.angled[i+1]*10;
        const chosen=q.cursor===i;
        box(cx-31,39,62,60,chosen?'#3a3430':'#15232b');
        line(cx-32,101,cx+32,101,chosen?warm:'#605e52',chosen?3:1);
        for(const [x,dy] of [[cx-32,ay],[cx+32,by]])bulb(x,69+dy,3,paper);
        g.save();g.translate(cx,69);g.rotate(turn*Math.PI/2);
        const rail=turn===0?cold:'#c49367';
        for(const shift of [-3,3]){
          line(-27,ay+shift,0,shift,rail,2.4);
          line(0,shift,27,by+shift,rail,2.4);
        }
        bulb(19,by*.7,4,rail);
        line(12,by*.44-4,19,by*.7,rail,2);line(12,by*.44+4,19,by*.7,rail,2);
        g.restore();
        if(turn===0)bulb(cx,69,4,'#e4f9ea');
      }
      const aligned=q.rotors.filter(n=>!n).length;
      info(q.age>8?'СЛЕВА НАПРАВО   ·   СВЕТЛАЯ ТОЧКА СПРАВА':'СОВМЕСТИ РЕЛЬСЫ   '+aligned+' / '+count);
    }else if(q.s.kind==='bleed'){
      const px=n=>-203+n*4.06;
      const target=q.targets[q.round];
      box(-203,59,406,18,'#3b3e40');
      box(-203,59,4.06*q.point,18,q.point>target+q.band?'#b65740':'#80694f');
      box(px(target-q.band),54,q.band*8.12,28,'#729188');
      for(const value of [target-q.band,target+q.band])line(px(value),50,px(value),86,paper,2);
      line(px(q.point),47,px(q.point),90,warm,5);bulb(px(q.point),49,5,warm);
      info(q.venting?'СБРОСЬ ДАВЛЕНИЕ':Math.abs(q.point-target)<=q.band?'ОТПУСТИ   E':'СБРОС   '+(q.round+1)+' / '+q.required);
    }else if(q.s.kind==='ride'){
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
    if(world.mode==='exchange'){
      if(['Enter','NumpadEnter','Space'].includes(code)){
        event.preventDefault();
        if(!event.repeat)endExchange(world);
      }
      return;
    }
    if (['ArrowLeft','ArrowRight','KeyA','KeyD','ArrowDown','KeyS','Space','KeyE','KeyR','ShiftLeft','ShiftRight'].includes(code)) {
      event.preventDefault();
      if (event.repeat || world.mode === 'crossing') return;
      keys.add(code);
      if (code === 'KeyR') { startAt(file.checkpoint,{respawn:true}); return; }
      if (world.mode === 'work') { workInput(world,code); return; }
      if ((code==='ArrowDown'||code==='KeyS')&&world.mode==='run'&&world.floor>=1000){
        world.floor=-1;world.drop=.29;world.coyote=0;world.y+=3;world.vy=55;
        return;
      }
      if (code === 'Space' && world.mode === 'run') world.jumpBuffer = .15;
      if (code === 'KeyE' && world.mode === 'run') {
        const station=nearestStation(world);
        if(station)beginWork(world,station);
        else if(track.inspector)window.noirInspectors.press(track.inspector,world);
      }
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
