/* Фоновый звук и звуковые режимы. Демо-плееры живут в player.js и глушат фон через duck(). */
(function () {
  'use strict';

  var site = document.getElementById('site');
  var muteBtn = document.getElementById('mute');

  var audio = null;

  function ambientConfig() {
    var siteData = (window.VOXYDE_DATA && window.VOXYDE_DATA.site) || {};
    return siteData.ambient || { mode: 'drone' };
  }

  // звук выключен, пока не нажали в капсуле: браузер всё равно не даёт играть без действия
  var muted = true;

  /* ---------- ambient ---------- */

  function ambientConfig() {
    var siteData = (window.VOXYDE_DATA && window.VOXYDE_DATA.site) || {};
    return siteData.ambient || { mode: 'drone' };
  }

  function noiseBuffer(ctx, seconds) {
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.4;
    }
    return buf;
  }

  function startDrone() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;

    var ctx = new AC();
    var master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 540;
    lp.Q.value = 6;
    lp.connect(master);

    [[55, 'sawtooth', 0.42], [55.6, 'sawtooth', 0.42], [82.5, 'triangle', 0.3],
     [110, 'sawtooth', 0.22], [164.8, 'triangle', 0.14]].forEach(function (v) {
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = v[1];
      osc.frequency.value = v[0];
      osc.detune.value = Math.random() * 8 - 4;
      g.gain.value = v[2];
      osc.connect(g).connect(lp);
      osc.start();
    });

    var lfo = ctx.createOscillator();
    var lfoGain = ctx.createGain();
    lfo.frequency.value = 0.05;
    lfoGain.gain.value = 240;
    lfo.connect(lfoGain).connect(lp.frequency);
    lfo.start();

    var noise = ctx.createBufferSource();
    var bp = ctx.createBiquadFilter();
    var ng = ctx.createGain();
    noise.buffer = noiseBuffer(ctx, 2);
    noise.loop = true;
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 0.8;
    ng.gain.value = 0.05;
    noise.connect(bp).connect(ng).connect(master);
    noise.start();

    var level = 0.22;
    master.gain.setTargetAtTime(muted ? 0 : level, ctx.currentTime, 0.8);

    return { kind: 'drone', ctx: ctx, master: master, level: level };
  }

  function ambientLevel() {
    var value = Number(ambientConfig().volume);
    if (!isFinite(value) || value <= 0) return 0.55;
    return Math.min(1, Math.max(0.05, value));
  }

  function startAudio() {
    if (audio) return audio;
    var ambient = ambientConfig();
    if (ambient.mode === 'off') return null;

    var level = ambientLevel();

    if (ambient.mode === 'file' && ambient.file) {
      var el = new Audio(ambient.file);
      el.loop = true;
      el.volume = muted ? 0 : level;
      var started = el.play();
      if (started && started.catch) started.catch(function () {});
      audio = { kind: 'file', el: el, level: level };
      return audio;
    }

    audio = startDrone();
    return audio;
  }

  function applyVolume() {
    if (!audio) return;
    var target = muted ? 0 : audio.level;
    if (audio.ducked) target *= 0.12;
    if (audio.kind === 'file') {
      audio.el.volume = target;
    } else {
      audio.master.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.12);
    }
  }

  function duck(on) {
    if (!audio) return;
    audio.ducked = on;
    applyVolume();
  }

  window.VOXYDE_AUDIO = { duck: duck };

  /* ---------- mute ---------- */

  function syncMuteLabel() {
    var i18n = window.i18n;
    if (!i18n || !muteBtn) return;
    muteBtn.textContent = i18n.t(muted ? 'sound.off' : 'sound.on');
    muteBtn.setAttribute('aria-label', i18n.t(muted ? 'sound.unmute' : 'sound.mute'));
    muteBtn.setAttribute('aria-pressed', muted ? 'false' : 'true');
  }

  function toggleMute() {
    if (!audio) audio = startAudio();
    if (!audio) {
      muteBtn.hidden = true;
      return;
    }
    muted = !muted;
    if (!muted && audio.kind === 'drone' && audio.ctx.state === 'suspended') audio.ctx.resume();
    applyVolume();
    syncMuteLabel();
  }

  /* ---------- wiring ---------- */

  muteBtn.addEventListener('click', toggleMute);
  document.addEventListener('langchange', syncMuteLabel);

  // кнопка звука живёт в капсуле и видна только если фон вообще включён
  if (ambientConfig().mode === 'off') {
    muteBtn.hidden = true;
  } else {
    muteBtn.hidden = false;
    syncMuteLabel();
  }

  document.addEventListener('visibilitychange', function () {
    if (!audio) return;
    if (audio.kind === 'file') {
      if (document.hidden) audio.el.pause();
      else if (!muted) {
        var resumed = audio.el.play();
        if (resumed && resumed.catch) resumed.catch(function () {});
      }
      return;
    }
    if (document.hidden) audio.ctx.suspend();
    else if (!muted) audio.ctx.resume();
  });

  document.getElementById('yr').textContent = new Date().getFullYear();

  if (location.hash) {
    var target = document.getElementById(location.hash.slice(1));
    if (target) requestAnimationFrame(function () { target.scrollIntoView({ behavior: 'instant' }); });
  }
})();
