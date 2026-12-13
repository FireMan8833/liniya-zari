'use strict';

// Draw the author's original six plates in their original order and framing.
// This compositor only adds optional light, smoke and foreground particles.
window.zariCinema = (() => {
  const canvas = document.querySelector('canvas'), g = canvas.getContext('2d');
  const W = 1280, H = 720, source = window.zariOriginalIntro.shots;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const random = n => { const x = Math.sin(n * 78.233 + 21.764) * 43758.5453; return x - Math.floor(x); };
  const images = source.map(shot => { const img = new Image(); img.src = shot.image; return img; });
  const ready = Promise.all(images.map(img => img.decode()));
  const palettes = [
    {color:'179,205,255', density:15, drift:12, lift:2},
    {color:'245,163,91', density:26, drift:31, lift:29},
    {color:'255,211,149', density:19, drift:19, lift:12},
    {color:'255,193,113', density:25, drift:24, lift:22},
    {color:'177,202,220', density:20, drift:26, lift:16},
    {color:'255,184,110', density:22, drift:22, lift:23}
  ];

  function plate(i, t, alpha, reduced) {
    const s = source[i], img = images[i];
    if (!img?.naturalWidth || alpha <= 0) return;
    const u = reduced ? .4 : clamp(t / (s.voiceSeconds + 3));
    const z = Math.max(W / img.naturalWidth, H / img.naturalHeight) * lerp(s.zoom[0], s.zoom[1], u);
    const w = img.naturalWidth * z, h = img.naturalHeight * z;
    g.globalAlpha = alpha;
    g.drawImage(img, (W - w) * lerp(s.pan[0][0], s.pan[1][0], u),
      (H - h) * lerp(s.pan[0][1], s.pan[1][1], u), w, h);
    g.globalAlpha = 1;
  }

  function softLight(x, y, rx, ry, rgb, a) {
    g.save(); g.translate(x, y); g.scale(rx, ry);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, `rgba(${rgb},${a})`); glow.addColorStop(.55, `rgba(${rgb},${a * .36})`);
    glow.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = glow; g.fillRect(-1, -1, 2, 2); g.restore();
  }

  function atmosphere(i, t, opacity) {
    const env = palettes[i];
    if (!env || opacity <= 0) return;
    g.save(); g.globalAlpha = opacity;
    if (i !== 0) {
      const shift = Math.sin(t * .22 + i) * 90;
      softLight(245 + shift, H - 119, 420, 105, env.color, i === 1 ? .085 : .052);
      softLight(1020 - shift, H - 150, 305, 103, env.color, .037);
    }
    for (let k = 0; k < env.density; k++) {
      const seed = i * 131 + k * 9 + 1, width = W + 100, height = i === 0 ? 310 : 330;
      const x = ((random(seed) * width + t * env.drift * (.45 + random(seed + 1))) % width) - 50;
      const y = (i === 0 ? 55 : H - 480) + ((random(seed + 2) * height - t * env.lift * (.3 + random(seed + 3))) % height + height) % height;
      const fade = Math.pow(Math.sin(Math.PI * clamp((y - (i === 0 ? 55 : H - 480)) / height)), .8);
      const a = fade * (.15 + .07 * Math.cos(t * 3 + seed));
      g.fillStyle = `rgba(${env.color},${a})`; g.beginPath();
      g.ellipse(x, y, .65 + random(seed + 4) * 1.15, .55 + random(seed + 6) * .75, .35, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  function originalTitle(t, reduced) {
    const alpha = clamp(t / 1.5) * clamp((5.5 - t) / 1);
    g.save(); g.globalAlpha = alpha; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!reduced) softLight(W / 2, H / 2, 405, 141, '214,144,82', .15);
    g.fillStyle = '#fff1e0'; g.font = '700 77px Oswald, sans-serif'; g.shadowColor = '#fda55f70'; g.shadowBlur = 20;
    g.fillText('ПОСЛЕДНЕЕ ОКНО', W / 2, H / 2 - 9); g.shadowBlur = 0;
    g.strokeStyle = '#bd926e'; g.lineWidth = 1; g.beginPath();
    g.moveTo(W/2-225,H/2+44);g.lineTo(W/2-14,H/2+44);g.moveTo(W/2+14,H/2+44);g.lineTo(W/2+225,H/2+44);g.stroke();
    g.fillStyle='#ffcb9c';g.font='600 17px Golos Text, sans-serif';g.fillText('Г Л А В А   I',W/2,H/2+69);g.restore();
  }

  function draw(shot, t, reduced) {
    g.save();
    try {
      g.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
      g.globalCompositeOperation = 'source-over';g.globalAlpha = 1;
      g.fillStyle = '#000';g.fillRect(0,0,W,H);
      const i = shot.scene;
      if (i >= 0 && i < source.length) {
        const fade = clamp(t / 1.2);
        if (i > 0 && fade < 1) plate(i-1,source[i-1].voiceSeconds+1.8+t,1,reduced);
        plate(i,t,fade,reduced);
        if (!reduced) atmosphere(i,t,Math.min(fade,.83));
        const shade = g.createLinearGradient(0,H-140,0,H);
        shade.addColorStop(0,'#0000');shade.addColorStop(1,'#0009');g.fillStyle=shade;g.fillRect(0,H-140,W,140);
      } else if (i === source.length) {
        plate(i-1,source[i-1].voiceSeconds+1.8+t,1-clamp(t/1.2),reduced);
        originalTitle(t,reduced);
      }
      g.fillStyle='#000';g.fillRect(0,0,W,29);g.fillRect(0,H-29,W,29);
    } finally { g.restore(); }
  }
  return {ready,draw};
})();
