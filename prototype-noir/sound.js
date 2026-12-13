'use strict';

// The prologue has its own mix. Gameplay audio is clocked to the same distance
// as Irma's feet, with a second layer of rail and wind sounds for each station.
const railwaySound = (() => {
  let context, master, noise, bankRequested = false;
  let zone = -1, crossing = false, previousStep = null, stride = 0, strideSeed = 0;
  let beat = 0, nextBeat = 0, nextGust = 5, sinceContact = 1;
  const samples = new Map(), pending = new Set(), loops = new Map();
  const sources = new Set();
  const beds = [
    // music,    level, train bed, wind, fire, rail interval
    ['level',    .34,   .40, .061, .12, .51],
    ['cold',     .29,   .09, .178,   0, .74],
    ['bridge',   .34,   .29, .034, .33, .63],
    ['bridge',   .31,   .04, .219,   0, .82],
    ['level',    .43,   .55, .136, .08, .35],
    ['cold',     .33,   .16, .094, .05, .76],
    ['bridge',   .40,   .26, .153,   0, .56],
    ['ending',   .38,   .53, .095, .03, .29]
  ];
  const inHud = () => document.body?.dataset.screen === 'hud' && !document.hidden;
  function volume(settings) {
    if (!context) return;
    const level = settings.sound ? (settings.volume / 100) ** 1.6 : 0;
    master.gain.setTargetAtTime(level, context.currentTime, level ? .048 : .01);
  }

  function decode(name) {
    const encoded = window.noirRailBank?.[name];
    if (!encoded || !context || samples.has(name) || pending.has(name)) return;
    pending.add(name);
    try {
      const binary = atob(encoded), data = new Uint8Array(binary.length);
      for (let i = 0; i < data.length; i++) data[i] = binary.charCodeAt(i);
      context.decodeAudioData(data.buffer).then(buffer => {
        samples.set(name, buffer);
        if (inHud() && zone >= 0) setBeds();
      }).catch(() => { /* An unsupported clip should not stop the level. */ });
    } catch { /* The reduced procedural mix still works without the bank. */ }
  }

  function loadBank() {
    if (bankRequested) return;
    bankRequested = true;
    // A data script, not fetch(), also works when opening an unpacked local copy.
    const tag = document.createElement('script');
    tag.src = 'audio/rail-bank.js?v=noir1';
    tag.onload = () => {
      for (const key of Object.keys(window.noirRailBank || {})) {
        if (!key.startsWith('music_')) decode(key);
      }
      if (inHud() && zone >= 0) setBeds();
    };
    document.head.appendChild(tag);
  }

  function unlock(settings) {
    if (!window.AudioContext || !settings.sound) return;
    // Moving a slider in the pause menu must not unfreeze the train score.
    // show('hud') calls unlock again from the same user gesture on resume.
    if (['settings', 'pause', 'journal'].includes(document.body?.dataset.screen)) return;
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -9;
      limiter.ratio.value = 6;
      limiter.attack.value = .009;
      limiter.release.value = .27;
      master.connect(limiter).connect(context.destination);
      noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      volume(settings);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    loadBank();
  }

  function track(source) {
    sources.add(source);
    source.onended = () => { sources.delete(source); source.disconnect(); };
  }

  function sample(name, gain, rate = 1, delay = 0) {
    if (!context || context.state !== 'running' || !samples.has(name)) return false;
    const source = context.createBufferSource(), gainNode = context.createGain();
    source.buffer = samples.get(name);
    source.playbackRate.value = rate;
    gainNode.gain.value = gain;
    source.connect(gainNode).connect(master);
    track(source);
    source.start(context.currentTime + delay);
    return true;
  }

  function setBeds() {
    if (!context || zone < 0 || !inHud()) return;
    const [theme, level, train, wind, fire] = beds[crossing ? 7 : zone];
    const wanted = { ['music_' + theme]: level, amb_train: train, amb_wind: wind, amb_fire: fire };
    const now = context.currentTime;
    for (const [name, loop] of loops) {
      if (wanted[name]) continue;
      loop.gain.gain.setTargetAtTime(0, now, .56);
      loop.source.stop(now + 2.8);
      loops.delete(name);
    }
    for (const [name, target] of Object.entries(wanted)) {
      if (!target) continue;
      if (!samples.has(name)) { decode(name); continue; }
      if (!loops.has(name)) {
        const source = context.createBufferSource(), gain = context.createGain();
        source.buffer = samples.get(name);
        source.loop = true;
        source.playbackRate.value = name === 'music_level' ? .91 : 1;
        gain.gain.value = 0;
        source.connect(gain).connect(master);
        track(source);
        source.start();
        loops.set(name, { source, gain });
      }
      loops.get(name).gain.gain.setTargetAtTime(target, now, .69);
    }
  }

  function play(pitch, duration, gain, type = 'sine', finish = pitch, delay = 0, attack = .015) {
    if (!context || context.state !== 'running') return;
    const start = context.currentTime + delay;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(gain, start + attack);
    envelope.gain.exponentialRampToValueAtTime(.00001, start + duration);
    envelope.connect(master);
    let source;
    if (type === 'steam') {
      source = context.createBufferSource();
      source.buffer = noise;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(pitch, start);
      filter.frequency.exponentialRampToValueAtTime(finish, start + duration);
      source.connect(filter).connect(envelope);
    } else {
      source = context.createOscillator();
      source.type = type;
      source.frequency.setValueAtTime(pitch, start);
      source.frequency.exponentialRampToValueAtTime(finish, start + duration);
      source.connect(envelope);
    }
    track(source);
    source.start(start);
    source.stop(start + duration);
  }

  function cue(name) {
    if (!context || context.state !== 'running') return;
    if (name === 'tick') play(390, .10, .052, 'sine', 510);
    if (name === 'jump') {
      if (!sample('jump', .6, .96)) play(350, .25, .21, 'steam', 1600);
    }
    if (name === 'land') {
      sinceContact = 0;
      sample('land', .43, zone === 1 ? 1.22 : .86);
      play(103, .17, .18, 'triangle', 43);
    }
    if (name === 'brake') {
      sample('steam', .58, .77);
      play(2400, 1.65, .11, 'steam', 480);
      play(940, 1.37, .031, 'triangle', 465, 0, .13);
    }
    if (name === 'miss') {
      sample('crumble', .29, .67);
      play(132, .48, .17, 'triangle', 52);
    }
    if (name === 'grip') {
      if (!sample('grapple_fire', .38, .95)) play(3200, .19, .23, 'steam', 200);
      sample('grapple_hit', .58, .97, .09);
      sample('chain', .23, .95, .15);
      play(770, .46, .034, 'sine', 760, .06);
    }
    if (name === 'lock') {
      sample('plate', .32, .91);
      sample('repair', .41, .87, .08);
      play(130, .52, .26, 'triangle', 44);
      play(440, 1.2, .058, 'sine', 440, .13);
      play(659.25, 1.3, .043, 'sine', 659.25, .29);
    }
    if (name === 'whistle') {
      play(800, 1.9, .18, 'steam', 1300);
      for (const pitch of [220, 277.18, 329.63]) play(pitch, 2.9, .09, 'triangle', pitch * .96, 0, .24);
    }
    if (name === 'steam') sample('steam', .47, 1.06);
    if (name === 'ice') sample('crumble', .29, 1.38);
    if (name === 'switch') { sample('plate', .4, 1.04); sample('chain', .18, .8, .03); }
    if (name === 'signal') { sample('checkpoint', .22); play(587.33, .85, .052); }
    if (name === 'alarm') { play(251, .74, .082, 'triangle', 236); play(251, .74, .06, 'triangle', 236, .51); }
  }

  function advance(dt, passing, area = 0, velocity = 0, grounded = false, footPhase) {
    if (!context || context.state !== 'running') return;
    const current = Math.max(0, Math.min(6, Number(area) | 0));
    if (zone !== current || passing !== crossing) {
      zone = current;
      crossing = passing;
      previousStep = null;
      setBeds();
    }
    const speed = Math.abs(velocity);
    // Use the animation's actual contact phase: slow walks, sprint transitions
    // and shortened strides should never run ahead of the sound of the boots.
    if (Number.isFinite(footPhase)) stride = footPhase;
    else if (grounded) stride += speed * dt / (109 + 49 * Math.max(0, Math.min(1, (speed - 186) / 128)));
    const landing = Math.floor(stride * 2);
    sinceContact += dt;
    if (!passing && grounded && speed > 26 && previousStep !== null && landing > previousStep && sinceContact > .105) {
      const hard = speed > 221;
      const key = 'step' + [0, 1, 2, 0, 2, 1][strideSeed++ % 6];
      const tilt = zone === 1 ? 1.27 : zone === 2 ? .81 : .98;
      if (!sample(key, hard ? .34 : .205, tilt * (.97 + Math.random() * .06))) {
        play(1030, .1, .092, 'steam', 125);
      }
      if (zone === 1 && strideSeed % 4 === 2) sample('crumble', .077, 1.58);
      sinceContact = 0;
    }
    previousStep = grounded ? landing : null;
    nextGust -= dt;
    if (nextGust <= 0) {
      nextGust = 9 + Math.random() * 8;
      if (zone === 3 || zone === 1) sample('gust', .132, .81);
      if (zone === 2) sample('steam', .095, .67);
    }
    nextBeat -= dt;
    if (nextBeat <= 0) {
      nextBeat = beds[passing ? 7 : zone][5];
      const strength = passing || zone === 4 ? .092 : zone === 1 || zone === 3 ? .022 : .048;
      play(77, .39, strength, 'triangle', 42);
      play(920, .11, strength * .76, 'steam', 210, .08);
      play(175, .12, strength * .49, 'triangle', 96, .165);
      if (++beat % 8 === 0 && !loops.has('music_' + beds[passing ? 7 : zone][0])) {
        play(110, 4.5, .033, 'sine', 110, 0, .9);
        play(164.81, 4.7, .027, 'sine', 164.81, .25, .86);
      }
    }
  }
  function pause() {
    if (context?.state === 'running') context.suspend().catch(() => {});
  }
  function clearScene() {
    if (!context) return;
    for (const s of sources) { try { s.stop(); } catch { /* already stopped */ } }
    sources.clear(); loops.clear();
    zone = -1; previousStep = null; beat = nextBeat = 0; nextGust = 6;
  }
  // Settings and pause preserve playheads. A film/menu/epilogue must be silent
  // even when a previous game was paused before it was abandoned.
  if (typeof MutationObserver !== 'undefined' && document.body) {
    new MutationObserver(() => {
      if (['home', 'cinema', 'finish'].includes(document.body.dataset.screen)) clearScene();
    }).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });
  }
  return { unlock, volume, cue, advance, pause };
})();