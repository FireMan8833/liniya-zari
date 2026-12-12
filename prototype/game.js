'use strict';

const byId = id => document.getElementById(id);
const pages = ['home', 'settings', 'cinema', 'hud', 'pause', 'journal', 'finish'];
const gameKey = 'liniya-zari.last-window.v1';
const sound = railwaySound;
const keys = new Set();
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const defaults = {
  volume: 65, sound: true, voice: true, subs: true,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches
};
const file = { options: defaults, checkpoint: null };
try {
  const saved = JSON.parse(localStorage.getItem(gameKey));
  if (Number.isInteger(saved?.checkpoint) && saved.checkpoint >= 0 && saved.checkpoint <= 7) {
    file.checkpoint = saved.checkpoint;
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
  dialogueAudio.src = id.startsWith('intro/') ? id : `voice/${id}.wav`;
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
    document.querySelector('[data-action="continue"]').hidden = file.checkpoint === null || file.checkpoint === 7;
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

// The third roof moves with the runaway carriage. The last two are the service walkways.
const track = {
  roofs: [
    { x: -80, y: 426, width: 680 },
    { x: 735, y: 410, width: 585 },
    { x: 1470, y: 410, width: 630 },
    { x: 2120, y: 430, width: 480 },
    { x: 3090, y: 430, width: 410 },
    { x: 3620, y: 488, width: 370 }
  ],
  hitch: 1320, pivot: { x: 2845, y: 123 }, rope: 4170,
  brakeStart: 154, brakeMin: 22, brakeMax: 72, closedGap: 25
};
const starts = [
  [175, 0], [908, 1], [1594, 2], [1465, 2], [2260, 3], [3240, 4], [3740, 5]
];

function startAt(index) {
  stopVoice();
  index = Number.isInteger(index) && starts[index] ? index : 0;
  const [x, floor] = starts[index];
  const gap = index >= 3 ? track.closedGap : track.brakeStart;
  track.roofs[2].x = track.hitch + gap;
  world = {
    x, floor, y: track.roofs[floor].y, vx: 0, vy: 0, face: 1,
    jumpBuffer: 0, coyote: .12, step: 0, time: 0, gap,
    camera: clamp(x - 400, 0, 3530),
    mode: index === 2 ? 'brake' : 'run',
    weight: 0, crossing: 0, miss: 0, braking: false, notice: '', noticeTime: 0,
    death: 0, lineTime: 0, landImpact: 0, airTime: 0, moveInput: 0, jumpIntent: false
  };
  show('hud');
  updateHUD();
}

function notice(message, duration = 2, kind = 'warn') {
  world.notice = message;
  world.noticeTime = duration;
  world.kind = kind;
}

function say(speaker, line, time, voiceId) {
  world.speaker = speaker;
  world.line = line;
  world.lineTime = time;
  if (voiceId) startVoice(voiceId);
}

function failedBrake(message) {
  const w = world;
  w.miss = .85;
  w.braking = false;
  w.mustRelease = true;
  notice(message, 1.65);
  sound.cue('miss');
}

function brakeStep(dt) {
  const w = world;
  const pressed = keys.has('ArrowDown') || keys.has('KeyS');
  if (!pressed) w.mustRelease = false;
  if (w.miss > 0) {
    w.miss -= dt;
    w.gap += (track.brakeStart - w.gap) * Math.min(1, 7 * dt);
  } else if (pressed && !w.mustRelease) {
    if (!w.braking) {
      sound.cue('brake');
      w.braking = true;
      w.noticeTime = 0;
    }
    w.gap -= 65 * dt;
    if (w.gap < track.brakeMin) failedBrake('Поздно! Отпусти тормоз и попробуй ещё раз.');
  } else if (w.braking) {
    if (w.gap > track.brakeMax) {
      failedBrake('Рано! Дождись, когда стрелка войдёт в светлую зону.');
    } else {
      w.mode = 'couple';
      w.braking = false;
    }
  }
  if (w.mode === 'couple') {
    w.gap += (track.closedGap - w.gap) * Math.min(1, dt * 9);
    if (Math.abs(w.gap - track.closedGap) < .8) {
      w.gap = track.closedGap;
      w.mode = 'run';
      checkpoint(3);
      sound.cue('lock');
      notice('Сцепка держит! Беги вправо к башне.', 2.1, 'good');
      say('Аврам · рация', 'Сцепка держит. Переводи стрелку, Ирма!', 4.5, '06-avram');
    }
  }
  track.roofs[2].x = track.hitch + w.gap;
  w.x = track.roofs[2].x + 120;
}

// Hands pivot around the ring. A short automatic release places Irma on the far roof.
function grabRing(w) {
  const dx = w.x - track.pivot.x;
  const dy = w.y - 111 - track.pivot.y;
  w.angle = Math.atan2(dx, Math.max(48, dy));
  w.radius = Math.hypot(dx, dy);
  w.omega = 1.65;
  w.mode = 'swing';
  w.face = 1;
  w.jumpBuffer = 0;
  sound.cue('grip');
}

function swingStep(w, dt) {
  w.radius += (267 - w.radius) * Math.min(1, dt * 7);
  w.omega -= 7.3 * Math.sin(w.angle) * dt;
  w.angle += w.omega * dt;
  w.x = track.pivot.x + Math.sin(w.angle) * w.radius;
  w.y = track.pivot.y + Math.cos(w.angle) * w.radius + 111;
  if (w.angle >= .87 || !keys.has('KeyE')) {
    w.mode = 'run';
    w.vx = 340;
    w.vy = w.angle > .48 ? -447 : -145;
    w.coyote = 0;
    w.released = true;
    w.coast = .46;
  }
}

function fall(message) {
  world.mode = 'fall';
  world.death = .81;
  notice(message, .81);
  sound.cue('miss');
}

function weightStep(w, dt) {
  if (!keys.has('KeyE')) {
    fall('Держи E до зелёного сигнала!');
    return;
  }
  w.weight = Math.min(1, w.weight + dt / 1.65);
  w.x += (track.rope - w.x) * Math.min(1, dt * 13);
  w.y += (382 + w.weight * 139 - w.y) * Math.min(1, dt * 14);
  if (w.weight === 1) {
    w.x = track.rope;
    w.mode = 'crossing';
    sound.cue('lock');
    say('Ирма', 'Ночной путь открыт. Дед, давай ход!', 4, '07-irma');
  }
}

function crossingStep(w, dt) {
  const previous = w.crossing;
  w.crossing += dt;
  if (previous < .7 && w.crossing >= .7) sound.cue('whistle');
  if (previous < 4.6 && w.crossing >= 4.6) {
    say('Аврам · рация', 'Весь Орсо на обходе. Смотри, я машу из последнего окна!', 3.8);
  }
  if (w.crossing >= 8.25) {
    checkpoint(7);
    show('finish');
  }
}

function land(w, floor) {
  w.floor = floor;
  w.y = track.roofs[floor].y;
  w.landImpact = Math.min(1, Math.max(.18, w.vy / 730));
  w.airTime = 0;
  w.vy = 0;
  w.released = false;
  sound.cue('land');
  if (floor === 2 && file.checkpoint < 2) {
    checkpoint(2);
    startAt(2);
    notice('Тормоз под ногами: держи ↓ или S и отпусти в светлой зоне.', 4.5, 'good');
    return;
  }
  const index = [0, 1, 3, 4, 5, 6][floor];
  if (index > file.checkpoint) {
    checkpoint(index);
    if (index === 4) say('Ирма', 'Клюв достанет до кольца. Отсюда прыгну.', 2.4);
    if (index === 6) say('Аврам · рация', 'Привод сняли. Повисни на тросе всем весом!', 2.8);
  }
}

function runStep(w, dt) {
  const direction = Number(keys.has('KeyD') || keys.has('ArrowRight')) -
                    Number(keys.has('KeyA') || keys.has('ArrowLeft'));
  w.moveInput = direction;
  w.jumpIntent = w.jumpBuffer > 0;
  if (file.checkpoint < 2) {
    w.gap = 154 + 22 * Math.sin(w.time * 1.22);
    track.roofs[2].x = track.hitch + w.gap;
  }
  if (direction) w.face = direction;
  if (w.coast > 0) {
    w.coast -= dt;
  } else {
    const accel = (w.floor >= 0 ? 2650 : 1950) * dt;
    w.vx += clamp(direction * 336 - w.vx, -accel, accel);
  }
  w.coyote = w.floor >= 0 ? .12 : Math.max(0, w.coyote - dt);
  if (w.jumpBuffer > 0 && w.coyote > 0) {
    w.vy = -755;
    w.jumpBuffer = w.coyote = 0;
    w.floor = -1;
    sound.cue('jump');
  }
  w.jumpBuffer = Math.max(0, w.jumpBuffer - dt);
  w.x = clamp(w.x + w.vx * dt, 46, track.rope + 125);
  if (w.floor >= 0) {
    const roof = track.roofs[w.floor];
    if (w.x < roof.x - 5 || w.x > roof.x + roof.width + 5) w.floor = -1;
    else w.step += Math.abs(w.vx) * dt / 29;
  }
  if (w.floor >= 0) return;
  const y = w.y;
  w.vy += 1930 * dt;
  w.y += w.vy * dt;
  if (keys.has('KeyE') && !w.released) {
    if (file.checkpoint === 4 && w.x > 2440 && w.x < track.pivot.x && w.y < 408) {
      grabRing(w);
      return;
    }
    if (file.checkpoint === 6 && Math.abs(w.x - track.rope) < 102 && w.y < 492) {
      w.mode = 'weight';
      w.face = 1;
      sound.cue('grip');
      return;
    }
  }
  if (w.vy >= 0) {
    const floor = track.roofs.findIndex(roof => y <= roof.y && w.y >= roof.y &&
      w.x >= roof.x - 5 && w.x <= roof.x + roof.width + 5);
    if (floor >= 0) land(w, floor);
  }
  if (w.y > 676) {
    fall(file.checkpoint === 4 ? 'В прыжке держи E до конца взмаха.' :
         file.checkpoint === 6 ? 'Прыгни с края к тросу и удерживай E.' : 'Прыгай с разбега у самого края.');
  }
}

function step(dt) {
  const w = world;
  w.time += dt;
  w.noticeTime -= dt;
  w.lineTime -= dt;
  w.landImpact = Math.max(0, w.landImpact - dt / .18);
  w.airTime = w.floor < 0 ? w.airTime + dt : 0;
  switch (w.mode) {
    case 'run': runStep(w, dt); break;
    case 'brake':
    case 'couple': brakeStep(dt); break;
    case 'swing': swingStep(w, dt); break;
    case 'weight': weightStep(w, dt); break;
    case 'crossing': crossingStep(w, dt); break;
    case 'fall':
      w.death -= dt;
      if (w.death <= 0) {
        const hint = w.notice;
        startAt(file.checkpoint);
        notice(hint, 1.7);
      }
      break;
  }
  const target = clamp(w.x - 400 + (w.x > 3700 ? 50 : 0), 0, 3530);
  w.camera += (target - w.camera) * Math.min(1, 7 * dt);
}

const objectives = [
  'Догони отцепившийся вагон', 'Замкни сцепку', 'Доберись до башни', 'Опусти противовес'
];
const clues = [
  'Беги по крышам вправо. Прыгай у полосатого края вагона.',
  'Удерживай ↓ и отпусти в светлой зоне. На тормозе свежая пломба.',
  'Основной мост разобран. Перелети через провал на Клюве, чтобы добраться до ночной стрелки.',
  'С края мостков прыгни к тросу и держи E. Твой вес опустит груз и переведёт путь.'
];

function objectiveIndex() {
  const cp = file.checkpoint;
  if (cp < 2) return 0;
  if (cp === 2) return 1;
  return cp < 5 ? 2 : 3;
}

function promptFor(w) {
  if (w.noticeTime > 0) return w.notice;
  if (w.mode === 'crossing') return '';
  if (w.mode === 'weight') return 'Держи E до зелёного сигнала';
  if (w.mode === 'swing') return 'Держи E · Клюв отцепится сам';
  if (w.mode === 'couple') return 'Вагоны сходятся…';
  if (w.mode === 'brake') {
    if (w.mustRelease) return 'Отпусти тормоз';
    if (w.braking && w.gap <= track.brakeMax) return 'Сейчас! Отпусти ↓';
    return 'Удерживай ↓ или S · отпусти в светлой зоне';
  }
  if (file.checkpoint === 6) return 'Прыгни с края вправо и держи E у троса';
  if (file.checkpoint === 4 && w.x >= 2120) return 'С края прыгни вправо и держи E · Клюв';
  return 'A / D или ← → · бег     Пробел · прыжок с разбега';
}

function updateHUD() {
  const w = world;
  const ready = w.mode === 'brake' && w.braking && w.gap <= track.brakeMax;
  text('goal', w.mode === 'crossing' ? 'Ночной путь открыт' : objectives[objectiveIndex()]);
  text('prompt', promptFor(w));
  byId('prompt').className = 'prompt ' + (w.noticeTime > 0 ? w.kind : ready ? 'good' : '');
  if (w.lineTime > 0) subtitle(w.speaker, w.line);
  else subtitle();
}

function openJournal() {
  const current = objectiveIndex();
  Array.from(byId('route').children).forEach((line, index) => {
    line.className = index < current ? 'done' : index === current ? 'active' : '';
  });
  text('journalNote', clues[current]);
  show('journal');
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
      checkpoint(0);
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
      checkpoint(0);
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
    if (['ArrowLeft','ArrowRight','KeyA','KeyD','ArrowDown','KeyS','Space','KeyE','KeyR'].includes(code)) {
      event.preventDefault();
      if (event.repeat || world.mode === 'crossing') return;
      keys.add(code);
      if (code === 'Space') world.jumpBuffer = .15;
      if (code === 'KeyR') startAt(file.checkpoint);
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
      sound.advance(dt, world.mode === 'crossing');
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
