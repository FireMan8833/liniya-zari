/* Playback for the separately produced cinematic cut.
   Canvas prologue remains the reduced-motion and media-error fallback. */
window.zariFilmCut = (() => {
  const movie = document.querySelector('#film-cut');
  const bed = document.querySelector('#film-bed');
  const cinema = document.querySelector('#cinema');
  const cues = [[.52,10.5],[11.97,6.7],[19.86,10.4],[31.33,9],[41.41,9.2],[51.89,8.3]];
  let running = false, inCinema = false, bufferingSince = 0;
  function mix(options) {
    if (!running) return;
    const playAudio = options.sound && options.volume > 0;
    movie.volume = options.volume / 100;
    bed.volume = options.volume / 100;
    movie.muted = !playAudio || !options.voice;
    bed.muted = !playAudio || options.voice;
    if (!inCinema || movie.paused || bed.muted) bed.pause();
    else {
      if (bed.readyState > 0 && Math.abs(bed.currentTime - movie.currentTime) > .27) bed.currentTime = movie.currentTime;
      if (bed.paused) bed.play().catch(() => {});
    }
  }
  function stop() {
    running = inCinema = false;
    movie.pause();
    bed.pause();
    movie.hidden = true;
    cinema.classList.remove('cut-active', 'cut-buffering');
    if (movie.readyState > 0) movie.currentTime = 0;
    if (bed.readyState > 0) bed.currentTime = 0;
  }
  function show(screen, options) {
    if (!running) return;
    if (screen === 'home' || screen === 'hud' || screen === 'finish') return stop();
    inCinema = screen === 'cinema';
    if (inCinema && options.reduced) return stop();
    bufferingSince = 0;
    if (inCinema) {
      mix(options);
      if (movie.paused && !movie.ended) movie.play().catch(stop);
    } else {
      movie.pause();
      bed.pause();
    }
  }
  function start(options) {
    stop();
    if (options.reduced || movie.error || !movie.canPlayType('video/mp4')) return false;
    running = true;
    movie.hidden = false;
    cinema.classList.add('cut-active','cut-buffering');
    show('cinema',options);
    return true;
  }
  function tick(options, subtitle, finish) {
    if (!running) return false;
    if (movie.ended) { stop(); finish(); return true; }
    const buffering = movie.readyState < 3;
    if (buffering && !bufferingSince) bufferingSince = performance.now();
    if (!buffering) bufferingSince = 0;
    if (bufferingSince && performance.now() - bufferingSince > 10000) { stop(); return false; }
    cinema.classList.toggle('cut-buffering', buffering);
    const i = cues.findIndex(([from,duration]) => movie.currentTime >= from && movie.currentTime < from + duration);
    const shot = window.zariOriginalIntro.shots[i];
    subtitle(shot?.who === 'irma' ? 'Ирма' : '', shot?.line || '');
    mix(options);
    return true;
  }
  movie.addEventListener('error', stop);
  return {start, stop, show, mix, tick, get active() { return running; }};
})();