/* ---------- Een set bilaterale stimulatie afspelen ----------
   Beeld en geluid lopen op dezelfde klok (de audioklok), zodat elke tik precies klinkt
   als het licht een kant raakt. */
const BLS = (() => {
  let el, canvas, renderer, cur = null, altIndex = 0;

  function mount() {
    el = $('#bls');
    canvas = $('#bls-canvas');
    renderer = new BlsRenderer(canvas, { horizon: 0.5 });
    $('#bls-stop').addEventListener('click', () => cur && cur.stop());
    $('#bls-pause').addEventListener('click', () => cur && cur.togglePause());
    window.addEventListener('resize', () => { if (cur) renderer.resize(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && cur && !cur.paused()) cur.togglePause(); });
    document.addEventListener('keydown', (e) => {
      if (!cur) return;
      if (e.code === 'Space' || e.key === 'Escape') { e.preventDefault(); cur.stop(); }
      else if (e.key === 'p' || e.key === 'P') { e.preventDefault(); cur.togglePause(); }
    });
  }

  /* opts: profile, cycles (set) of seconds (tijd) of geen van beide (tot stop),
     instruction, meta, breathing {inhale, exhale}, countdown,
     mood: 'calm' | 'process' (verwerken: rustig decor) | 'install' (versterken: warm en gouden).
     Elke set heeft een klein ritueel: het licht komt op uit zee en gaat aan het eind weer onder,
     terwijl de zee even stil wordt. Het tempo van de set zelf verandert daar niet door. */
  function run(opts) {
    if (cur) cur.stop();
    return new Promise((resolve) => {
      const p = Object.assign({}, opts.profile);
      if (p.mode === 'none' && !p.soundOn && !p.haptic) p.soundOn = true;
      const prevFocus = document.activeElement;
      if (p.path === 'alternate') p.path = ['horizontal', 'diagUp', 'diagDown'][altIndex++ % 3];
      const totalHalves = opts.cycles ? opts.cycles * 2 : null;
      const duration = totalHalves ? hitTime(totalHalves, Object.assign({}, p, { edgePause: 0 })) : (opts.seconds || null);
      const audio = Sound.ensure();
      /* De audioklok is leidend. Loopt die niet door (geblokkeerd geluid), dan valt alles terug op de schermklok. */
      let audioOk = !!audio && Sound.running();
      const useAudio = () => audioOk;
      const clock = () => (audioOk ? Sound.now() : performance.now() / 1000);
      let wdWall = 0, wdAudio = 0, wdDone = !audioOk;

      const instr = $('#bls-instr'), meta = $('#bls-meta'), count = $('#bls-count');
      const breath = $('#bls-breath'), pausedEl = $('#bls-paused'), bar = $('#bls-bar');
      const pauseBtn = $('#bls-pause');
      instr.textContent = opts.instruction || followText(p);
      instr.classList.remove('dim');
      meta.textContent = opts.meta || '';
      breath.hidden = !opts.breathing;
      pausedEl.hidden = true;
      bar.style.transform = 'scaleX(0)';
      bar.parentElement.hidden = duration == null;
      el.classList.toggle('eyes-closed', p.mode === 'none');
      setPauseBtn(false);

      el.hidden = false;
      requestAnimationFrame(() => el.classList.add('on'));
      try { $('#bls-stop').focus({ preventScroll: true }); } catch (e) { /* niets */ }
      const mood = opts.mood || (opts.living ? 'calm' : 'process');
      const sea = livingOn() && p.bg === 'sea';
      /* Verwerken: alleen zee, licht en spiegeling, zodat niets afleidt van het snelle tempo.
         Versterken: de zee leeft, met warm gouden licht en glinstering. */
      const living = sea && (mood === 'install' || (!!opts.living && mood !== 'process'));
      renderer.setScene({ mood, living, birds: false, palette: mood === 'install' && sea ? 'golden' : 'evening', sparkle: sea && mood !== 'process', clouds: !!opts.breathing });
      renderer.configure(p);
      renderer.resize();
      const ritual = livingOn() && duration != null;
      /* Golven op de maat: bij rust en versterken, niet bij verwerken (daar zo min mogelijk afleiding). */
      const waves = !!Settings.g().waves && mood !== 'process' && p.soundOn;
      const INTRO = ritual ? (mood === 'process' ? 0.7 : 1.2) : 0;
      const SINK = ritual ? (mood === 'process' ? 0.9 : 1.4) : 0;
      if (duration != null) renderer.lastHit = duration - 0.05;
      if (INTRO) renderer.emerge = 0;
      renderer.draw(0, INTRO ? 1 : 0);
      WakeLock.on();

      let t0 = null, pausedAt = null, pausedTotal = 0, nextHalf = 0, done = false, nextBreath = 0, sinking = false;
      const voiced = [];
      let raf = 0, timer = 0, startedSweep = false, lastShownSec = -1, dimTimer = 0, startedAmbient = false, lastSwell = -1;

      const elapsed = () => {
        if (t0 == null) return 0;
        const n = pausedAt != null ? pausedAt : clock();
        return Math.max(0, n - t0 - pausedTotal);
      };
      /* Zoals elapsed, maar negatief tijdens het opkomen. */
      const raw = () => {
        if (t0 == null) return -INTRO;
        const n = pausedAt != null ? pausedAt : clock();
        return n - t0 - pausedTotal;
      };

      /* Ademhalingshulp: bij elke wissel een zachte toon, en de eerste drie keer de stem (als voorlezen aan staat). */
      function breathAt(n) { const bi = opts.breathing.inhale, bo = opts.breathing.exhale; return Math.floor(n / 2) * (bi + bo) + (n % 2 ? bi : 0); }
      function scheduleBreath(ahead) {
        if (!opts.breathing) return;
        for (let guard = 0; guard < 4; guard++) {
          const th = breathAt(nextBreath);
          if (th > ahead) break;
          if (duration != null && th >= duration - 0.3) break;
          const kind = nextBreath % 2 === 0 ? 'in' : 'uit';
          const abs = t0 + pausedTotal + th;
          if (useAudio()) Sound.breathCue(abs, kind, p.volume);
          if (nextBreath < 6) {
            const delay = Math.max(0, (abs - clock()) * 1000 - 60);
            voiced.push(setTimeout(() => { if (!done && pausedAt == null) Speech.say([kind === 'in' ? 'Adem in.' : 'Adem uit.']); }, delay));
          }
          nextBreath++;
        }
      }
      function schedule() {
        if (pausedAt != null || done || t0 == null) return;
        const ahead = elapsed() + 0.16;
        scheduleBreath(ahead);
        for (let guard = 0; guard < 16; guard++) {
          if (totalHalves != null && nextHalf >= totalHalves) break;
          const th = hitTime(nextHalf, p);
          if (th > ahead) break;
          if (duration != null && th >= duration - 0.05) break;
          const side = nextHalf % 2 === 0 ? -1 : 1;
          const abs = t0 + pausedTotal + th;
          if (useAudio() && p.soundOn && p.sound !== 'sweep') Sound.hit(abs, side, p, mood);
          if (useAudio() && waves) Sound.swash(abs, side, p, 60 / p.bpm);
          if (p.haptic) {
            const delay = Math.max(0, (abs - clock()) * 1000);
            setTimeout(() => { if (!done && pausedAt == null) Haptics.buzz(p.hapticMs); }, delay);
          }
          nextHalf++;
        }
      }

      function frame() {
        if (done) return;
        if (!wdDone && pausedAt == null && performance.now() - wdWall > 700) {
          wdDone = true;
          if (Sound.now() - wdAudio < 0.15) {
            const e = elapsed();
            audioOk = false;
            Sound.cancelAll(); Sound.stopSweep(0.05); Sound.stopAmbient(0.05); startedSweep = false;
            t0 = performance.now() / 1000 - e - pausedTotal;
          }
        }
        const t = elapsed();
        let a = 1;
        if (INTRO) renderer.emerge = clamp(1 + raw() / INTRO, 0, 1);
        if (sinking) {
          const k = clamp((t - duration) / SINK, 0, 1);
          renderer.emerge = 1 - k;
          renderer.hush = k * k * (3 - 2 * k);
        }
        if (p.fade && !ritual) {
          a = Math.min(1, t / 0.45);
          if (duration != null) a = Math.min(a, Math.max(0, (duration - t) / 0.45));
        }
        let bf = null;
        if (opts.breathing) {
          const bi0 = opts.breathing.inhale, bo0 = opts.breathing.exhale, ph0 = t % (bi0 + bo0);
          const lin = ph0 < bi0 ? ph0 / bi0 : 1 - (ph0 - bi0) / bo0;
          bf = (1 - Math.cos(Math.PI * lin)) / 2;
        }
        renderer.draw(t, a, opts.breathing ? bf : null);
        if (startedAmbient && bf != null && Math.abs(bf - lastSwell) > 0.02) { Sound.setAmbientSwell(bf); lastSwell = bf; }
        if (startedSweep) Sound.setSweepPan(renderer.lastX);
        if (duration != null) {
          bar.style.transform = 'scaleX(' + Math.min(1, t / duration).toFixed(4) + ')';
          if (opts.seconds) {
            const left = Math.max(0, Math.ceil(duration - t));
            if (left !== lastShownSec) { lastShownSec = left; meta.textContent = (opts.meta ? opts.meta + '  ' : '') + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); }
          }
        } else if (!opts.cycles) {
          const s = Math.floor(t);
          if (s !== lastShownSec) { lastShownSec = s; meta.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
        }
        if (opts.breathing) {
          const bi = opts.breathing.inhale, bo = opts.breathing.exhale;
          const ph = t % (bi + bo);
          const inhale = ph < bi;
          const word = inhale ? 'Adem in' : 'Adem uit';
          if (breath.textContent !== word) breath.textContent = word;
          const f = inhale ? ph / bi : 1 - (ph - bi) / bo;
          breath.style.opacity = (0.55 + 0.45 * f).toFixed(3);
          breath.style.transform = 'scale(' + (0.9 + 0.2 * f).toFixed(3) + ')';
        }
        if (duration != null && t >= duration) {
          if (!SINK || t >= duration + SINK) { finish(true); return; }
          if (!sinking) startSink();
        }
        raf = requestAnimationFrame(frame);
      }

      /* Einde van de set: geen tikken meer, het licht gaat onder op de plek waar het is aangekomen. */
      function startSink() {
        sinking = true;
        clearInterval(timer);
        Sound.stopSweep(0.3);
        Sound.stopAmbient(SINK + 0.4);
        renderer.hold = duration;
        renderer.extraRipples = [{ t: duration, x: renderer.lastX }];
        bar.style.transform = 'scaleX(1)';
      }

      function begin() {
        if (done) return;
        t0 = clock() + 0.08 + INTRO;
        wdWall = performance.now(); wdAudio = Sound.now();
        if (useAudio() && p.soundOn && p.sound === 'sweep') { Sound.startSweep(p, t0); startedSweep = true; }
        if (useAudio() && p.ambient && p.ambient !== 'none') { Sound.startAmbient(p.ambient, p.ambientVolume, { breath: !!opts.breathing }); startedAmbient = true; }
        timer = setInterval(schedule, 25);
        schedule();
        raf = requestAnimationFrame(frame);
        dimTimer = setTimeout(() => instr.classList.add('dim'), 4500);
      }

      function setPauseBtn(paused) {
        pauseBtn.innerHTML = (paused ? ICON.play : ICON.pause) + '<span>' + (paused ? 'Verder' : 'Pauze') + '</span>';
        pauseBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      }

      function togglePause() {
        if (done || t0 == null || sinking) return;
        if (pausedAt == null) {
          pausedAt = clock();
          Sound.cancelAll();
          if (startedSweep) Sound.setSweepOn(false);
          Sound.setAmbientLevel(0.35);
          const e = elapsed();
          let k = 0;
          while (hitTime(k, p) < e - 0.001 && k < 100000) k++;
          nextHalf = k;
          pausedEl.hidden = false;
          setPauseBtn(true);
        } else {
          pausedTotal += clock() - pausedAt;
          pausedAt = null;
          if (opts.breathing) { const e2 = elapsed(); let n = 0; while (breathAt(n) < e2 - 0.001 && n < 100000) n++; nextBreath = n; }
          if (startedSweep) Sound.setSweepOn(true);
          Sound.setAmbientLevel(1);
          pausedEl.hidden = true;
          setPauseBtn(false);
        }
      }

      function finish(completed) {
        if (done) return;
        done = true;
        clearInterval(timer);
        clearTimeout(dimTimer);
        voiced.forEach((x) => clearTimeout(x));
        if (opts.breathing) Speech.stop();
        cancelAnimationFrame(raf);
        Sound.cancelAll();
        Sound.stopSweep(0.3);
        Sound.stopAmbient(0.9);
        const t = Math.min(elapsed(), duration ?? Infinity);
        el.classList.toggle('settle', completed && !!SINK);
        el.classList.remove('on');
        setTimeout(() => { if (!cur) { el.hidden = true; el.classList.remove('settle'); } }, completed && SINK ? 900 : 380);
        cur = null;
        if (!Session.isOpen()) WakeLock.off();
        try { if (prevFocus && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true }); } catch (e) { /* niets */ }
        resolve({ completed, elapsed: t, halves: nextHalf });
      }

      /* Stop werkt altijd meteen. Tijdens het ondergaan is de set al af, dus telt hij als afgerond. */
      cur = { stop: () => finish(sinking), togglePause, paused: () => pausedAt != null };

      const cd = opts.countdown ?? p.countdown ?? 0;
      if (cd > 0) {
        (async () => {
          count.hidden = false;
          for (let i = cd; i > 0; i--) {
            if (done) break;
            count.textContent = String(i);
            count.classList.remove('pop'); void count.offsetWidth; count.classList.add('pop');
            await sleep(750);
          }
          count.hidden = true;
          begin();
        })();
      } else {
        count.hidden = true;
        begin();
      }
    });
  }

  return { mount, run, isRunning: () => !!cur };
})();
