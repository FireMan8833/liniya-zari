'use strict';

// The prologue has its own mix. Gameplay audio is clocked to the same distance
// as Irma's feet, with a second layer of rail and wind sounds for each station.
const railwaySound = (() => {
  let context, master, noise, bankRequested = false;
  let zone = -1, crossing = false, previousStep = null, stride = 0, lastTake = -1;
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
    ['ending',   .38,   .53, .095, .03, .29], // Chapter I crossing only
    ['cold',     .29,   .18, .111, .04, .63], // White post: distant train
    ['bridge',   .36,   .07, .211, 0,   .71], // Exposed bridge: wind and cables
    ['ending',   .22,   .06, .048, .09, .77]  // Gallery: lower sheltered machinery
  ];
  const endBed = 7, chapterTwoBed = 8, maxZone = 9;
  const bedFor = (area,passing) => beds[passing && area < 7 ? endBed : area >= 7 ? chapterTwoBed + area - 7 : area] || beds[0];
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
    const [theme, level, train, wind, fire] = bedFor(zone,crossing);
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

  // Filter and round the transient on this one bus only. The archived clips
  // have a sharp first millisecond; the landing also has a strong sub-bass tail.
  const surfaces = [
    // pitch, low cut, high cut, weight
    [.96, 155, 2360, 1],     // roof
    [1.08, 210, 3230, .88],  // ice
    [.91, 150, 1950, .99],   // workshop
    [1.03, 175, 2700, .92],  // trusses
    [.94, 160, 2120, .96],   // carriage
    [.98, 145, 2450, .93],   // yard
    [1.01, 165, 2630, .95],  // tower
    [1.02, 170, 2410, .88],  // white post, weather-worn steel
    [.94, 151, 2120, .90],   // bridge, hollow decking
    [.91, 174, 2370, .85]    // gallery, sheltered grit
  ];
  function sole(name, amount, pitch, low, high, attack, length, offset = 0, delay = 0) {
    const buffer = samples.get(name);
    if (!buffer) return false;
    const source = context.createBufferSource();
    const hp = context.createBiquadFilter(), lp = context.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = low; hp.Q.value = -3;
    lp.type = 'lowpass'; lp.frequency.value = high; lp.Q.value = -3;
    const envelope = context.createGain();
    const t = context.currentTime + delay, end = t + Math.min(length, (buffer.duration - offset) / pitch);
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    envelope.gain.setValueAtTime(0, t);
    envelope.gain.linearRampToValueAtTime(amount, t + attack);
    envelope.gain.linearRampToValueAtTime(amount * .72, t + attack + .044);
    envelope.gain.linearRampToValueAtTime(0, end);
    source.connect(hp).connect(lp).connect(envelope).connect(master);
    track(source);
    source.start(t, offset);
    source.stop(end);
    return true;
  }

  function footfall(speed, index) {
    const [pitch, low, high, weight] = surfaces[zone] || surfaces[0];
    const effort = Math.max(0, Math.min(1, (speed - 50) / 264));
    const emphasis = (index % 2 ? .96 : 1) * (.93 + .14 * Math.random());
    const gain = (.073 + .092 * effort) * emphasis * weight;
    // Two alternative takes at every contact; never repeat the same one twice.
    lastTake = (lastTake + 1 + Math.floor(Math.random() * 2)) % 3;
    const rate = pitch * (.965 + Math.random() * .07);
    const touch = .012 - .005 * effort;
    // Keep only a trace of the metal transient. A different short, unpitched
    // slice of grit under the heel and a softer toe release replace the bell tone.
    const texture = .018 + Math.random() * .187;
    const planted = sole('crumble', gain * .82, rate * .87, low, high * .62,
      touch, .094, texture);
    if (planted) sole('crumble', gain * .32, rate * 1.18, low * 1.6, high,
      .014, .078, texture + .147, .039 + Math.random() * .012);
    if (!sole('step' + lastTake, gain * (planted ? .24 : .68), rate * .91,
      low, high, touch, .071) && !planted) play(1050, .09, .037, 'steam', 340, 0, .012);
  }

  function cue(name, impact = .62) {
    if (!context || context.state !== 'running') return;
    if (name === 'tick') play(390, .10, .052, 'sine', 510);
    if (name === 'jump') {
      if (!sole('jump', .29, .96, 148, 2780, .009, .20)) play(350, .23, .102, 'steam', 1500);
    }
    if (name === 'land' || name === 'ice') {
      sinceContact = 0;
      const force = Math.max(.15, Math.min(1, impact));
      const icy = name === 'ice';
      sole('land', .118 + force * .14, icy ? 1.06 : .96, 95, 1900, .008, .22);
      if (icy) sole('crumble', .039 + force * .044, 1.14, 255, 3300, .013, .185);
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
    if (name === 'dash') {
      if (!sample('gust', .19, 1.49)) play(1250, .18, .10, 'steam', 390, 0, .009);
      play(117, .245, .058, 'sine', 77, 0, .012);
      play(620, .145, .025, 'sine', 371, .045, .013);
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
    if (name === 'switch') { sample('plate', .4, 1.04); sample('chain', .18, .8, .03); }
    if (name === 'signal') { sample('checkpoint', .22); play(587.33, .85, .052); }
    if (name === 'alarm') { play(251, .74, .082, 'triangle', 236); play(251, .74, .06, 'triangle', 236, .51); }
  }

  function advance(dt, passing, area = 0, velocity = 0, grounded = false, footPhase) {
    if (!context || context.state !== 'running') return;
    const current = Math.max(0, Math.min(maxZone, Number(area) | 0));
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
    else if (grounded) stride += speed * dt / (103 + 43 * Math.max(0, Math.min(1, (speed - 186) / 128)));
    const landing = Math.floor(stride * 2);
    sinceContact += dt;
    if (!passing && grounded && speed > 26 && previousStep !== null && landing > previousStep && sinceContact > .105) {
      footfall(speed, landing);
      sinceContact = 0;
    }
    previousStep = grounded ? landing : null;
    nextGust -= dt;
    if (nextGust <= 0) {
      nextGust = 9 + Math.random() * 8;
      if (zone === 3 || zone === 1 || zone === 8) sample('gust', zone === 8 ? .153 : .132, .81);
      if (zone === 2 || zone === 9) sample('steam', zone === 9 ? .066 : .095, .67);
    }
    nextBeat -= dt;
    if (nextBeat <= 0) {
      const here = bedFor(zone,passing);
      nextBeat = here[5];
      // A restrained rail pulse, not a second pair of footsteps at idle.
      // Keep approaching wagons audible, leave the docks and trusses to the wind.
      if ((passing || zone === 4 || zone === 0 || zone === 7) && sinceContact > .12) {
        const strength = (passing || zone === 4 ? .031 : .018) * (.82 + .18 * Math.random());
        play(104, .29, strength, 'sine', 63, 0, .034);
        if (beat % 2 === 0) play(785, .15, strength * .57, 'steam', 290, .082, .022);
      }
      if (++beat % 8 === 0 && !loops.has('music_' + here[0])) {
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
