'use strict';

// An original, clock-driven score. The rail rhythm stops with the simulation.
const railwaySound = (() => {
  let context, master, noise;
  let beat = 0, nextBeat = 0;
  const motif = [220, 329.63, 440, 392, 329.63, 293.66, 246.94, 196];

  function volume(settings) {
    if (!context) return;
    const level = settings.sound ? (settings.volume / 100) ** 1.6 : 0;
    master.gain.setTargetAtTime(level, context.currentTime, .015);
  }

  function unlock(settings) {
    if (!window.AudioContext || !settings.sound) return;
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.connect(context.destination);
      noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      volume(settings);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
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
    source.start(start);
    source.stop(start + duration);
  }

  function cue(name) {
    if (name === 'tick') play(520, .14, .12);
    if (name === 'jump') play(350, .25, .21, 'steam', 1600);
    if (name === 'land') {
      play(125, .19, .32, 'triangle', 47);
      play(1700, .13, .18, 'steam', 130);
    }
    if (name === 'brake') {
      play(2500, 1.7, .2, 'steam', 480);
      play(940, 1.45, .038, 'triangle', 465, 0, .13);
    }
    if (name === 'miss') {
      play(178, .28, .22, 'triangle', 100);
      play(125, .35, .14, 'triangle', 81, .12);
    }
    if (name === 'grip' || name === 'lock') {
      play(3400, .22, .4, 'steam', 190);
      play(1250, .42, .16, 'triangle', 1040);
      play(880, .6, .08, 'sine', 880, .045);
    }
    if (name === 'lock') {
      play(130, .55, .52, 'triangle', 44);
      for (const [i, pitch] of [392, 494, 587].entries()) play(pitch, 1.2, .14, 'sine', pitch, .11 * i);
    }
    if (name === 'whistle') {
      play(800, 1.9, .18, 'steam', 1300);
      for (const pitch of [293.66, 440, 587.33]) play(pitch, 2.6, .125, 'triangle', pitch * .97, 0, .24);
    }
  }

  function advance(dt, passing) {
    if (!context || context.state !== 'running') return;
    nextBeat -= dt;
    if (nextBeat > 0) return;
    nextBeat = passing ? .31 : .58;
    const level = passing ? 1.7 : 1;
    play(85, .43, .16 * level, 'triangle', 48);
    play(1200, .16, .085 * level, 'steam', 210, .09);
    play(510, .18, .08 * level, 'steam', 180, .19);
    if (beat % 3 === 0) {
      const pitch = motif[(beat / 3) % motif.length];
      play(pitch, 3.9, .077, 'sine', pitch, 0, .15);
      play(pitch / 2, 3.7, .085, 'triangle', pitch / 2, 0, .38);
    }
    beat = (beat + 1) % 24;
  }

  function pause() {
    if (context?.state === 'running') context.suspend().catch(() => {});
  }
  return { unlock, volume, cue, advance, pause };
})();
