'use strict';

// World coordinates are in a 1280 × 720 frame. Use the paintings as image atlases.
const artwork = (() => {
  const canvas = document.querySelector('canvas');
  const g = canvas.getContext('2d', { alpha: false });
  g.scale(canvas.width / 1280, canvas.height / 720);
  const art = {};
  const names = ['menu', 'horizon', 'cutscene', 'level', 'gameplay', 'interface'];
  const ready = Promise.all(names.map(async name => {
    const image = new Image();
    image.src = 'art/' + name + '.jpg';
    await image.decode();
    art[name] = image;
  })).then(prepare);
  const tau = Math.PI * 2;
  const amber = '#ffc278', mint = '#a3ffdb';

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
    const light = g.createRadialGradient(x, y, 0, x, y, size);
    light.addColorStop(0, color);
    light.addColorStop(1, color + '00');
    g.save();
    g.globalAlpha *= opacity;
    g.globalCompositeOperation = 'lighter';
    rect(x - size, y - size, size * 2, size * 2, light);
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

  // Local pivot coordinates in the enlarged running study.
  function cut(image, sx, sy, width, height, path, x, y) {
    const sprite = surface(width, height);
    const ctx = sprite.getContext('2d');
    ctx.clip(new Path2D(path));
    const scale = image.width / 1090;
    ctx.drawImage(image, sx * scale, sy * scale, width * scale / 2, height * scale / 2, 0, 0, width, height);
    return { sprite, x, y };
  }

  function prepare() {
    maskMenu();
    const part = (path, x, y) => cut(art.level, 110, 140, 310, 340, path, x, y);
    art.body = part('M90 194 L100 175 L127 154 L139 139 L144 116 L123 105 L139 73 L151 66 L166 65 L173 72 L176 91 L185 84 L190 73 L208 74 L215 85 L225 96 L218 119 L190 158 L205 186 L187 182 L175 200 L151 197 L134 191 L114 202 L97 200 Z', 166, 189);
    art.head = part('M180 66 L186 60 L177 57 L189 53 L180 47 L194 46 L190 40 L204 38 L215 32 L233 39 L239 35 L244 54 L237 62 L241 70 L237 72 L234 85 L220 80 L211 90 L189 76 L190 70 Z', 202, 80);
    art.cape = part('M207 87 C162 101 143 110 119 98 Q63 86 38 122 Q63 102 65 128 L53 169 L72 151 L99 146 L98 161 L132 155 L176 112 L209 95 Z', 200, 93);
    art.thigh = part('M168 176 L185 171 L206 191 L233 222 L236 241 L212 254 L198 249 L201 233 L165 207 L149 192 Z', 167, 190);
    art.shin = part('M199 237 L227 227 L236 243 L230 249 L245 292 L251 302 L236 308 L230 298 L211 257 Z', 217, 237);
    art.sole = part('M230 293 L238 289 L252 298 L271 293 L280 299 L269 311 L238 324 L232 308 Z', 243, 307);
    art.sleeve = part('M193 96 L212 100 L218 127 L222 135 L218 149 L204 154 L197 146 L188 124 L185 103 Z', 199, 105);
    art.glove = part('M202 146 L212 138 L234 136 L239 129 L245 125 L260 123 L263 137 L250 145 L237 147 L212 155 L206 154 Z', 210, 146);
  }

  function flecks(t, amount = 27) {
    for (let i = 1; i <= amount; i++) {
      const x = 1280 - (t * (20 + i % 7 * 17) + i * 173) % 1310;
      const y = (i * 113 + Math.cos(i + t * .9) * 26) % 720;
      disc(x, y, i % 4 === 0 ? 1.65 : 1, '#ffc584aa');
    }
  }

  function smoke(x, y, t, size = 1) {
    for (let i = 0; i < 11; i++) {
      const v = (i / 11 + t * .34) % 1;
      const puff = (6 + v * 28) * size;
      const cx = x - (v * 94 + Math.sin(i * 43) * 6) * size;
      const cy = y - (v * 48 + Math.sin(i * 32) * v * 11) * size;
      const cloud = g.createRadialGradient(cx, cy, 0, cx, cy, puff);
      cloud.addColorStop(0, 'rgba(253,220,187,' + (.36 * (1 - v)) + ')');
      cloud.addColorStop(1, 'rgba(255,230,221,0)');
      rect(cx - puff, cy - puff, puff * 2, puff * 2, cloud);
    }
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

  function limb(part, x, y, angle) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.drawImage(part.sprite, -part.x, -part.y);
    g.restore();
  }

  // Rig units are painted-atlas pixels; the root remains the physics foot point.
  const RIG_SCALE = .46;
  const CYCLE = 137;
  const STANCE = .56;
  const STRIDE = CYCLE * STANCE / RIG_SCALE;
  let previousMotion = null;
  const sat = n => Math.max(0, Math.min(1, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = n => { n = sat(n); return n * n * (3 - 2 * n); };
  const fract = x => x - Math.floor(x);

  function joint(x, y, fx, fy, upper, lower, bend) {
    const dx = fx - x, dy = fy - y;
    const distance = Math.min(upper + lower - .08, Math.max(Math.abs(upper - lower) + .08, Math.hypot(dx, dy)));
    const direction = Math.atan2(dy, dx);
    const turn = Math.acos((upper * upper + distance * distance - lower * lower) / (2 * upper * distance));
    return [x + Math.cos(direction + bend * turn) * upper, y + Math.sin(direction + bend * turn) * upper];
  }

  function segment(part, x, y, ex, ey, nx, ny) {
    const dx = ex - x, dy = ey - y;
    g.save();
    g.translate(x, y);
    g.rotate(Math.atan2(dy, dx));
    g.scale(Math.hypot(dx, dy) / Math.hypot(nx, ny), 1);
    g.rotate(-Math.atan2(ny, nx));
    g.drawImage(part.sprite, -part.x, -part.y);
    g.restore();
  }

  function gait(phase, side) {
    const p = fract(phase + (side < 0 ? .5 : 0));
    if (p < STANCE) {
      // Distance, not time, controls the support phase: the sole stays on the same roof point.
      return { x: STRIDE * (.5 - p / STANCE), lift: 0, pitch: 0, p, planted: true };
    }
    const u = (p - STANCE) / (1 - STANCE);
    const reach = STRIDE;
    const tangent = -reach * (1 - STANCE) / STANCE;
    const roll = u * u * (3 - 2 * u);
    return {
      x: -reach / 2 + reach * roll + tangent * (2 * u * u * u - 3 * u * u + u),
      lift: Math.pow(Math.sin(Math.PI * u), 1.65) * 55,
      pitch: .52 * Math.sin(Math.PI * 2 * u),
      p, planted: false
    };
  }

  function pose(w, reduced) {
    const grounded = w.floor >= 0 && w.mode !== 'fall';
    const suspended = ['swing', 'weight', 'crossing'].includes(w.mode);
    const last = previousMotion;
    if (!last || last.world !== w || w.time < last.t || Math.abs(w.x - last.x) > 160) {
      previousMotion = { world: w, t: w.time, x: w.x, grounded, suspended, vy: w.vy, liftOff: -1, impact: -1, intensity: 0, phase: 0, distance: w.step || 0 };
    }
    const m = previousMotion;
    if (!grounded && m.grounded && w.vy < -260 && !suspended) m.liftOff = w.time;
    if (grounded && !m.grounded && !m.suspended) {
      m.impact = w.time;
      m.intensity = sat((m.vy + 90) / 550);
    }
    if (!grounded || suspended) m.impact = -1;
    const step = w.step || 0;
    m.phase += (step - m.distance) * 29 / CYCLE;
    Object.assign(m, { t: w.time, x: w.x, grounded, suspended, vy: w.vy, distance: step });

    const speed = Math.abs(w.vx);
    const run = grounded && w.mode === 'run' ? smooth((speed - 16) / 118) : 0;
    const face = speed > 52 ? Math.sign(w.vx) : w.face;
    const phase = m.phase;
    const brake = w.mode === 'brake' && w.braking;
    const breath = reduced ? 0 : Math.sin(w.time * 2.45);
    const sincePush = m.liftOff < 0 ? 1 : w.time - m.liftOff;
    const sinceLand = m.impact < 0 ? 1 : w.time - m.impact;
    const impact = Math.max(m.intensity * Math.sin(Math.PI * sat(sinceLand / .21)), (w.landImpact || 0) * .55);
    const push = !grounded && !suspended && w.vy < 0 ? 1 - smooth(sincePush / .101) : 0;
    const ascent = sat(-w.vy / 570);
    const falling = sat(w.vy / 580);
    const travel = sat(speed / 330);

    if (suspended) {
      const swing = w.mode === 'swing';
      const loaded = w.mode === 'crossing' ? 1 : smooth((w.weight || 0) * 4);
      const drag = swing ? Math.max(-1, Math.min(1, (w.omega || 0) / 2)) : 0;
      // The near hand is the pivot. Body, boots and cape trail it independently.
      return { grounded: false, suspended: true, face: 1, turn: swing ? -w.angle * .65 : 0,
        hipX: swing ? 10 - drag * 24 : mix(33, 19, loaded),
        hipY: swing ? 148 : mix(143, 166, loaded), lean: swing ? .06 - .12 * drag : -.08,
        cape: swing ? -.08 + .19 * drag : -.58 + breath * .02, head: swing ? -.25 : .13,
        legs: [
          { x: swing ? -60 - drag * 37 : -12, y: swing ? 230 : 245 + loaded * 28, pitch: .46 },
          { x: swing ? 35 - drag * 45 : 64 - loaded * 23, y: swing ? 259 : 222 + loaded * 33, pitch: .64 }
        ],
        hands: swing ? [[-19, 16], [0, 0]] : [[-13, 30], [0, 0]]
      };
    }

    const bob = run * (1 - Math.cos(phase * tau * 2)) * 3.2;
    const hipY = grounded ? mix(-165, -145, run) + bob + impact * 25 + (brake ? 45 : 0) : -143 + push * 20;
    const hipX = grounded ? (brake ? -20 : run * 7 - impact * 7) : 5 + travel * 3;
    const lean = grounded ? (brake ? .28 : run * .21 + impact * .13) : .03 + travel * .17 - falling * .15;
    const legs = [-1, 1].map(side => {
      const f = gait(phase, side);
      if (grounded) {
        const idleX = brake ? (side > 0 ? 52 : -40) : side * 19;
        return { x: mix(idleX, f.x, run), y: -17 - f.lift * run * (1 - impact * .42),
          pitch: f.pitch * run, planted: f.planted || run === 0, p: f.p };
      }
      const tuck = 1 - falling;
      const x = mix(side > 0 ? 53 : -48, side > 0 ? 42 : -12, falling) * (.8 + travel * .2);
      const y = side > 0 ? -31 - 43 * tuck : -14 - 28 * (1 - ascent) * tuck;
      return { x: mix(x, side * 34, push), y: mix(y, -17, push),
        pitch: mix(side > 0 ? .08 : .54, .23, falling) * (1 - push) };
    });
    const hands = [-1, 1].map(side => {
      if (brake) return [59 + side * 12, 72 - side * 10];
      if (!grounded) return [mix(44 + side * 37, 45 - side * 52, ascent),
        mix(39, 54 + side * 18, falling) + push * 22];
      // Opposite foot drives each shoulder; during stance hand travel lags the boot.
      const sweep = -Math.cos((phase + (side < 0 ? .5 : 0)) * tau - .27);
      return [41 + side * 7 + sweep * run * 55 - impact * 14,
        78 - run * (33 + sweep * 15) - impact * 12 + breath * (1 - run) * 1.6];
    });
    return { grounded, suspended: false, face, hipX, hipY, lean, legs, hands,
      cape: mix(-.56, .13, travel) - falling * .36 + breath * (1 - run) * .028,
      head: -lean * .73 + (brake ? .13 : 0) - ascent * .065 };
  }

  function irma(w, reduced) {
    const p = pose(w, reduced);
    g.save();
    if (p.grounded) {
      for (const f of p.legs) {
        g.fillStyle = f.planted ? '#0c112685' : '#0c112636';
        g.beginPath();
        g.ellipse(w.x + f.x * RIG_SCALE * p.face, w.y + 1, 16, 3.6, 0, 0, tau);
        g.fill();
      }
    }
    if (p.suspended) {
      g.translate(w.x, w.y - 111);
      g.rotate(p.turn);
      g.scale(.405, .405);
    } else {
      g.translate(w.x, w.y);
      g.scale(RIG_SCALE * p.face, RIG_SCALE);
    }

    function leg(i) {
      const f = p.legs[i], x = p.hipX + (i ? 7 : -7), y = p.hipY;
      const [kx, ky] = joint(x, y, f.x, f.y, 74, 81, -1);
      segment(art.thigh, x, y, kx, ky, 50, 47);
      segment(art.shin, kx, ky, f.x, f.y, 26, 63);
      limb(art.sole, f.x, f.y, f.pitch);
    }

    function upperBody() {
      limb(art.body, 0, 0, 0);
      limb(art.head, 36, -109, p.head);
      glow(-11, -100, 25, amber, .24);
    }

    function arm(i) {
      const side = i ? 1 : -1;
      const x = 28 + side * 5, y = -84 + side * 3;
      const [fx, fy] = p.hands[i];
      const hx = p.suspended ? (fx - p.hipX) * Math.cos(p.lean) - (fy - p.hipY) * Math.sin(p.lean) : x + fx - 40;
      const hy = p.suspended ? (fx - p.hipX) * Math.sin(p.lean) + (fy - p.hipY) * Math.cos(p.lean) : y + fy;
      const reach = p.suspended ? Math.max(1, Math.hypot(hx - x, hy - y) / 99) : 1;
      const [ex, ey] = joint(x, y, hx, hy, 47 * reach, 55 * reach, p.suspended ? (i ? 1 : -1) : 1);
      segment(art.sleeve, x, y, ex, ey, 11, 41);
      segment(art.glove, ex, ey, hx, hy, 48, -12);
    }

    function torso() {
      g.translate(p.hipX, p.hipY);
      g.rotate(-p.lean);
    }

    g.save();
    torso();
    limb(art.cape, 35, -97, p.cape);
    g.restore();
    g.save();
    g.filter = 'brightness(.73) saturate(.82)';
    leg(0);
    g.save();
    torso();
    arm(0);
    g.restore();
    g.restore();
    leg(1);
    torso();
    upperBody();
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

  function scenery(w, t, reduced) {
    const distance = w.camera / 3530;
    g.drawImage(art.horizon, -308 * distance, 0, 1590, 720);
    const wash = g.createLinearGradient(0, 0, 1180, 500);
    wash.addColorStop(0, '#ffac5b3b');
    wash.addColorStop(.6, '#7460a51c');
    wash.addColorStop(1, '#162d50a1');
    rect(0, 0, 1280, 720, wash);

    // A second elevated line slides past the distant viaduct.
    const drift = reduced ? 0 : t * 24;
    const offset = -((w.camera * .32 + drift) % 500);
    g.save();
    g.globalAlpha = .74;
    g.translate(offset, 0);
    for (let i = 0; i < 4; i++) {
      const x = i * 500;
      rect(x, 340, 500, 14, '#211e37');
      bridgeSupports(x, 352, 180, 406, '#27223d');
      for (let n = 0; n < 4; n++) {
        const px = x + n * 125;
        const height = [74, 53, 69, 60][n];
        detail(art.gameplay, 1, 49, 213, 142, px, 341 - height, 126, height);
        if (n === 0 || n === 2) {
          rect(px + 21, 316 - height, 5, 25, '#231e32');
          if (!reduced) smoke(px + 23, 317 - height, t + n + i, .67);
        }
        glow(px + 80, 313, 36, amber, .1);
      }
    }
    g.restore();
    const mist = g.createLinearGradient(0, 200, 0, 700);
    mist.addColorStop(0, '#70568900');
    mist.addColorStop(.34, '#8467914f');
    mist.addColorStop(1, '#0c1929ec');
    rect(0, 200, 1280, 520, mist);
    g.save();
    g.globalAlpha = .67;
    for (let x = -((w.camera * .57 + drift * 2) % 560); x < 1860; x += 560) {
      line(x, 237, x, 710, '#242138', 9);
      line(x - 39, 258, x + 31, 258, '#242138', 6);
      for (let k = 0; k < 2; k++) {
        g.beginPath();
        g.moveTo(x, 255 + k * 13);
        g.quadraticCurveTo(x + 280, 327 + k * 32, x + 560, 255 + k * 13);
        g.strokeStyle = '#201e30';
        g.lineWidth = 2;
        g.stroke();
      }
    }
    g.restore();
  }

  function wagon(roof, index, t) {
    const { x, y, width } = roof;
    g.save();
    g.translate(x, y);
    if (index % 2) {
      g.translate(width, 0);
      g.scale(-1, 1);
    }
    // Painted end panels meet at a real door frame, with an uninterrupted walkable roof.
    const join = Math.round(width * .49);
    detail(art.level, 686, 300, 393, 311, 0, 0, join + 1, 310);
    detail(art.level, 3, 299, 383, 313, join, 0, width - join, 310);
    rect(join - 7, 13, 14, 300, '#36272b');
    rect(join - 6, 14, 3, 300, '#966249');
    for (let y = 19; y < 315; y += 23) disc(join + 1, y, 2.25, '#bf876a');
    line(0, 0, width, 0, '#ffe1ac', 3);
    detail(art.level, 673, 224, 98, 52, 22, -51, 108, 52);
    if (index === 0 || index === 3) {
      detail(art.level, 35, 167, 60, 129, 98, -103, 49, 103);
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
    detail(art.gameplay, 228, 340, 78, 94, cabinetX, 328, 68, 82);
    glow(cabinetX + 35, 360, 30, w.gap <= 26 ? mint : amber, .45);
    if (w.mode !== 'brake') return;
    const center = w.x + 62;
    const start = center - 205;
    const scale = 410 / track.brakeStart;
    const zone = start + (track.brakeStart - track.brakeMax) * scale;
    const width = (track.brakeMax - track.brakeMin) * scale;
    const pointer = start + (track.brakeStart - w.gap) * scale;
    rect(start - 16, 136, 442, 76, '#0b1524ef');
    rect(start, 178, 410, 13, '#5f5146');
    rect(zone, 176, width, 17, mint);
    for (let i = 0; i < 7; i++) line(zone + 5 + i * 18, 191, zone + 13 + i * 18, 178, '#215653', 3);
    g.fillStyle = mint;
    g.font = 'bold 16px Segoe UI, sans-serif';
    g.textAlign = 'center';
    g.fillText('ОТПУСТИ', zone + width / 2, 165);
    line(pointer, 166, pointer, 201, '#fff1cc', 5);
    disc(pointer, 170, 7, '#fff1cc');
  }

  function ring(w, track, t) {
    const { x, y } = track.pivot;
    const left = 2516, right = 3154;
    for (const px of [left, right]) {
      detail(art.level, 309, 67, 25, 209, px - 14, 57, 28, 373);
      detail(art.level, 300, 268, 46, 25, px - 25, 404, 50, 26);
      const sign = px === left ? 1 : -1;
      line(px, 153, px + 92 * sign, 45, '#251e26', 13);
      line(px, 152, px + 92 * sign, 44, '#a86543', 3);
    }
    detail(art.level, 301, 48, 520, 22, left - 14, 34, right - left + 28, 25);
    detail(art.level, 526, 35, 67, 97, x - 37, 14, 74, 88);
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

  function walkway(roof) {
    const { x, y, width } = roof;
    bridgeSupports(x + 26, y + 10, width - 72, 290, '#161828');
    detail(art.gameplay, 70, 379, 158, 86, x, y - 58, width, 82);
    line(x, y, x + width, y, '#ffe0a3', 4);
    for (let i = 0; i < 4; i++) {
      line(x + width - 84 + 20 * i, y + 15, x + width - 72 + 20 * i, y + 3, '#de7e49', 8);
    }
  }

  function locomotive(x, y, t, size) {
    g.save();
    g.translate(x, y);
    g.scale(size, size);
    // Clip the cab, stack, cowcatcher and wheels, so the engine can cross the hinged span.
    g.save();
    g.clip(new Path2D('M-308 -195 L-259 -195 L-256 -160 L-158 -154 L-145 -129 L-103 -133 L-101 -159 L-73 -158 L-67 -121 L-37 -120 L-30 -133 L-16 -132 L-12 -112 L-20 -105 L-1 -10 L-33 -10 L-51 0 L-127 0 L-171 -7 L-226 0 L-308 -4 Z'));
    detail(art.gameplay, 241, 0, 308, 195, -308, -195, 308, 195);
    g.restore();
    if (t) smoke(-87, -156, t * 1.5, 1.6);
    glow(-24, -118, 45, amber, .53);
    for (let i = 0; i < 4; i++) {
      const carX = -311 - (i + 1) * 281;
      detail(art.gameplay, 0, 46, 234, 147, carX, -157, 280, 156);
      glow(carX + 135, -77, 55, amber, .2);
      if (i === 3) {
        detail(art.level, 81, 408, 127, 124, carX + 76, -139, 110, 109);
        glow(carX + 134, -84, 66, amber, .29);
      }
    }
    g.restore();
  }

  function tower(w, track, t) {
    const pivot = 4355, height = 212;
    // Upper track and moving span are in the same coordinate system as the rope.
    detail(art.gameplay, 20, 191, 675, 53, 3565, height, 802, 57);
    for (const x of [3650, 4035, 4265]) {
      detail(art.gameplay, 338, 234, 18, 347, x, height + 31, 25, 500);
    }
    detail(art.gameplay, 648, 189, 87, 107, pivot - 50, height - 10, 95, 112);
    g.save();
    g.translate(pivot, height);
    g.rotate(-.255 * (1 - w.weight));
    detail(art.gameplay, 723, 191, 302, 61, 0, 0, 451, 72);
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
    detail(art.gameplay, 389, 448, 97, 108, rope - 51, bottom, 102, 115);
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

  function level(w, track, reduced) {
    const t = reduced ? 0 : w.time;
    g.save();
    scenery(w, t, reduced);
    g.translate(-w.camera, 0);
    if (w.camera > 2200) tower(w, track, t);
    for (const [index, roof] of track.roofs.entries()) {
      if (roof.x + roof.width < w.camera - 1 || roof.x > w.camera + 1281) continue;
      if (index < 4) wagon(roof, index, t);
      else walkway(roof);
    }
    if (w.camera < 1710) couplers(w, track);
    if (w.camera > 1210 && w.camera < 3280) ring(w, track, t);
    irma(w, reduced);
    g.restore();
    if (!reduced) flecks(t, 23);
    const gradient = g.createLinearGradient(0, 552, 0, 720);
    gradient.addColorStop(0, '#050c1900');
    gradient.addColorStop(1, '#050c19b3');
    rect(0, 550, 1280, 170, gradient);
    if (w.mode === 'fall') rect(0, 0, 1280, 720, 'rgba(8,13,22,' + (.76 - w.death * .65) + ')');
    if (w.mode === 'crossing') {
      rect(0, 0, 1280, 24, '#050b12');
      rect(0, 696, 1280, 24, '#050b12');
    }
  }

  return { ready, home, film, level };
})();
