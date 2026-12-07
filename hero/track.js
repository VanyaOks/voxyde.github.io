/* Слежение за курсором: скраб видео по позиции мыши.
   Клип hero/look.mp4 пересобран так, что каждый поворот начинается ОТ ОДНОГО И ТОГО ЖЕ нейтрального
   кадра: слева → центр (0–1.17 с), центр → справа (1.17–2.21), центр → вверх (2.21–3.25),
   центр → вниз (3.25–4.83). Поэтому переход между направлениями не «проматывает» полфильма. */
(function () {
  'use strict';

  var hero = document.getElementById('hero');
  var video = document.getElementById('hero-frame');
  if (!hero || !video) return;

  var CONFIG = {
    src: 'hero/look.mp4',
    // секунды внутри пересобранного клипа
    center: 1.167,
    leftSpan: 1.167,   // центр → крайний левый взгляд
    rightSpan: 1.0417, // центр → крайний правый
    upBase: 2.208,
    upSpan: 1.0417,
    downBase: 3.25,
    downSpan: 1.583,
    deadMin: 0.38,     // статичная зона по ширине: 38–57%
    deadMax: 0.57,
    upLine: 0.25,      // верхняя полоса: смотрим вверх (в том числе когда курсор на капсуле)
    idleDrift: 0.22,
    idleDelay: 3500,
  };

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // на телефоне курсора нет: голова поворачивается сама, по таймеру
  var mobile = window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(max-width: 820px)').matches;
  var ready = false;
  var target = CONFIG.center;
  var current = CONFIG.center;
  var lastMove = 0;
  var raf = 0;
  var leaving = false;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  /* ветка клипа, в которой находится кадр: горизонталь / вверх / вниз */
  function branchOf(time) {
    if (time > CONFIG.downBase - 0.05) return 'down';
    if (time > CONFIG.upBase - 0.05) return 'up';
    return 'h';
  }

  function neutralOf(branch) {
    return branch === 'up' ? CONFIG.upBase : branch === 'down' ? CONFIG.downBase : CONFIG.center;
  }

  function timeFor(x, y) {
    // верхняя полоса важнее горизонтали: над капсулой персонаж всегда поднимает взгляд
    if (y < CONFIG.upLine) {
      var up = clamp((CONFIG.upLine - y) / CONFIG.upLine, 0, 1);
      return CONFIG.upBase + up * CONFIG.upSpan;
    }

    var nx = 0;
    if (x < CONFIG.deadMin) nx = -(CONFIG.deadMin - x) / CONFIG.deadMin;
    else if (x > CONFIG.deadMax) nx = (x - CONFIG.deadMax) / (1 - CONFIG.deadMax);
    nx = clamp(nx, -1, 1);

    return nx < 0
      ? CONFIG.center + nx * CONFIG.leftSpan
      : CONFIG.center + nx * CONFIG.rightSpan;
  }

  var lastSeek = 0;

  function seekTo(time) {
    // на телефоне seek дорогой: двигаемся целыми кадрами (24 fps) и не чаще ~12 раз в секунду
    if (mobile) {
      var frame = Math.round(time * 24) / 24;
      var stamp = performance.now();
      if (stamp - lastSeek < 70) return;
      if (Math.abs(video.currentTime - frame) < 0.03) return;
      lastSeek = stamp;
      video.currentTime = frame;
      return;
    }
    if (video.seeking || Math.abs(video.currentTime - time) < 0.02) return;
    video.currentTime = time;
  }

  function tick(now) {
    if (!ready) return;

    if (leaving) {
      // курсор ушёл из окна: спокойно возвращаемся в центр и стоим
      target = CONFIG.center;
    } else if (!reduce && !mobile && now - lastMove > CONFIG.idleDelay) {
      target = CONFIG.center + Math.sin(now / 1900) * CONFIG.idleDrift;
    }

    // смена ветки проходим через её нейтральный кадр: иначе клип проматывается через чужие повороты
    var fromBranch = branchOf(current);
    var toBranch = branchOf(target);

    if (fromBranch !== toBranch) {
      var neutral = neutralOf(fromBranch);
      if (Math.abs(current - neutral) > 0.03) {
        current += (neutral - current) * 0.22;
        seekTo(current);
        raf = requestAnimationFrame(tick);
        return;
      }
      // нейтральные кадры всех веток — один и тот же кадр, подмена не видна
      current = neutralOf(toBranch);
    }

    current += (target - current) * (mobile ? 0.12 : 0.16);
    if (Math.abs(target - current) < 0.004) current = target;
    seekTo(current);
    raf = requestAnimationFrame(tick);
  }

  function start() {
    if (ready) return;
    ready = true;
    current = CONFIG.center;
    video.currentTime = CONFIG.center;
    video.hidden = false;
    hero.classList.add('hero--live');
    if (!reduce) {
      raf = requestAnimationFrame(tick);
      if (mobile) startAutoTurns();
    }
  }

  /* на телефоне голова живёт сама: раз в несколько секунд поворот и возврат */
  function startAutoTurns() {
    var poses = [
      CONFIG.center - CONFIG.leftSpan * 0.85,
      CONFIG.center + CONFIG.rightSpan * 0.85,
      CONFIG.upBase + CONFIG.upSpan * 0.8,
    ];

    function step() {
      target = poses[Math.floor(Math.random() * poses.length)];
      setTimeout(function () { target = CONFIG.center; }, 900 + Math.random() * 900);
      setTimeout(step, 2900 + Math.random() * 2400);
    }

    setTimeout(step, 1600);
  }

  video.addEventListener('loadeddata', start, { once: true });
  video.addEventListener('error', function () { video.hidden = true; }, { once: true });

  // blob: seek мгновенный, без ожидания сети
  fetch(CONFIG.src)
    .then(function (response) {
      if (!response.ok) throw new Error('no video');
      return response.blob();
    })
    .then(function (blob) { video.src = URL.createObjectURL(blob); video.load(); })
    .catch(function () { video.src = CONFIG.src; video.load(); });

  /* слушаем весь документ: курсор над капсулой тоже должен поднимать взгляд */
  document.addEventListener('pointermove', function (event) {
    if (!ready || reduce || mobile) return;

    var rect = hero.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;
    if (event.clientY < rect.top - 4 || event.clientY > rect.bottom) return;

    var x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    var y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    leaving = false;
    target = timeFor(x, y);
    lastMove = performance.now();
  });

  // курсор ушёл из окна (в браузер, в панель задач) — плавно опускаем взгляд
  document.addEventListener('pointerleave', function () { leaving = true; });
  document.addEventListener('mouseleave', function () { leaving = true; });
  window.addEventListener('blur', function () { leaving = true; });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (ready && !reduce && !raf) {
      raf = requestAnimationFrame(tick);
    }
  });
})();
