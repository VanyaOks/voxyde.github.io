/* Демо-плеер: до трёх отрезков подряд, скраб по волне внутри отрезков.
   Один плеер на страницу: запуск нового останавливает предыдущий. Глушит фоновый звук. */
(function () {
  'use strict';

  var el = new Audio();
  el.preload = 'auto';
  window.VOXYDE_PLAYER = el;
  var current = null;
  var segIndex = 0;
  var ticking = false;
  var pendingSeek = null;

  /* ключ звука: "индексРелиза" для сингла или "индексРелиза:индексТрека" для альбома */
  function partsOf(key) {
    return String(key).split(':');
  }

  function releaseAt(key) {
    return (window.VOXYDE_DATA.releases || [])[Number(partsOf(key)[0])];
  }

  function audioAt(key) {
    var release = releaseAt(key);
    if (!release) return null;
    var parts = partsOf(key);
    var track = (release.tracks || [])[parts.length > 1 ? Number(parts[1]) : 0];
    return track && track.audio && track.audio.file ? track.audio : null;
  }

  function segmentsAt(key) {
    return segmentsOf(audioAt(key));
  }

  function nodes(index) {
    return document.querySelectorAll('[data-demo="' + index + '"]');
  }

  function duck(on) {
    if (window.VOXYDE_AUDIO && window.VOXYDE_AUDIO.duck) window.VOXYDE_AUDIO.duck(on);
  }

  /* текущее время можно ставить только после загрузки данных, иначе оно сбрасывается в 0 */
  function ensureSource(file, onReady) {
    if (el.src.indexOf(file) !== -1 && el.readyState >= 3) {
      onReady();
      return;
    }
    if (el.src.indexOf(file) === -1) {
      el.src = file;
      el.load();
    }
    if (el.readyState >= 3) {
      onReady();
      return;
    }
    el.addEventListener('canplay', function once() {
      el.removeEventListener('canplay', once);
      if (el.readyState >= 1) onReady();
    });
  }

  function paint(index, time) {
    var audio = audioAt(index);
    if (!audio) return;
    var segments = segmentsAt(index);
    var duration = audio.dur || 1;
    var width = 280;
    var seg = segments[segIndex] || segments[0];
    if (!seg) return;

    var x0 = (seg.start / duration) * width;
    var x1 = (seg.end / duration) * width;
    var x = Math.max(x0, Math.min(x1, (time / duration) * width));

    nodes(index).forEach(function (node) {
      var progress = node.querySelector('.demo-progress');
      var head = node.querySelector('.demo-head');
      var timeEl = node.querySelector('.demo-time');
      var count = node.querySelector('.demo-count');
      if (progress) {
        progress.setAttribute('x', x0.toFixed(2));
        progress.setAttribute('width', Math.max(0, x - x0).toFixed(2));
      }
      if (head) {
        head.setAttribute('x1', x.toFixed(2));
        head.setAttribute('x2', x.toFixed(2));
      }
      if (timeEl) {
        timeEl.textContent = fmt(time) + ' / ' + fmt(seg.end) +
          (segments.length > 1 ? ' · ' + (segIndex + 1) + '/' + segments.length : '');
      }
      if (count) count.textContent = segments.length > 1 ? (segIndex + 1) + '/' + segments.length : '';
    });
  }

  function setButton(index, playing) {
    nodes(index).forEach(function (node) {
      var button = node.querySelector('[data-demo-play]');
      if (!button) return;
      button.textContent = playing ? '❚❚' : '▶';
      button.setAttribute('aria-label', window.i18n.t(playing ? 'demo.pause' : 'demo.play'));
    });
  }

  function tick() {
    if (!current || el.paused) { ticking = false; return; }
    var segments = segmentsAt(current);
    var seg = segments[segIndex];
    if (seg && el.currentTime >= seg.end) {
      if (segIndex + 1 < segments.length) {
        segIndex += 1;
        el.currentTime = segments[segIndex].start;
      } else {
        stop();
        return;
      }
    }
    paint(current, el.currentTime);
    requestAnimationFrame(tick);
  }

  function startTicking() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(tick);
  }

  function stop() {
    if (!current) return;
    el.pause();
    var segments = segmentsAt(current);
    segIndex = 0;
    if (segments[0]) paint(current, segments[0].start);
    setButton(current, false);
    duck(false);
  }

  function play(index, fromSegment) {
    var audio = audioAt(index);
    var segments = segmentsAt(index);
    if (!audio || !audio.file || !segments.length) return;

    if (current >= 0 && current !== index) {
      el.pause();
      setButton(current, false);
    }

    current = String(index);
    segIndex = fromSegment || 0;
    duck(true);
    setButton(index, true);

    ensureSource(audio.file, function () {
      var start = pendingSeek != null ? pendingSeek : segments[segIndex].start;
      pendingSeek = null;
      el.currentTime = start;
      var started = el.play();
      if (started && started.catch) started.catch(function () {});
      startTicking();
    });
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-demo-play]');
    if (!button) return;
    var index = String(button.dataset.demoPlay);
    if (current === index && !el.paused) stop();
    else play(index, 0);
  });

  document.addEventListener('pointerdown', function (event) {
    var wave = event.target.closest('.demo-wave');
    if (!wave) return;
    var index = String(wave.dataset.demoWave);
    var audio = audioAt(index);
    var segments = segmentsAt(index);
    if (!audio || !segments.length) return;

    var rect = wave.getBoundingClientRect();
    var ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    var time = ratio * (audio.dur || 1);

    var hit = -1;
    segments.forEach(function (seg, i) {
      if (time >= seg.start && time <= seg.end) hit = i;
    });
    if (hit < 0) return; // вне отрезков перематывать некуда

    if (current === index) {
      segIndex = hit;
      ensureSource(audio.file, function () {
        el.currentTime = time;
        paint(index, time);
      });
    } else {
      pendingSeek = time;
      play(index, hit);
    }
  });

  // файл не найден или формат не читается — говорим об этом вместо мёртвой кнопки
  el.addEventListener('error', function () {
    if (!current) return;
    var index = current;
    nodes(index).forEach(function (node) {
      var button = node.querySelector('[data-demo-play]');
      if (button) {
        button.disabled = true;
        button.textContent = '—';
        button.setAttribute('aria-label', 'Трек недоступен');
      }
      var time = node.querySelector('.demo-time');
      if (time) time.textContent = 'трек недоступен';
    });
    current = null;
    duck(false);
  });

  el.addEventListener('pause', function () {
    if (!current) return;
    setButton(current, false);
    duck(false);
  });
})();
