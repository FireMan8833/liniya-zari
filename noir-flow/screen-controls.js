/* Connect the cut without taking over game state, checkpoints or input. */
{
  const cut = window.zariFilmCut;
  if (cut) {
    const baseStart = startFilm, baseFrame = frameFilm, baseEnd = endFilm;
    const baseShow = show, baseResumeScore = resumeScore, baseMix = mix;
    let triedCut = false;
    startFilm = function(shots) {
      triedCut = cut.start(options);
      baseStart(shots);
    };
    frameFilm = function(dt) {
      if (cut.tick(options, subtitle, endFilm)) return;
      if (triedCut) { triedCut = false; resumeScore(); }
      baseFrame(dt);
    };
    endFilm = function() {
      cut.stop();
      triedCut = false;
      baseEnd();
    };
    show = function(name) {
      baseShow(name);
      cut.show(name, options);
    };
    resumeScore = function() {
      if (!cut.active) baseResumeScore();
    };
    mix = function() {
      baseMix();
      if (cut.active) cut.mix(options);
    };
  }
}
{
  const pressed = new Map(), counts = new Map();
  function emit(type, code) {
    window.dispatchEvent(new KeyboardEvent(type, {code, bubbles:true, cancelable:true}));
  }
  function release(id) {
    const code = pressed.get(id);
    if (!code) return;
    pressed.delete(id);
    const remaining = (counts.get(code) || 1) - 1;
    if (remaining === 0) { counts.delete(code); emit('keyup',code); }
    else counts.set(code,remaining);
  }
  for (const button of document.querySelectorAll('[data-touch]')) {
    button.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      const code = button.dataset.touch, n = counts.get(code) || 0;
      pressed.set(e.pointerId,code);
      counts.set(code,n+1);
      if (n === 0) emit('keydown',code);
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) {
      button.addEventListener(type, e => release(e.pointerId));
    }
  }
  window.addEventListener('blur', () => { for (const id of pressed.keys()) release(id); });
}