'use strict';

// World coordinates are in a 1280 × 720 frame. Use the paintings as image atlases.
const artwork = (() => {
  const canvas = document.querySelector('canvas');
  const g = canvas.getContext('2d', { alpha: false });
  g.scale(canvas.width / 1280, canvas.height / 720);
  const art = {};
  const names = ['menu', 'horizon', 'cutscene', 'level', 'gameplay', 'interface',
    'city', 'hero', 'fault', 'sky1', 'sky3', 'bg_cold', 'tex2'];
  const ready = Promise.all(names.map(async name => {
    const image = new Image();
    image.src = (['city', 'hero', 'fault'].includes(name) ? 'intro/' : 'art/') + name + '.jpg';
    await image.decode();
    art[name] = image;
  }).concat((async () => {
    // An optional backdrop, with the original sky atlas as an offline fallback.
    const image = new Image();
    image.src = 'visuals/twilight-gorge.webp';
    try { await image.decode(); art.gorge = image; } catch {}
  })())).then(prepare);
  const tau = Math.PI * 2;
  const amber = '#f1b878', mint = '#a8dec8';
  const railBrass = '#ccab75', iceLight = '#c2dfe6';
  const glowBank = new Map(), overlayBank = new Map();
  const renderedRing = new Path2D('M0 -21 Q7 -21 16 -14 Q23 -6 21 3 Q19 13 10 18 L5 23 H-5 L-10 18 Q-20 12 -22 3 Q-24 -6 -16 -14 Q-7 -21 0 -21 Z M0 -13 Q-15 -13 -14 2 Q-13 12 0 15 Q13 12 14 2 Q15 -13 0 -13 Z');

  function rect(x, y, width, height, color) {
    g.fillStyle = color;
    g.fillRect(x, y, width, height);
  }

  function disc(x, y, radius, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, radius, 0, tau);
    g.fill();
  }

  function line(x, y, u, v, color, width) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(u, v);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }

  function glow(x, y, size, color, opacity) {
    let light = glowBank.get(color);
    if (!light) {
      light = surface(144, 144);
      const ctx = light.getContext('2d');
      const gradient = ctx.createRadialGradient(72, 72, 0, 72, 72, 72);
      gradient.addColorStop(0, color);
      gradient.addColorStop(.51, color + '56');
      gradient.addColorStop(1, color + '00');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 144, 144);
      if (glowBank.size < 36) glowBank.set(color, light);
    }
    g.save();
    g.globalAlpha *= opacity;
    g.globalCompositeOperation = 'lighter';
    g.drawImage(light, x - size, y - size, size * 2, size * 2);
    g.restore();
  }

  // Crop coordinates for the two wide railway paintings use a 1090px reference width.
  function detail(image, sx, sy, sw, sh, x, y, width, height) {
    const ratio = image.width / 1090;
    g.drawImage(image, sx * ratio, sy * ratio, sw * ratio, sh * ratio, x, y, width, height);
  }

  function surface(width, height) {
    const layer = document.createElement('canvas');
    layer.width = width;
    layer.height = height;
    return layer;
  }

  function maskMenu() {
    // Replace both the atlas title and its sample buttons, not the character/train.
    const layer = surface(1280, 720);
    const ctx = layer.getContext('2d');
    ctx.drawImage(art.menu, 0, 0, art.menu.width * .024, art.menu.height, 0, 0, 562, 720);
    ctx.fillStyle = 'rgba(5, 15, 32, .33)';
    ctx.fillRect(0, 0, 562, 720);
    ctx.globalCompositeOperation = 'destination-in';
    const fade = ctx.createLinearGradient(448, 0, 562, 0);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 1280, 720);
    art.veil = layer;
  }

  // Bind the model sheet from the *original* prologue, not the smaller UI sketch.
  // Pivots are in native model-sheet pixels. Prepare the far limbs once: a live
  // canvas filter on each joint is very costly on integrated graphics.
  function rigPart(x, y, width, height, pivotX, pivotY, path, paint) {
    const near = surface(width, height), c = near.getContext('2d');
    c.save();
    c.translate(-x, -y);
    c.clip(new Path2D(path));
    c.drawImage(art.hero, 0, 0, 1600, 873);
    if (paint) paint(c);
    c.restore();
    const far = surface(width, height), d = far.getContext('2d');
    d.drawImage(near, 0, 0);
    d.globalCompositeOperation = 'source-atop';
    d.fillStyle = 'rgba(9,20,32,.43)';
    d.fillRect(0, 0, width, height);
    return { near, far, ox: x - pivotX, oy: y - pivotY };
  }

  function grade(source, filter, tint) {
    const out = surface(source.width, source.height);
    const c = out.getContext('2d');
    c.filter = filter;
    c.drawImage(source, 0, 0);
    c.filter = 'none';
    c.fillStyle = tint;
    c.fillRect(0, 0, out.width, out.height);
    return out;
  }

  function prepare() {
    maskMenu();
    const part = rigPart;
    art.face = part(651, 47, 130, 140, 708, 153,
      'M670 108 Q662 90 680 71 Q689 50 724 52 Q748 49 755 63 L762 61 773 83 768 92 765 108 775 128 767 134 768 142 762 149 762 158 Q760 165 743 161 L735 177 683 156 666 145 Q645 139 662 114 Z');
    art.bag = part(556, 153, 125, 235, 662, 212,
      'M587 205 Q589 167 610 168 Q645 152 660 182 L674 345 Q668 375 642 376 L606 374 Q588 370 584 352 L569 345 559 327 561 227 576 219 579 205 Z');
    art.coat = part(644, 137, 148, 330, 706, 426,
      'M656 338 L651 198 671 174 670 143 Q700 141 756 182 L750 202 Q771 224 783 259 Q788 283 776 309 L779 362 771 438 746 459 655 452 649 408 662 363 Z',
      c => {
        // Bring the front view's quilt and belt beneath the socket: the side
        // view has a sleeve baked over this area and would otherwise grow an arm.
        c.save();
        c.clip(new Path2D('M651 199 L705 194 747 221 751 328 771 428 769 453 663 454 Z'));
        c.drawImage(art.hero, 265, 191, 109, 264, 652, 193, 124, 267);
        c.restore();
        c.fillStyle = 'rgba(29,25,26,.17)';
        c.fillRect(645, 192, 132, 268);
      });
    art.upperLeg = part(644, 365, 131, 247, 706, 426,
      'M655 405 Q670 380 712 382 Q749 389 757 437 L762 507 761 557 Q758 598 725 606 Q683 607 675 578 L670 514 670 487 Q636 441 655 405 Z',
      c => {
        c.drawImage(art.hero, 674, 466, 55, 62, 713, 399, 58, 97);
        c.drawImage(art.hero, 700, 491, 70, 53, 697, 457, 79, 41);
      });
    art.knee = part(662, 531, 108, 121, 717, 587,
      'M676 575 Q679 542 718 541 Q756 543 760 567 L754 602 Q741 631 716 634 Q671 631 676 575 Z');
    art.lowerLeg = part(646, 537, 130, 275, 717, 587,
      'M676 569 C683 543 750 540 760 567 L755 605 741 645 737 680 728 695 727 709 722 768 Q708 792 668 782 L669 749 664 715 660 708 662 693 652 678 656 663 656 640 671 606 Z');
    art.boot = part(650, 735, 152, 109, 694, 777,
      'M669 752 Q689 761 723 746 L725 768 753 785 Q783 788 784 813 L794 826 779 822 780 835 762 830 754 829 747 837 741 829 726 829 721 833 719 826 697 822 689 831 683 822 668 819 664 826 662 815 664 784 Z');
    art.bicep = part(654, 183, 96, 188, 704, 224,
      'M665 223 Q684 170 727 200 Q745 217 739 253 L736 321 Q742 359 711 362 Q678 368 671 344 L663 292 660 253 Z');
    art.cuff = part(657, 303, 132, 158, 704, 331,
      'M673 343 Q669 308 705 308 Q735 306 740 338 L747 359 768 425 771 441 727 455 690 395 Z');
    art.hand = part(722, 420, 73, 82, 746, 442,
      'M723 445 L765 425 781 473 774 490 754 489 Q728 493 728 475 Z');
    art.tool = part(1191, 645, 321, 177, 1372, 732,
      'M1203 778 Q1207 739 1250 736 L1280 735 1320 715 1345 735 1382 701 1417 681 1479 652 Q1505 646 1499 681 L1420 719 1412 743 1390 760 1342 775 1328 766 1290 787 Q1262 825 1218 805 L1256 786 1242 758 Z');
    art.rails = grade(art.level, 'saturate(.58) brightness(.77) contrast(1.13)', '#08243619');
    art.machinery = grade(art.gameplay, 'saturate(.63) brightness(.77) contrast(1.1)', '#08182315');
    art.city = grade(art.city, 'saturate(.63) brightness(.82) blur(1.4px)', '#0d192735');
    art.fault = grade(art.fault, 'saturate(.62) brightness(.77) blur(1.2px)', '#10213016');
    art.sky1 = grade(art.sky1, 'saturate(.53) brightness(.72) blur(1px)', '#12202d25');
    art.sky3 = grade(art.sky3, 'saturate(.58) brightness(.86) blur(.8px)', '#071d2b0d');
    art.horizon = grade(art.horizon, 'saturate(.56) brightness(.84)', '#0f223216');
    art.bg_cold = grade(art.bg_cold, 'saturate(.54) brightness(.76)', '#05192e11');
    art.tex2 = grade(art.tex2, 'saturate(.58) brightness(.62)', '#12212b42');
  }


  function flecks(t, amount = 27) {
    for (let i = 1; i <= amount; i++) {
      const x = 1280 - (t * (20 + i % 7 * 17) + i * 173) % 1310;
      const y = (i * 113 + Math.cos(i + t * .9) * 26) % 720;
      disc(x, y, i % 4 === 0 ? 1.65 : 1, '#ffc584aa');
    }
  }

  function smoke(x, y, t, size = 1) {
    if (!art.smokePuff) {
      const sprite = surface(144, 144), ctx = sprite.getContext('2d');
      const falloff = ctx.createRadialGradient(72, 72, 0, 72, 72, 72);
      falloff.addColorStop(0, '#fddcbb');
      falloff.addColorStop(.42, '#ffe2cd74');
      falloff.addColorStop(1, '#ffe6dd00');
      ctx.fillStyle = falloff;
      ctx.fillRect(0, 0, 144, 144);
      art.smokePuff = sprite;
    }
    g.save();
    const alpha = g.globalAlpha;
    for (let i = 0; i < 11; i++) {
      const v = fract(i / 11 + t * .34);
      const puff = (6 + v * 28) * size;
      const cx = x - (v * 94 + Math.sin(i * 43) * 6) * size;
      const cy = y - (v * 48 + Math.sin(i * 32) * v * 11) * size;
      g.globalAlpha = alpha * .36 * (1 - v);
      g.drawImage(art.smokePuff, cx - puff, cy - puff, puff * 2, puff * 2);
    }
    g.restore();
  }

  function home(t) {
    g.drawImage(art.menu, 0, 0, 1280, 720);
    g.drawImage(art.veil, 0, 0);
    glow(1198, 224, 64, amber, .24 + .04 * Math.sin(t * 4));
    glow(852, 373, 38, amber, .34);
    if (t) {
      smoke(662, 289, t, 1.13);
      flecks(t, 16);
    }
  }

  function film(shot, t, reduced) {
    const progress = reduced ? .24 : t / shot.duration;
    const [x, y, width] = shot.from.map((n, i) => n + (shot.to[i] - n) * progress);
    g.drawImage(art[shot.image], x, y, width, width * 9 / 16, 0, 0, 1280, 720);
    if (!reduced) {
      if (shot.image === 'menu') smoke((865 - x) * 1280 / width, (379 - y) * 1280 / width, t, 1.6);
      flecks(t);
    }
    const edge = Math.min(1, t * 3, (shot.duration - t) * 3);
    rect(0, 0, 1280, 720, 'rgba(4,11,21,' + (1 - edge) + ')');
    rect(0, 0, 1280, 55, '#070e18');
    rect(0, 665, 1280, 55, '#070e18');
  }

  const S = .177; // 136 px from tread to goggles
  const sat = n => Math.max(0, Math.min(1, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = n => { n = sat(n); return n * n * (3 - 2 * n); };
  const fract = x => x - Math.floor(x);
  const approach = (a, b, rate, dt) => mix(a, b, 1 - Math.exp(-rate * dt));
  let actor;
  function sprite(part, x, y, angle = 0, back = false) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.drawImage(back ? part.far : part.near, part.ox, part.oy);
    g.restore();
  }

  function bone(part, x, y, endX, endY, nativeX, nativeY, back) {
    const dx = endX - x, dy = endY - y;
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(dy, dx));
    g.scale(Math.hypot(dx, dy) / Math.hypot(nativeX, nativeY), 1);
    g.rotate(-Math.atan2(nativeY, nativeX));
    g.drawImage(back ? part.far : part.near, part.ox, part.oy);
    g.restore();
  }

  function joint(x, y, fx, fy, upper, lower, bend, ease = 0) {
    // At full reach, share a small extension across both bones instead of
    // dislocating the wrist or knee. Keep the elbow pointing back at rest.
    const dx = fx - x, dy = fy - y;
    const r = Math.max(.001, Math.hypot(dx, dy));
    // Soften the last few degrees of knee extension. A hard IK reach
    // limit makes the joint snap straight and pop back on every stride.
    const excess = r - upper - lower + 1;
    const stretch = 1 + .5 * (excess + Math.hypot(excess, ease)) / (upper + lower);
    upper *= stretch;
    lower *= stretch;
    const d = Math.max(Math.abs(upper - lower) + 1, r);
    const along = (upper * upper + d * d - lower * lower) / (2 * d);
    const normal = bend * Math.sqrt(Math.max(0, upper * upper - along * along));
    return [x + (dx * along - dy * normal) / r, y + (dy * along + dx * normal) / r];
  }

  // The actual contact points in the illustrated boot, relative to its ankle.
  // Rotate around tread, not ankle: a planted toe must not slide backwards
  // while the heel rises. Both axes matter with long, stiff climbing boots.
  function tread(tilt) {
    const toe = tilt > 0 ? 82 : -29;
    const c = Math.cos(tilt), s = Math.sin(tilt);
    return { dx: toe * (1 - c) + 52 * s, height: toe * s + 52 * c };
  }

  // Distance drives each step. Fast keys affect cadence and stride without
  // creating a running-in-place cycle during a blocked input or momentum turn.
  const walkCycle = 132;
  const rushAt = speed => smooth((speed - 247) / 124);
  const restPhase = front => front > 0 ? .19 : .69;

  function stride(phase, running, cycle) {
    // Double support in a walk, brief flight in a run. At speed the ankle
    // strikes closer to the body, while the push travels further behind it.
    const support = mix(.54, .418, running);
    const length = cycle * support / S;
    const center = mix(-19, -37, running);
    const strike = mix(-.20, -.08, running), toeOff = mix(.55, .75, running);
    if (phase <= support) {
      const along = phase / support;
      const push = mix(.72, .69, running);
      const tilt = strike * (1 - smooth(along / .22)) + toeOff * smooth((along - push) / (1 - push));
      return { x: center + length * (.5 - along) + tread(tilt).dx, lift: 0, tilt, planted: true };
    }
    // Cubic with the same world-space velocity on either side of contact.
    // Draw the heel under the pack early, then swing the shin through late.
    const u = (phase - support) / (1 - support);
    const vel = -cycle * (1 - support) / S;
    const up = Math.sin(Math.PI * u) ** 2;
    const tilt = mix(toeOff, strike, smooth(u)) + Math.sin(u * tau) * up * mix(.255, .57, running);
    // The heel lifts first. The shin then passes under the hip, extends,
    // and draws back before contact instead of flicking the boot forward.
    const off = tread(toeOff).dx, land = tread(strike).dx;
    const release = Math.sin(Math.PI * sat(u / .43)) ** 2;
    const recover = Math.sin(Math.PI * sat((u - .65) / .35)) ** 2;
    const walkX = mix(off, land, smooth(u)) + up * (19 - 24 * u) - 14 * recover;
    const runX = off * (1 - smooth(u / .36)) + land * smooth((u - .75) / .25) + 39 * up;
    const walkLift = 39 * up * (1.71 - 1.42 * u) + 9 * release + 8 * recover;
    return {
      x: center + length * (smooth(u) - .5) + vel * u * (1 - u) * (1 - 2 * u)
        + mix(walkX, runX, running),
      lift: mix(walkLift, 119 * up * (1.38 - .76 * u), running),
      tilt, planted: false
    };
  }

  function posture(w, reduced) {
    const hanging = ['swing', 'weight', 'crossing'].includes(w.mode);
    const grounded = w.floor >= 0 && !hanging && w.mode !== 'fall';
    const speed = Math.abs(w.vx || 0);
    const moving = grounded && w.mode === 'run' && speed > 12;
    const work = w.mode === 'work' || (w.workTime > 0 && !moving && grounded);
    const brake = w.mode === 'brake' && w.braking;
    const newHook = !!w.grapple;
    const face = hanging && !newHook ? 1 : (moving ? Math.sign(w.vx) : w.face || 1);
    const dist = (w.step || 0) * 29;
    const time = w.time || 0;
    if (!actor || actor.world !== w || time < actor.t || Math.abs(actor.x - w.x) > 160 || actor.zone !== w.zone) {
      actor = { world: w, t: time, zone: w.zone, x: w.x, speed, dist, phase: restPhase(1), front: 1,
        face, grounded, hanging, vy: 0, lastTurn: -10, launch: -10, landed: -10, started: -10, force: 0,
        idle: 0, blend: moving ? 1 : 0, rush: rushAt(speed),
        handle: Number(work), brake: Number(brake), acc: 0, pack: 0, air: grounded ? 0 : 1 };
    }
    const a = actor, dt = Math.min(.09, time - a.t);
    if (a.face !== face && !hanging) {
      a.lastTurn = time;
      if (grounded && speed < 150) {
        a.front *= -1;
        a.phase = Math.floor(a.phase) + restPhase(a.front);
        a.blend *= .24;
      }
    }
    if (a.grounded && !grounded && !hanging) a.launch = time;
    if (!a.grounded && grounded && !a.hanging) {
      a.landed = time;
      a.force = sat((a.vy + 80) / 760);
      a.phase = .035;
    }
    // Finish on the leading foot rather than always swapping back to the
    // same mirrored rest pose when the player releases the direction key.
    if (grounded && a.speed >= 86 && speed < 86) a.front = Math.cos((a.phase - .024) * tau) >= 0 ? 1 : -1;
    if (moving && a.speed <= 12 && a.grounded && a.blend < .04 && a.handle + a.brake < .04) {
      a.phase = Math.floor(a.phase) + restPhase(a.front);
      a.started = time;
    }
    a.acc = approach(a.acc, Math.max(-1, Math.min(1, (speed - a.speed) / Math.max(1, 2000 * dt))), 14, dt);
    a.rush = approach(a.rush, rushAt(speed), 17, dt);
    // Keep full foot contact even when a patrol slows Irma to a careful walk.
    a.blend = approach(a.blend, moving ? smooth(speed / 92) : 0, moving ? 25 : 14, dt);
    a.handle = approach(a.handle, work ? 1 : 0, work ? 13 : 11, dt);
    a.brake = approach(a.brake, brake ? 1 : 0, 15, dt);
    a.air = approach(a.air, grounded ? 0 : 1, grounded ? 28 : 23, dt);
    a.idle = grounded && !moving && !work && !brake ? a.idle + dt : 0;
    const cycle = mix(walkCycle, 173, a.rush);
    const stepDistance = Math.abs(w.x - a.x);
    if (grounded && stepDistance > 0) a.phase += Math.min(65, stepDistance) / cycle;
    else if (a.idle > .25) a.phase = Math.floor(a.phase) + restPhase(a.front);
    const rise = sat(-(w.vy || 0) / 705), drop = sat((w.vy || 0) / 700);
    const land = Math.max(a.force * Math.sin(Math.PI * sat((time - a.landed) / .23)), .34 * (w.landImpact || 0));
    const shunt = Math.sin(Math.PI * sat((time - a.lastTurn) / .17));
    const exert = Math.max(a.handle, a.brake);
    const clock = reduced ? 0 : time;
    const breath = Math.sin(2.07 * clock) * .76 + Math.sin(4.14 * clock - .7) * .24;
    const settle = reduced ? 0 : smooth((a.idle - .3) / .8);
    const weight = settle * Math.sin(clock * .95);
    const look = settle * Math.pow(.5 + .5 * Math.sin(clock * .87 - .7), 5);
    // Irma briefly checks the pressure gauge on her cuff, then looks back up.
    const gaugeTime = (a.idle + 1.2) % 8.6;
    const gauge = settle * smooth((gaugeTime - 4.1) / .56) * (1 - smooth((gaugeTime - 5.26) / .72));
    const kind = w.work?.s?.kind;
    const isValve = kind === 'heat' || kind === 'tune';
    const workBeat = isValve ? Math.sin((w.work.point || 0) * .08) :
      kind === 'lever' ? 1 - 2 * w.work.progress :
      kind === 'switch' ? .4 * (w.work.cursor - 2) : Math.sin(clock * 6.4);
    const heel = a.blend * (1 - a.air) * (1 - exert);
    const walk = heel * (1 - a.rush);
    const beat = (a.phase - mix(.026, .145, a.rush)) * tau * 2;
    const down = .5 + .5 * Math.cos(beat);
    const stop = Math.max(0, -a.acc) * (1 - exert) * (1 - a.air);
    const padding = Math.max(land, shunt * .34, stop * .36) * (1 - a.air);
    // Load the supporting knee just after heel contact, then rise over
    // it. Keep the chest stacked over the hips even on short key taps.
    const bounce = heel * (down * (21 + a.rush * 8) + a.rush * 5) - 7 * walk;
    let hipY = -404 + bounce + 50 * padding + 83 * a.handle + 74 * a.brake + weight * 3;
    let hipX = -2 + weight * 13 - exert * 30 - padding * 16 - stop * 17;
    const sway = Math.sin(beat - .78);
    let lean = .008 + heel * mix(-.013 + .009 * sway, .144 + .029 * sway, a.rush) - weight * .023
      + a.acc * mix(.024, .085, a.rush) + padding * (.118 - .077 * walk)
      + a.handle * (.48 + workBeat * .056) + a.brake * .26;
    let tilt = -lean * .64 + .14 * a.handle + look * -.13 + .039 * weight + padding * .12 + .31 * gauge;
    let turn = 0;
    let feet, hands;
    const travel = sat(speed / 430);
    const dashPose = hanging || grounded ? 0 : sat((w.dash || 0) * 9);
    const breathing = breath * (1 - heel * .8 - exert * .1);
    if (hanging) {
      const swing = w.mode === 'swing';
      const load = swing ? 0 : smooth((w.weight || 0) * 3.2);
      const hookAngle = newHook ? Math.atan2(w.x - w.grapple.x, Math.max(26, w.y - 86 - w.grapple.y)) : (w.angle || 0);
      const drag = swing ? Math.max(-1, Math.min(1, newHook ? (w.vx || 0) * face / 650 : (w.omega || 0) / 2.4)) : 0;
      turn = swing ? -hookAngle * (newHook ? .51 : .69) : .04 * Math.sin(clock * 3);
      hipX = swing ? -7 - drag * 48 : 25 + load * 12;
      hipY = swing ? (newHook ? 349 : 415) : 405 + 52 * load;
      lean = swing ? .04 + .14 * drag : -.12;
      tilt = -.18 + .025 * breath;
      feet = [
        { x: hipX - 115 - 100 * drag, y: hipY + 205, tilt: .83 },
        { x: hipX + 78 - 94 * drag, y: hipY + 306 - load * 41, tilt: .49 }
      ];
      hands = [[-18, 54], [0, 0]];
    } else {
      hipY = mix(hipY, -362 + rise * 35 - dashPose * 19, a.air);
      hipX = mix(hipX, 15, a.air);
      lean = mix(lean, .025 + travel * .17 - drop * .135 + dashPose * .18, a.air);
      tilt = mix(tilt, -.09 * rise + .22 * drop, a.air);
      const tuck = 1 - drop;
      const gather = smooth(-a.acc * 6) * (1 - exert) * (1 - a.air) * (1 - a.rush);
      const stance = fract(a.phase) < .5 ? 1 : -1;
      feet = [-1, 1].map(side => {
        const f = stride(fract(a.phase + (side < 0 ? .5 : 0)), a.rush, cycle);
        // Push from the standing boot. When braking, bring the free foot
        // in first, then take a small settling step with the other one.
        const push = side === a.front && moving && f.planted && a.acc >= 0
          ? smooth((.19 - (time - a.started)) / .07) * (1 - exert) : 0;
        const tuckFoot = side === stance ? smooth(heel * 2) : smooth(heel * 2 - 1);
        const contact = mix(mix(heel, tuckFoot, gather), 1, push);
        const angle = mix(f.tilt * contact, mix(side > 0 ? .04 : .83, .20, drop), a.air);
        const roll = tread(angle).height;
        const home = side * mix(a.front * (53 + 34 * stop * a.rush), 92, exert) - 16;
        const x = mix(home, f.x, contact);
        const pickUp = gather * Math.sin(Math.PI * tuckFoot) * Math.min(20, .21 * Math.abs(f.x - home));
        const h = side > 0 ? 20 + 142 * tuck : 6 + 85 * tuck * (1 - rise);
        const flyX = mix(side > 0 ? 128 : -162, side > 0 ? 78 : -58, drop) * (.72 + travel * .28) - dashPose * 88;
        return { x: mix(x, flyX, a.air), y: -roll - mix(f.lift * contact + pickUp, h + dashPose * 32, a.air),
          tilt: angle, planted: grounded && pickUp < 3 && (f.planted || contact < .1) };
      });
      hands = [-1, 1].map(side => {
        // The elbow leads, the cuff trails. Two linked arcs keep the arm
        // folded in the sprint rather than driving a fist straight forward.
        const wave = (a.phase + (side < 0 ? .5 : 0)) * tau;
        const shoulder = mix(-.145, -.15, a.rush) - Math.cos(wave + .20) * mix(.355, .77, a.rush);
        const forearm = mix(.365, 1.374, a.rush) - Math.cos(wave - .23) * mix(.375, .958, a.rush);
        const readGauge = gauge * (side > 0 ? 1 : .44);
        let x = mix(26 + side * 19 + weight * 10, 124 * Math.sin(shoulder) + 129 * Math.sin(forearm), heel);
        let y = mix(247 + 4 * breathing, 124 * Math.cos(shoulder) + 129 * Math.cos(forearm), heel);
        x = mix(x, 147, readGauge);
        y = mix(y, 27, readGauge);
        x = mix(x, 145 + side * 23 + workBeat * 34, a.handle);
        y = mix(y, (kind === 'lever' ? 43 : 154) - side * 9 + workBeat * 21, a.handle);
        x = mix(x, 164 + side * 26, a.brake);
        y = mix(y, 146 + side * 16, a.brake);
        return [mix(x, 43 + side * (119 - 156 * rise) + dashPose * side * 112, a.air), mix(y, 89 - side * 70 + drop * 74 - dashPose * 34, a.air)];
      });
    }
    // A leather case has inertia; don't make it a rigid extension of the shoulder.
    a.pack = approach(a.pack, -.23 * padding + .08 * (rise - drop) + .048 * heel * Math.sin(a.phase * 2 * tau - .4), 16, dt);
    w.footPhase = a.phase;
    Object.assign(a, { t: time, x: w.x, dist, face, speed, grounded, hanging, vy: w.vy || 0 });
    return { hanging, grounded, face, feet, hipX, hipY, lean, tilt, turn, hands, pack: a.pack, pad: padding,
      work: a.handle, workBeat, tool: isValve || kind === 'switch', breath: breathing, idle: settle,
      walk, rebound: walk * (down - .5) * 8,
      lift: heel * Math.cos(a.phase * tau + .16), swing: heel * sway, pivot: shunt };
  }

  function irma(w, reduced) {
    const p = posture(w, reduced);
    g.save();
    if (p.grounded) {
      g.fillStyle = '#090e18a0';
      g.beginPath();
      g.ellipse(w.x, w.y + 2, 29 + p.pad * 9, 3.3, 0, 0, tau);
      g.fill();
      for (const foot of p.feet) if (foot.planted) {
        g.fillStyle = '#030811bb';
        g.beginPath();
        const roll = Math.max(-1, Math.min(1, foot.tilt * (foot.tilt > 0 ? 4 : 7)));
        g.ellipse(w.x + (foot.x + 23 + roll * 40) * S * p.face, w.y, 12 - Math.abs(roll) * 6, 1.8, 0, 0, tau);
        g.fill();
      }
    }
    g.translate(w.x, w.y - (p.hanging ? w.grapple ? 86 : 111 : 0));
    g.rotate(p.turn);
    g.scale(S * p.face * (1 - .058 * p.pivot), S);

    function leg(i) {
      // Opposite hips and shoulders turn through each step; the pelvis
      // advances over the leading foot without pitching the torso.
      const pivot = mix(8 + 7 * p.lift, 20 * p.lift, p.walk);
      const f = p.feet[i], x = p.hipX + (i ? 1 : -1) * pivot, y = p.hipY;
      const [kx, ky] = joint(x, y, f.x, f.y, 164, 194, -1, 13 - 5 * p.walk);
      bone(art.upperLeg, x, y, kx, ky, 11, 161, !i);
      bone(art.lowerLeg, kx, ky, f.x, f.y, -23, 190, !i);
      // The stitched pad follows the bisector rather than breaking into
      // square halves on the back of a folded running/jumping knee.
      sprite(art.knee, kx, ky, Math.atan2(x - f.x, f.y - y) - .055, !i);
      sprite(art.boot, f.x, f.y, f.tilt, !i);
    }
    function trunk() {
      g.translate(p.hipX, p.hipY);
      g.rotate(p.lean);
    }
    function arm(i) {
      const [fx, fy] = p.hands[i], side = i ? 1 : -1;
      const x = -2 + side * mix(12 - 12 * p.lift, -16 * p.lift, p.walk), y = -201 + 3 * side - p.breath * 5;
      const dx = fx - p.hipX, dy = fy - p.hipY;
      const hx = p.hanging ? dx * Math.cos(p.lean) + dy * Math.sin(p.lean) : x + fx;
      const hy = p.hanging ? dy * Math.cos(p.lean) - dx * Math.sin(p.lean) : y + fy;
      const [ex, ey] = joint(x, y, hx, hy, 126, 130, p.hanging ? (i ? -1 : 1) : 1);
      bone(art.bicep, x, y, ex, ey, 0, 107, !i);
      bone(art.cuff, ex, ey, hx, hy, 42, 111, !i);
      const angle = Math.atan2(hy - ey, hx - ex) - 1.22;
      if (i && p.tool && p.work > .44) {
        g.save();
        g.translate(hx + 12, hy + 21);
        const sz = .72 * smooth((p.work - .44) / .56);
        g.scale(sz, sz);
        sprite(art.tool, 0, 0, -.26 + .43 * p.workBeat);
        g.restore();
      }
      sprite(art.hand, hx, hy, angle, !i);
    }
    g.save();
    trunk();
    arm(0);
    g.restore();
    leg(0);
    leg(1);
    trunk();
    const chest = -7.6 * p.breath - 3 * p.swing - p.rebound;
    sprite(art.bag, -44, -214 + chest, p.pack);
    glow(-132, -148 + chest - p.pack * 76, 72, '#ffa053', .41 + p.breath * .07);
    sprite(art.coat, 0, chest * .57);
    g.save();
    g.translate(2, -273 + chest);
    g.rotate(p.tilt);
    sprite(art.face, 0, 0);
    // Glints on the bent brass goggles and the occasional blink.
    line(37, -81, 49, -85, '#f8ebcd9f', 3.7);
    if (!reduced && fract(w.time * .283 + .38) < .032) line(39, -43, 52, -44, '#986d52', 6);
    if (!reduced && p.idle > .4 && (w.zone === 1 || w.zone === 5 || w.zone === 6)) {
      const f = fract(w.time * .33);
      if (f < .7) {
        const strength = Math.sin(f / .7 * Math.PI) * p.idle;
        for (let n = 0; n < 3; n++) glow(64 + f * 173 - n * 13, -17 - f * 81 + n * 8,
          11 + f * 59 + 5 * n, '#c2daee', strength * .13);
      }
    }
    g.restore();
    arm(1);
    g.restore();
  }


  function bridgeSupports(x, y, width, height, color) {
    for (let i = 0; i < width; i += 125) {
      const px = x + i;
      rect(px, y, 12, height, color);
      line(px, y, px + 115, y + 95, color, 7);
      line(px + 115, y, px, y + 95, color, 7);
      rect(px - 4, y + 95, 132, 9, color);
    }
  }

  // Backdrops are paintings from Линия Зари's own opening and world atlas.
  // High-frequency machinery sits on slower near layers to separate it from play.
  const districts = [
    { sky: 'city',    lens: 1.15, wash: '#1025333a', haze: '#96b5c3', y: .44 },
    { sky: 'sky3',    lens: 1.18, wash: '#09243623', haze: '#91b5ca', y: .63 },
    { sky: 'city',    lens: 1.65, wash: '#09151c86', haze: '#b7a08a', y: .18 },
    { sky: 'horizon', lens: 1.29, wash: '#09213330', haze: '#a6b0bd', y: .63 },
    { sky: 'sky1',    lens: 1.12, wash: '#392a3036', haze: '#dda475', y: .59 },
    { sky: 'bg_cold', lens: 1.25, wash: '#0a263226', haze: '#a0b7c8', y: .95 },
    { sky: 'fault',   lens: 1.18, wash: '#0d19264b', haze: '#a98575', y: .28 },
    { sky: 'gorge',   lens: 1.34, wash: '#16304421', haze: '#859eae', y: .58, scene: 'white-post' },
    { sky: 'gorge',   lens: 1.47, wash: '#151b3d19', haze: '#8394ae', y: .78, scene: 'gorge' },
    { sky: 'sky1',    lens: 1.19, wash: '#081c28ae', haze: '#aba481', y: .35, scene: 'gallery' }
  ];
  const viaduct = new Path2D('M0 0 H464 V6 H0Z M15 6 H27 V266 H15Z M224 6 H238 V269 H224Z M438 6 H451 V266 H438Z M20 10 Q146 19 231 167 Q302 17 445 10 V29 Q325 40 242 195 H220 Q145 40 20 29Z');
  const carriage = new Path2D('M0 0 L0 -53 9 -55 9 -76 24 -76 24 -87 43 -93 48 -100 82 -101 88 -91 124 -91 130 -83 166 -83 166 -59 178 -58 178 -20 183 -18 183 0 Z');
  const lampShade = new Path2D('M-3 -5 H3 V2 L13 13 10 16 8 33 4 38 -4 38 -8 33 -10 16 -13 13 -3 2 Z');
  function beam(x, y, height, size = 1) {
    g.save();
    g.translate(x, y);
    g.scale(size, 1);
    rect(-26, 0, 52, height, '#0f171c');
    rect(-22, 0, 44, height, '#273239');
    rect(-15, 0, 30, height, '#16232b');
    rect(-25, 0, 2, height, '#b59770');
    for (let h = 2; h < height; h += 154) {
      rect(-29, h, 58, 24, '#0f161c');
      rect(-27, h + 1, 54, 18, '#2c393f');
      for (let dx = -20; dx <= 21; dx += 20) {
        disc(dx, h + 11, 3.1, '#101e25');
        disc(dx, h + 10, 1.7, '#84705a');
      }
    }
    g.restore();
  }

  function hangingLight(x, y, t) {
    g.save();
    g.translate(x, 0);
    g.rotate(Math.sin(t * 1.09 + x * .02) * .007);
    line(0, 0, 0, y, '#152026', 3);
    g.save();
    g.translate(0, y);
    g.clip(lampShade);
    detail(art.machinery, 298, 248, 28, 44, -15, -6, 30, 47);
    g.restore();
    glow(0, y + 23, 71, '#eca964', .30 + Math.sin(t * 3 + x) * .032);
    disc(0, y + 24, 4, '#ffd798');
    g.restore();
  }

  function pipes(x, y, w, size) {
    const grad = g.createLinearGradient(0, y, 0, y + size);
    grad.addColorStop(0, '#111920');
    grad.addColorStop(.12, '#7b6d59');
    grad.addColorStop(.33, '#433936');
    grad.addColorStop(.8, '#201f22');
    grad.addColorStop(1, '#0a1016');
    rect(x, y, w, size, grad);
    for (let k = 48; k < w; k += 142) {
      rect(x + k, y - 3, 11, size + 6, '#121e28');
      rect(x + k + 1, y - 2, 8, size + 4, grad);
      line(x + k + 1, y, x + k + 1, y + size, '#817466', 1);
    }
  }

  function atmosphere(district, indoors) {
    let fog = overlayBank.get(district.haze);
    if (fog) return fog;
    fog = surface(12, 720);
    const c = fog.getContext('2d');
    const mist = c.createLinearGradient(0, 115, 0, 720);
    mist.addColorStop(0, '#15253300');
    mist.addColorStop(.43, district.haze + (indoors ? '16' : '26'));
    mist.addColorStop(.78, district.scene === 'gorge' ? '#1b234789' : '#14233392');
    mist.addColorStop(1, '#07111ddb');
    c.fillStyle = mist; c.fillRect(0, 115, 12, 605);
    const rim = c.createLinearGradient(0, 0, 0, 274);
    rim.addColorStop(0, '#06111ca6'); rim.addColorStop(1, '#06111c00');
    c.fillStyle = rim; c.fillRect(0, 0, 12, 274);
    overlayBank.set(district.haze, fog);
    return fog;
  }

  function distantViaduct(w, t, gorge) {
    const spacing = 464;
    const off = (w.camera * (gorge ? .37 : .29)) % spacing;
    const base = gorge ? 369 : 403;
    for (let n = -1; n <= 3; n++) {
      const x = n * spacing - off;
      if (x + spacing < -1 || x > 1281) continue;
      g.save(); g.translate(x, base);
      g.fillStyle = gorge ? '#131d3194' : '#14263580';
      g.fill(viaduct);
      line(0, 0, 464, 0, '#6d839474', 1);
      line(0, -26, 464, -26, '#84919c58', 1);
      for (let i = 23; i < spacing; i += 74) {
        line(i, -26, i + 1, 0, '#141d2cc2', 2);
      }
      if (gorge && n % 2 === 0) {
        line(224, 0, 224, -98, '#142133b7', 5);
        line(224, -96, 266, -102, '#142133b7', 3);
        line(260, -102, 260, -92, '#142133b7', 3);
        disc(260, -92, 3.2, '#c7ccd9ac');
        glow(260, -92, 31, '#d6e0e9', .30);
      }
      g.restore();
    }
    if (gorge) {
      // Wide strokes follow the ravine rather than covering the playable line.
      rect(0, 556, 1280, 1, '#8b94ad25');
      if (t) {
        for (let i = 0; i < 13; i++) {
          const x = 1380 - (i * 197 + t * (11 + i % 4 * 5) + w.camera * .28) % 1560;
          const y = 566 + (i * 23) % 140;
          glow(x, y, 23 + i * 3, '#99b9cf', .039);
        }
      }
    }
  }

  function galleryArchitecture(w, t) {
    const spacing = 416, offset = (w.camera * .48) % spacing;
    for (let i = -1; i < 4; i++) {
      const x = i * spacing - offset;
      if (x + spacing < -16 || x > 1296) continue;
      g.drawImage(art.tex2, x, 111, spacing, 444);
      rect(x, 111, spacing, 444, '#0f293c85');
      pipes(x, 125, spacing + 1, 31);
      pipes(x, 438, spacing + 1, 23);
      for (const [dy, width, tint] of [[4, 17, '#14212d'], [1, 9, '#584d42'], [0, 2, '#9a8066']]) {
        g.beginPath();
        g.moveTo(x + 24, 558);
        g.lineTo(x + 24, 260 + dy);
        g.quadraticCurveTo(x + 204, 6 + dy, x + 393, 260 + dy);
        g.lineTo(x + 393, 558);
        g.strokeStyle = tint; g.lineWidth = width; g.stroke();
      }
      beam(x + 4, 120, 450, .64);
      hangingLight(x + 206, 170, t);
      if (t && i % 2 === 0) smoke(x + 338, 459, t + i, .64);
    }
  }

  function scenery(w, track, t) {
    const zone = w.zone || 0, district = districts[zone] || districts[0];
    const distance = sat(w.camera / Math.max(1, (track.span || 4810) - 1280));
    const source = art[district.sky] || (zone === 7 ? art.horizon : art.sky3);
    const width = Math.max(1280, 720 * source.width / source.height) * district.lens;
    const h = width * source.height / source.width;
    const x = -(width - 1280) * (.08 + .84 * distance);
    g.drawImage(source, x, -(h - 720) * district.y, width, h);
    rect(0, 0, 1280, 720, district.wash);
    const cold = zone === 1 || zone === 5 || zone === 7 || zone === 8;
    const indoors = zone === 2 || zone === 9;
    const copper = zone === 4 || zone === 6;
    if (zone === 7 || zone === 8) distantViaduct(w, t, zone === 8);
    if (zone === 9) galleryArchitecture(w, t);
    if (zone === 0) {
      // Lamps follow their painted windows; the town has its own moving breath.
      const yy = -(h - 720) * district.y;
      for (const [px, py, radius] of [[307,454,71],[451,454,34],[1001,469,59],[1368,420,89],[1512,318,33]]) {
        const lx = x + px * width / 1600, ly = yy + py * h / 873;
        if (lx > -radius && lx < 1280 + radius) {
          glow(lx, ly, radius, '#e99a46', .19 + Math.sin(t * 2.2 + px) * .023);
        }
      }
      if (t) {
        smoke(x + .22 * width, yy + .355 * h, t * .58, 1.48);
        smoke(x + .725 * width, yy + .239 * h, t * .71, 1.06);
      }
    }
    if (zone === 4 || zone === 5) {
      // The city has a second railway. Its slowly passing windows are *not*
      // play surfaces, so they sit low, behind a bank of smoke.
      const offset = (w.camera * .28 + t * (zone === 4 ? 61 : 17)) % 1090;
      const railY = zone === 4 ? 375 : 407;
      g.save();
      g.globalAlpha = zone === 4 ? .58 : .65;
      for (let n = -1; n < 3; n++) {
        const a = 1090 * n - offset;
        if (a > 1290 || a + 1090 < 0) continue;
        bridgeSupports(a, railY + 10, 1090, 475, '#11212c');
        detail(art.machinery, 13, 191, 613, 33, a, railY, 1091, 26);
        if (zone !== 5) {
          for (let car = 0; car < 6; car++) {
            const px = a + 181 * car;
            const carH = [77,104,69,87,62,81][car];
            g.save();
            g.translate(px, railY);
            g.scale(1, carH / 104);
            // Vary the carriage silhouette so light can slip between the roofs.
            g.clip(carriage);
            if (car % 2) { g.translate(181, 0); g.scale(-1, 1); }
            detail(art.machinery, 2, 51, 206, 138, 0, -104, 181, 104);
            g.restore();
            if (car % 3 === 1) {
              rect(px + 77, railY - carH - 12, 8, 15, '#1a1b22');
              if (t) smoke(px + 81, railY - carH - 12, t + car, .86);
            }
          }
        } else {
          for (let k = 0; k < 5; k++) {
            const sx = a + k * 218;
            line(sx, railY, sx, railY - 117, '#0f1822', 6);
            rect(sx - 3, railY - 109, 51, 3, '#202d3a');
            line(sx, railY - 87, sx + 44, railY - 109, '#141d27', 3);
            rect(sx + 24, railY - 116, 10, 17, '#17202a');
            disc(sx + 29, railY - 111, 3.1, '#eca16c');
            glow(sx + 29, railY - 111, 19, '#ea9c61', .44);
          }
        }
      }
      g.restore();
    }

    if (zone === 2) {
      // Under the boiler district. The relief and rails come from the original sheets.
      const offset = (w.camera * .5) % 493;
      for (let k = -1; k < 4; k++) {
        const a = k * 493 - offset;
        if (a > 1280 || a + 493 < 0) continue;
        g.drawImage(art.tex2, a, -96, 494, 300);
        g.drawImage(art.tex2, a, 204, 494, 300);
        g.drawImage(art.tex2, a, 504, 494, 300);
        rect(a, 0, 494, 720, '#09172176');
        pipes(a, 172, 494, 37);
        pipes(a, 217, 494, 17);
        pipes(a, 424, 494, 43);
        detail(art.machinery, 336, 230, 26, 370, a + 206, -49, 48, 698);
        if (t) smoke(a + 187, 206, t + k, 1.1);
      }
    }

    if (zone === 3 || zone === 1 || zone === 2) {
      const tile = indoors ? 495 : 721;
      const offset = (w.camera * .52) % tile;
      g.save();
      g.globalAlpha = indoors ? .94 : .59;
      for (let k = -1; k < 4; k++) {
        const a = k * tile - offset;
        if (a > 1340 || a + tile < -60) continue;
        if (zone === 1) {
          line(a, 650, a, 108, '#152632', 13);
          line(a - 32, 109, a + 173, 109, '#172832', 13);
          line(a, 218, a + 169, 109, '#172832', 6);
          line(a - 22, 111, a + 21, 54, '#172832', 4);
          line(a + 21, 54, a + 160, 111, '#172832', 3);
          line(a + 141, 113, a + 141, 232, '#1b2933', 2);
          rect(a + 138, 225, 7, 9, '#1b2933');
          disc(a + 21, 54, 3, '#ffba7b');
        } else {
          const girder = indoors ? 89 : 49;
          g.save();
          g.translate(a, girder);
          line(0, 224, 172, 0, '#0b161f', 17);
          line(tile, 224, tile - 172, 0, '#0b161f', 17);
          line(0, 207, 165, 0, '#755a43', 2);
          line(tile, 207, tile - 165, 0, '#755a43', 2);
          beam(0, -girder, 720, indoors ? 1.03 : .76);
          detail(art.machinery, 9, 195, 624, 42, -3, -34, tile + 5, 47);
          g.restore();
          hangingLight(a + 119, girder + 56 + (indoors ? 31 : 0), t);
        }
      }
      g.restore();
    }
    g.drawImage(atmosphere(district, indoors), 0, 0, 1280, 720);
    // Parallax cables at different depths help read speed without a strobing foreground.
    if (zone !== 8 && zone !== 9) {
      g.save();
      g.globalAlpha = indoors ? .68 : .51;
      const period = indoors ? 495 : 682;
      for (let a = -((w.camera * .67) % period); a < 1280; a += period) {
        const y = zone === 3 || indoors ? 0 : (zone === 5 ? 102 : 52);
        if (zone !== 3 && !indoors) {
          line(a, y - 17, a, y + 638, '#0a1720', 5);
          line(a - 32, y, a + 36, y, '#0a1720', 5);
          line(a - 18, y, a, y + 27, '#131d22', 4);
        }
        for (let k = 0; k < 3; k++) {
          g.beginPath();
          g.moveTo(a, y + k * 4);
          g.quadraticCurveTo(a + period * .48, y + 67 + k * 37, a + period, y + k * 4);
          g.strokeStyle = '#081521';
          g.lineWidth = k === 1 ? 2.4 : 1.1;
          g.stroke();
        }
      }
      g.restore();
    }
    if (t && (cold || copper)) {
      const wind = zone === 8 ? Math.abs(Number(w.windForce) || 0) : 0;
      const gust = w.wind === 'gust' || w.windPhase === 'gust' || w.windPhase === 'live' || wind > 80;
      const warning = w.wind === 'warning';
      for (let k = 0; k < (cold ? 59 : 28); k++) {
        const u = 44 + (k * .63 % 1) * 112;
        const x = 1320 - (k * 229 + w.camera * .76 + t * u * (gust ? 1.65 : warning ? 1.27 : 1)) % 1380;
        const y = (k * 139 + t * (cold ? 32 : -19) + Math.sin(k + t * .9) * 14 + 108000) % 720;
        line(x, y, x + u * (gust ? .12 : .035), y + (cold ? -2.35 : 1.2), cold ? '#cce0ed69' : '#ffb67064', 1.05);
      }
    }
  }

  function deck(roof, zone, lift) {
    const { x, y, width } = roof;
    const newChapter = zone >= 7;
    const coldRail = zone === 1 || zone === 7 || zone === 8;
    // Focus comes from edges and detail, not oversaturation. The rail is behind Irma.
    g.save();
    g.beginPath(); g.rect(x, y - 95, width, 455); g.clip();
    if (!lift) {
      for (let a = 24; a < width - 18; a += 216) {
        beam(x + a, y + 16, 368, .52);
        line(x + a, y + 105, x + a + 98, y + 12, '#0f1b24', 10);
        line(x + a, y + 104, x + a - 98, y + 13, '#121a20', 10);
        if (newChapter) {
          line(x + a, y + 101, x + a + 96, y + 10, '#65778194', 1.6);
          line(x + a, y + 101, x + a - 97, y + 10, '#53647484', 1.2);
        }
      }
    }
    for (let a = x + 7; a < x + width - 8; a += 103) {
      line(a, y - 43, a, y - 4, '#1c2123', 5);
      line(a + 1, y - 42, a + 1, y - 3, '#685646', 1.5);
    }
    for (const h of [42, 23]) {
      line(x + 5, y - h, x + width - 7, y - h, '#171b22', 5);
      line(x + 5, y - h - 1.5, x + width - 7, y - h - 1.5, '#846044', 1.6);
    }
    for (let dx = 0; dx < width; dx += 245) {
      detail(art.machinery, 41, 195, 224, 41, x + dx, y - 1, 246, 40);
      if (!lift && (zone === 2 || zone === 9)) pipes(x + dx, y + 47, 246, 19);
    }
    if (newChapter) {
      for (let dx = 9; dx < width; dx += 42) {
        const px = x + dx;
        const flake = coldRail ? 1 + (dx % 13) * .17 : 1;
        line(px, y + 1, px + 8 + dx % 12, y + 1, coldRail ? '#d9e8eab9' : '#c8a47fb4', flake);
        disc(px, y + 23, 3.2, '#0b1521');
        disc(px - .5, y + 22, 1.1, coldRail ? '#93a5b7' : '#9a816a');
      }
      if (!lift && width >= 225) {
        const lx = x + 36;
        rect(lx - 11, y + 11, 22, 23, '#161b25');
        rect(lx - 8, y + 13, 16, 17, '#493e31');
        line(lx - 6, y + 16, lx + 6, y + 16, '#995d48', 1);
        line(lx - 6, y + 26, lx + 6, y + 26, '#8e6e5f', 1);
        disc(lx, y + 21, 3.5, coldRail ? '#b7d1dc' : '#e8a96e');
        glow(lx, y + 20, 33, coldRail ? '#b7d1dc' : '#e8a96e', .32);
      }
    }
    if (lift) {
      rect(x, y + 12, width, 5, '#171b1f');
      rect(x, y + 17, width, 3, '#a58056');
      for (const lx of [x + 13, x + width - 14]) {
        disc(lx, y + 17, 7, '#151c22'); disc(lx, y + 17, 4, amber);
        glow(lx, y + 17, 24, amber, .4);
      }
    }
    g.restore();
    line(x, y, x + width, y, coldRail ? iceLight : '#d6bb90', coldRail ? 2.1 : 2.5);
    const count = lift || (roof.gap || 0) > 40 ? 0 : Math.min(4, Math.floor(width / 30));
    for (let i = 0; i < count; i++) {
      line(x + width - 21 * count + 20 * i, y + 18, x + width - 21 * count + 20 * i + 12, y + 5, '#d28c54', 7);
    }
  }


  function wagon(roof, index, t, scene) {
    if (window.noirWagon) return window.noirWagon(g, art, roof, index, t, scene);
    const { x, y, width } = roof;
    g.save();
    g.translate(x, y);
    if (index % 2) {
      g.translate(width, 0);
      g.scale(-1, 1);
    }
    // Painted end panels meet at a real door frame, with an uninterrupted walkable roof.
    const join = Math.round(width * .49);
    detail(art.rails, 686, 300, 393, 311, 0, 0, join + 1, 310);
    detail(art.rails, 3, 299, 383, 313, join, 0, width - join, 310);
    rect(join - 7, 13, 14, 300, '#36272b');
    rect(join - 6, 14, 3, 300, '#966249');
    for (let y = 19; y < 315; y += 23) disc(join + 1, y, 2.25, '#bf876a');
    line(0, 0, width, 0, '#dfc094', 2.4);
    // Vents sit behind the landing plane, never across the jump silhouette.
    if (width > 460 && index % 3 === 1) {
      const railX = width * .49;
      for (const pos of [0, 37, 76]) {
        line(railX + pos, -30, railX + pos, -1, '#1a262c', 5);
        line(railX + pos + 1, -30, railX + pos + 1, -2, '#998266', 1.4);
      }
      for (const off of [15,30]) {
        line(railX - 2, -off, railX + 78, -off, '#1a262c', 4);
        line(railX - 2, -off - 1, railX + 78, -off - 1, '#967d60', 1);
      }
    }
    if (index === 0 || index === 3) {
      g.save();
      g.clip(new Path2D('M99 0 L99 -43 104 -45 104 -77 98 -79 100 -84 115 -93 114 -99 129 -99 129 -93 147 -82 147 -78 140 -76 140 -46 146 -44 146 0 Z'));
      detail(art.rails, 35, 167, 60, 129, 98, -103, 49, 103);
      g.restore();
      if (t) smoke(122, -98, t, .85);
    }
    for (const position of [.33, .72, .9]) glow(width * position, 158, 74, amber, .12 + .02 * Math.cos(t * 3));
    g.restore();
  }

  function couplers(w, track) {
    const left = track.hitch, right = track.roofs[2].x;
    const half = Math.min(14, w.gap / 2);
    for (const [edge, direction] of [[left, 1], [right, -1]]) {
      g.save();
      g.translate(edge, 523);
      g.scale(direction, 1);
      rect(-31, -16, 32 + half, 32, '#170f1a');
      rect(-29, -12, half + 28, 14, '#805443');
      rect(half - 8, -23, 9, 46, '#c59b67');
      line(half - 5, -16, half - 5, 15, w.mode === 'brake' ? amber : mint, 4);
      g.restore();
    }
    if (w.gap <= 26) glow(left + 13, 520, 30, mint, .36);
    const cabinetX = right + 166;
    g.save();
    g.translate(cabinetX, 328);
    // Trace the actual brake, excluding the sky and handrail in the painting.
    g.clip(new Path2D('M1 82 V73 H2 V62 H5 V47 H9 V37 Q10 21 24 20 H35 L42 24 L52 11 L51 9 L56 2 Q60 0 64 6 L65 8 L59 15 L57 14 L45 29 L47 34 V47 H51 V62 H52 V74 H57 V82 Z'));
    detail(art.machinery, 228, 340, 78, 94, 0, 0, 68, 82);
    g.restore();
    glow(cabinetX + 35, 360, 30, w.gap <= 26 ? mint : amber, .45);
    if (w.mode !== 'brake') return;
    const center = w.x + 62;
    const start = center - 205;
    const scale = 410 / track.brakeStart;
    const zone = start + (track.brakeStart - track.brakeMax) * scale;
    const width = (track.brakeMax - track.brakeMin) * scale;
    const pointer = start + Math.min(track.brakeStart, Math.max(0, track.brakeStart - w.gap)) * scale;
    rect(start - 16, 136, 442, 76, '#0b1524ef');
    rect(start, 178, 410, 13, '#5f5146');
    rect(zone, 176, width, 17, mint);
    for (let i = 0; i < 7; i++) line(zone + 5 + i * 18, 191, zone + 13 + i * 18, 178, '#215653', 3);
    g.fillStyle = mint;
    g.font = 'bold 16px Segoe UI, sans-serif';
    g.textAlign = 'center';
    g.fillText(w.mustRelease ? 'ОТПУСТИ И ПОВТОРИ' : w.braking && w.gap <= track.brakeMax ? 'ОТПУСТИ' : 'ДЕРЖИ ↓', zone + width / 2, 165);
    line(pointer, 166, pointer, 201, '#fff1cc', 5);
    disc(pointer, 170, 7, '#fff1cc');
  }

  function ring(w, track, t) {
    const { x, y } = track.pivot;
    const left = x - 329, right = x + 309;
    for (const px of [left, right]) {
      detail(art.rails, 309, 67, 25, 209, px - 14, 57, 28, 373);
      detail(art.rails, 300, 268, 46, 25, px - 25, 404, 50, 26);
      const sign = px === left ? 1 : -1;
      line(px, 153, px + 92 * sign, 45, '#251e26', 13);
      line(px, 152, px + 92 * sign, 44, '#a86543', 3);
    }
    detail(art.rails, 301, 48, 520, 22, left - 14, 34, right - left + 28, 25);
    detail(art.rails, 526, 35, 67, 97, x - 37, 14, 74, 88);
    g.save();
    g.translate(x, y);
    g.rotate(w.mode === 'swing' ? -w.angle * .55 : Math.sin(t * 2) * .075);
    for (const [color, width] of [['#462216', 13], ['#e39b49', 9], ['#ffebb4', 3]]) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.arc(0, 0, 28, 0, tau);
      g.stroke();
    }
    line(-18, 20, -58, 63 + 5 * Math.sin(t * 4), '#ba3525', 9);
    line(-15, 21, -39, 68, '#852425', 6);
    g.restore();
    glow(x, y, 70, w.mode === 'swing' ? mint : amber, .26);
    if (w.mode === 'swing') {
      line(x, y + 25, w.x, w.y - 111, '#2b1921', 8);
      line(x, y + 25, w.x, w.y - 111, '#ffdfa2', 3);
    }
  }

  function windRibbon(x, y, t, wind, down = false) {
    g.save(); g.translate(x, y);
    const wave = down ? 0 : t * (wind ? 9 : 4);
    const lo = wind ? 12 : down ? 1 : 4, reach = wind ? 80 : down ? 24 : 54;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(16, 12 + Math.sin(wave) * lo, reach * .64, -4 - Math.sin(wave + .4) * lo, reach, 12 + Math.sin(wave + 1.2) * lo);
    g.lineTo(reach - 9, 15 + Math.sin(wave + 1.4) * lo);
    g.lineTo(reach - 3, 21 + Math.sin(wave + 1.1) * lo);
    g.bezierCurveTo(reach * .66, 10 - Math.sin(wave + .6) * lo, 13, 19 + Math.sin(wave) * lo, 0, 10);
    g.closePath();
    g.fillStyle = '#9b524b'; g.fill();
    g.lineWidth = 1.15; g.strokeStyle = '#eb9c817a'; g.stroke();
    g.restore();
  }

  function grappleRings(w, track, t, reduced) {
    const rings = track.rings;
    if (!Array.isArray(rings) || !rings.length) return;
    const II = w.zone >= 7;
    const rough = w.wind === 'gust' || w.windPhase === 'gust' || w.windPhase === 'live' || Math.abs(Number(w.windForce) || 0) > 80;
    const warning = w.wind === 'warning';
    const luminous = II ? '#e5eee0' : '#fbe7b4';
    const focused = a => a && (a === w.hookTarget || (a.id != null && a.id === w.hookTarget?.id));
    const locked = a => a && (a === w.grapple || (a.id != null && a.id === w.grapple?.id));
    for (const a of rings) {
      if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || a.x < w.camera - 160 || a.x > w.camera + 1440) continue;
      const { x, y } = a;
      const active = locked(a), target = focused(a) && !active;
      const flag = w.zone !== 9 && !(a.tag === 'chain' && a.chain && !target && !active);
      g.save(); g.translate(x, y);
      // Industrial suspension strands continue to the overhead rail so the
      // traversal rings read as real hardware, never as floating HUD dots.
      const mount = w.zone === 9 ? Math.min(-57, 134 - y) : -y - 8;
      line(-11, mount, -11, -13, '#131d28', 3.75);
      line(11, mount, 11, -13, '#15212a', 3.75);
      line(-10.2, mount, -10.2, -15, '#8a9ba565', 1);
      line(11.9, mount, 11.9, -15, '#a2998a46', 1);
      for (let h = -61; h > mount + 8; h -= 54) {
        line(-13, h, 13, h, '#344252', 2.8);
        line(-12, h - 1, 13, h - 1, '#75828a85', 1);
      }
      line(-8, -56, -8, -18, II ? '#788995' : '#9b7153', 1.2);
      line(12, -55, 12, -17, '#b6a58e78', 1.1);
      rect(-19, -35, 38, 15, '#1b2932');
      line(-18, -35, 18, -35, '#b19b7c', 1.9);
      disc(-13, -28, 2.5, '#a79173'); disc(13, -28, 2.5, '#856f5b');
      if (flag) windRibbon(13, -40, warning ? t * 1.45 : t, rough, reduced);
      g.fillStyle = '#252b33'; g.fill(renderedRing, 'evenodd');
      g.lineWidth = target || active ? 2.65 : 1.75;
      g.strokeStyle = active ? mint : target ? luminous : railBrass;
      g.stroke(renderedRing);
      g.strokeStyle = active ? '#d8fff2' : '#f6dab88f';
      g.lineWidth = 2.05;
      g.beginPath(); g.arc(0, 0, 16, Math.PI * 1.12, Math.PI * 1.76); g.stroke();
      if (target || active) {
        glow(0, 0, target ? 42 : 55, active ? mint : luminous, active ? .43 : .31);
        const pulse = reduced ? 0 : Math.sin(t * 4.7) * 2.4;
        const extent = 29 + pulse;
        for (const h of [-1, 1]) for (const v of [-1, 1]) {
          g.beginPath(); g.moveTo(h * (extent - 8), v * extent);
          g.lineTo(h * extent, v * extent); g.lineTo(h * extent, v * (extent - 8));
          g.strokeStyle = active ? '#c3edd4d9' : '#fbebcbe3'; g.lineWidth = 1.8; g.stroke();
        }
        if (target && a.chain) {
          disc(0, 0, 2.25, luminous);
          for (const h of [-1, 1]) line(h * 4, 0, h * 8, 0, '#fff0bd9e', 1);
        }
      }
      g.restore();
    }
    if (w.grapple) {
      // The highlight sits inside a dark braided line. Target brackets are never
      // the only signal; the player sees a fully connected cable at all times.
      const { x, y } = w.grapple;
      const wrist = w.y - 86;
      line(x, y + 12, w.x, wrist, '#141922', 6.05);
      line(x, y + 12, w.x, wrist, '#c7bf9c', 3.25);
      line(x + .52, y + 12, w.x + .7, wrist, '#f4e3ba', 1.12);
      if (!reduced) {
        const q = fract(t * 2.9);
        const lx = mix(w.x, x, q), ly = mix(wrist, y + 12, q);
        disc(lx, ly, 2.45, '#e1f3ce');
      }
    }
  }

  function movementAccent(w, reduced) {
    const pulse = sat((w.dashFlash || 0) * 5);
    if (pulse > 0) {
      const tint = w.zone >= 7 ? '#b9dfec' : '#e3b187';
      if (!reduced && Array.isArray(w.dashFX)) {
        const count = w.dashFX.length;
        for (let i = Math.max(0, count - 8); i < count; i++) {
          const a = w.dashFX[i], life = sat((a.life || 0) * 3);
          if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || life === 0) continue;
          const dir = a.face || w.face || 1, y = a.y - 62 + i % 3 * 14;
          g.save(); g.globalAlpha = life * .75;
          line(a.x - dir * (52 + 6 * (count - i)), y + 7, a.x - dir * 9, y, tint, 1.85);
          line(a.x - dir * 43, y + 13, a.x - dir * 26, y + 14, '#f6dbc0', 1);
          g.restore();
        }
      }
      glow(w.x - (w.face || 1) * 15, w.y - 56, 61 - 19 * pulse, tint, pulse * .32);
    }
    if (!reduced && w.landImpact > .12 && w.floor >= 0) {
      const fade = sat(w.landImpact);
      for (let i = 0; i < 6; i++) {
        const n = Math.floor(i / 2) + 1, dir = i % 2 ? 1 : -1;
        const px = w.x + dir * (14 + n * (15 - fade * 9)), py = w.y - n * n * (1.45 - fade * .9);
        g.save(); g.globalAlpha = fade * .38;
        disc(px, py, 1.4 + (i % 3) * .36, w.zone >= 7 ? '#d3e2e4' : '#dbbb91');
        g.restore();
      }
    }
  }

  function locomotive(x, y, t, size) {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    // Clip the cab, stack, cowcatcher and wheels, so the engine can cross the hinged span.
    g.save();
    g.clip(new Path2D('M-308 -195 L-259 -195 L-256 -160 L-158 -154 L-145 -129 L-103 -133 L-101 -159 L-73 -158 L-67 -121 L-37 -120 L-30 -133 L-16 -132 L-12 -112 L-20 -105 L-1 -10 L-33 -10 L-51 0 L-127 0 L-171 -7 L-226 0 L-308 -4 Z'));
    detail(art.machinery, 241, 0, 308, 195, -308, -195, 308, 195);
    g.restore();
    if (t) smoke(-87, -156, t * 1.5, 1.6);
    glow(-24, -118, 45, amber, .53);
    for (let i = 0; i < 4; i++) {
      const carX = -311 - (i + 1) * 281;
      detail(art.machinery, 0, 46, 234, 147, carX, -157, 280, 156);
      glow(carX + 135, -77, 55, amber, .2);
      if (i === 3) {
        detail(art.rails, 81, 408, 127, 124, carX + 76, -139, 110, 109);
        glow(carX + 134, -84, 66, amber, .29);
        window.noirInspectors?.litWindow(g, carX + 131, -84, t);
      }
    }
    g.restore();
  }

  function tower(w, track, t) {
    const pivot = 4355, height = 212;
    // Upper track and moving span are in the same coordinate system as the rope.
    detail(art.machinery, 20, 191, 675, 53, 3565, height, 802, 57);
    for (const x of [3650, 4035, 4265]) {
      detail(art.machinery, 338, 234, 18, 347, x, height + 31, 25, 500);
    }
    detail(art.machinery, 648, 189, 87, 107, pivot - 50, height - 10, 95, 112);
    g.save();
    g.translate(pivot, height);
    g.rotate(-.255 * (1 - w.weight));
    detail(art.machinery, 723, 191, 302, 61, 0, 0, 451, 72);
    line(0, 1, 451, 1, '#ffdb9c', 4);
    g.restore();
    rect(pivot + 448, height, 110, 500, '#201b24');
    const signal = w.weight === 1 ? mint : '#ff6936';
    const pole = pivot - 96;
    line(pole, height, pole, height - 90, '#2d1e22', 12);
    disc(pole, height - 88, 22, '#301e1a');
    disc(pole, height - 88, 16, '#b37142');
    disc(pole, height - 88, 12, signal);
    glow(pole, height - 88, 65, signal, .53);
    const rope = track.rope;
    const bottom = 389 + w.weight * 138;
    line(rope, height + 36, rope, bottom + 16, '#24151d', 11);
    line(rope, height + 36, rope, bottom + 16, '#e8b570', 6);
    for (let j = bottom; j > height + 42; j -= 10) line(rope - 3, j, rope + 3, j - 6, '#875433', 3);
    detail(art.machinery, 389, 448, 97, 108, rope - 51, bottom, 102, 115);
    line(rope - 59, 281, rope - 59, 652, '#363337', 6);
    line(rope + 59, 281, rope + 59, 652, '#363337', 6);
    glow(rope, bottom + 87, 37, mint, .24);
    if (w.mode === 'weight') {
      rect(rope + 80, 375, 13, 142, '#172036');
      rect(rope + 82, 377, 9, 138 * w.weight, mint);
    }
    if (w.mode === 'crossing') {
      locomotive(3530 + w.crossing * 331, height, t, .93);
    }
  }

  function lensFinish(upperReadability) {
    const key = upperReadability ? 'finishII' : 'finishI';
    let layer = overlayBank.get(key);
    if (layer) return layer;
    layer = surface(640, 360);
    const c = layer.getContext('2d');
    let gradient = c.createLinearGradient(0, 282, 0, 360);
    gradient.addColorStop(0, '#050c1900');
    gradient.addColorStop(.63, upperReadability ? '#070e2060' : '#060d1b73');
    gradient.addColorStop(1, upperReadability ? '#070e2096' : '#060d1bb7');
    c.fillStyle = gradient; c.fillRect(0, 282, 640, 78);
    gradient = c.createLinearGradient(0, 0, 640, 0);
    gradient.addColorStop(0, '#07101c62'); gradient.addColorStop(.16, '#07101c00');
    gradient.addColorStop(.84, '#07101c00'); gradient.addColorStop(1, '#07101c62');
    c.fillStyle = gradient; c.fillRect(0, 0, 640, 360);
    overlayBank.set(key, layer);
    return layer;
  }

  function level(w, track, reduced) {
    const t = reduced ? 0 : w.time;
    g.save();
    scenery(w, track, t);
    g.translate(-w.camera, 0);
    if ((track.final ?? !track.span) && w.camera > 2200) tower(w, track, t);
    for (const [index, roof] of track.roofs.entries()) {
      if (roof.x + roof.width < w.camera - 1 || roof.x > w.camera + 1281) continue;
      if ((roof.kind || (index < 4 ? 'wagon' : 'walkway')) === 'wagon' && roof.width >= 254) wagon(roof, index, t, track);
      else deck(roof, w.zone || 0, roof.kind === 'lift');
    }
    if ((track.coupler ?? !track.span) && w.camera < 1710) couplers(w, track);
    if (!track.rings?.length && (track.showRing ?? !track.span) && track.pivot &&
        w.camera + 1280 > track.pivot.x - 365 && w.camera < track.pivot.x + 341) ring(w, track, t);
    g.save();
    track.paint?.(g, w, track, t);
    g.restore();
    grappleRings(w, track, t, reduced);
    movementAccent(w, reduced);
    // A soft warm pool at knee height silhouettes the dark boots against the girders.
    glow(w.x, w.y - 61, 93, w.zone === 8 ? '#b9dbe7' : '#ffb478', w.zone === 2 || w.zone === 9 ? .145 : .122);
    irma(w, reduced);
    g.restore();
    if (!reduced && (w.zone === 0 || w.zone === 2 || w.zone === 3)) flecks(t, 11);
    g.drawImage(lensFinish(w.zone >= 7), 0, 0, 1280, 720);
    if (w.mode === 'fall') rect(0, 0, 1280, 720, 'rgba(8,13,22,' + (.76 - w.death * .65) + ')');
    if (w.mode === 'crossing') {
      rect(0, 0, 1280, 24, '#050b12');
      rect(0, 696, 1280, 24, '#050b12');
    }
  }



  return { ready, home, film, level };
})();
