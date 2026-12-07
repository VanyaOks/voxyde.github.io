/* Рисует страницы из content.js с учётом языка: три свежих релиза, полка со всеми, игры. */
(function () {
  'use strict';

  var i18n = window.i18n;
  var data = window.VOXYDE_DATA || {};
  var RECENT = 3;
  var openIndex = null;

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function gameFor(release) {
    var games = data.games || [];
    for (var i = 0; i < games.length; i++) {
      if (games[i].release === release.slug) return games[i];
    }
    return null;
  }

  function yearLabel(release) {
    var match = /(\d{4})/.exec(String(release.date || release.year || ''));
    return match ? match[1] : (release.year || '');
  }

  /* для карточки показываем полную дату: 24.07.2026 */
  function dateLabel(release) {
    var match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(release.date || ''));
    if (match) return match[3].padStart(2, '0') + '.' + match[2].padStart(2, '0') + '.' + match[1];
    return release.date || yearLabel(release);
  }

  /* закреплённые (1..3) сверху, дальше по дате: свежие первыми */
  function orderedReleases() {
    var items = (data.releases || []).map(function (release, index) {
      return { release: release, index: index };
    });
    items.sort(function (a, b) {
      var pinA = Number(a.release.pin) || 0;
      var pinB = Number(b.release.pin) || 0;
      if (pinA && pinB) return pinA - pinB;
      if (pinA) return -1;
      if (pinB) return 1;
      var diff = releaseTime(b.release) - releaseTime(a.release);
      return diff || a.index - b.index;
    });
    return items;
  }

  function statusLabel(status) {
    var keys = { 'play': 'status.play', 'in development': 'status.dev', 'soon': 'status.soon', 'slot open': 'status.open' };
    var key = keys[String(status || '').toLowerCase()];
    return key ? i18n.t(key) : status;
  }

  function kindLabel(kind) {
    var keys = { game: 'kind.game', toy: 'kind.toy', cover: 'kind.cover' };
    return keys[kind] ? i18n.t(keys[kind]) : kind;
  }

  /* ---------- обложка ---------- */

  var coverVariants = ['', ' release-cover--2', ' release-cover--3'];

  function coverMarkup(release, index) {
    var fx = '<span class="cover-fx" aria-hidden="true"></span>';
    if (release.cover) {
      return '<div class="release-cover has-cover" style="background-image:url(' + esc(release.cover) +
        ')" aria-hidden="true">' + fx + '</div>';
    }
    return '<div class="release-cover' + coverVariants[index % 3] + '" data-num="' + pad(index + 1) +
      '" aria-hidden="true">' + fx + '</div>';
  }

  /* ---------- демо-трек ---------- */

  function demoMarkup(audio, key, stream) {
    var segments = segmentsOf(audio);
    if (!audio || !audio.file || !audio.peaks || !audio.peaks.length || !audio.dur || !segments.length) return '';

    var safeKey = String(key).replace(':', '-');
    var W = 280;
    var H = 56;
    var mid = H / 2;
    var step = W / audio.peaks.length;

    var bars = audio.peaks.map(function (peak, i) {
      var height = Math.max(1.2, peak * (H - 8));
      return '<rect x="' + (i * step).toFixed(2) + '" y="' + (mid - height / 2).toFixed(2) +
        '" width="' + (step * 0.62).toFixed(2) + '" height="' + height.toFixed(2) + '" rx="0.7"/>';
    }).join('');

    var ranges = segments.map(function (seg) {
      return [seg.start / audio.dur * W, seg.end / audio.dur * W];
    });

    var veils = '';
    var cursor = 0;
    ranges.forEach(function (range) {
      if (range[0] > cursor + 0.2) {
        veils += '<rect class="demo-veil" x="' + cursor.toFixed(2) + '" y="0" width="' + (range[0] - cursor).toFixed(2) + '" height="' + H + '"/>';
      }
      cursor = Math.max(cursor, range[1]);
    });
    if (cursor < W - 0.2) {
      veils += '<rect class="demo-veil" x="' + cursor.toFixed(2) + '" y="0" width="' + (W - cursor).toFixed(2) + '" height="' + H + '"/>';
    }

    var cuts = ranges.slice(1).map(function (range) {
      return '<line class="demo-cut" x1="' + range[0].toFixed(2) + '" y1="0" x2="' + range[0].toFixed(2) + '" y2="' + H + '"/>';
    }).join('');

    var badge = segments.length > 1 ? ' <span class="demo-count">1/' + segments.length + '</span>' : '';

    return '<div class="demo" data-demo="' + key + '">' +
      '<button class="demo-btn" type="button" data-demo-play="' + key + '" aria-label="' + esc(i18n.t('demo.play')) + '">▶</button>' +
      '<div class="demo-wave" data-demo-wave="' + key + '">' +
        '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
          '<defs><linearGradient id="demo-grad-' + safeKey + '" x1="0" y1="0" x2="0" y2="1">' +
            '<stop offset="0" stop-color="#f4f1ea"/><stop offset="1" stop-color="#8b887f"/>' +
          '</linearGradient></defs>' +
          '<g class="demo-bars" fill="url(#demo-grad-' + safeKey + ')">' + bars + '</g>' +
          veils + cuts +
          '<rect class="demo-progress" x="' + ranges[0][0].toFixed(2) + '" y="0" width="0" height="' + H + '"/>' +
          '<line class="demo-head" x1="' + ranges[0][0].toFixed(2) + '" y1="0" x2="' + ranges[0][0].toFixed(2) + '" y2="' + H + '"/>' +
        '</svg>' +
      '</div>' +
      '<span class="demo-time mono">' + fmt(segments[0].start) + ' / ' + fmt(segments[0].end) + badge + '</span>' +
      '<a class="demo-stream mono" href="' + esc(stream || '#') + '">' + esc(i18n.t('demo.stream')) + ' →</a>' +
    '</div>';
  }

  /* у релиза может быть несколько треков: у каждого своя волна, открывается по клику */
  function trackAudio(release, ti) {
    var track = (release.tracks || [])[ti];
    return track && track.audio && track.audio.file ? track.audio : null;
  }

  function trackListMarkup(release, index) {
    var tracks = release.tracks || [];
    var album = tracks.length > 1;

    return tracks.map(function (track, ti) {
      var key = index + ':' + ti;
      var audio = trackAudio(release, ti);
      var rawDur = track.dur;
      var dur = typeof rawDur === 'number' ? fmt(rawDur) : (rawDur || (audio && audio.dur ? fmt(audio.dur) : ''));

      if (!album || !audio) {
        return '<li class="track-row track-row--plain">' +
          '<span class="track-num">' + pad(ti + 1) + '</span>' +
          '<span class="track-name">' + esc(track.title) + '</span>' +
          '<span class="track-dur">' + esc(dur) + '</span>' +
        '</li>';
      }

      return '<li class="track-row">' +
        '<button class="track-btn" type="button" data-track-open="' + key + '" aria-expanded="false">' +
          '<span class="track-num">' + pad(ti + 1) + '</span>' +
          '<span class="track-name">' + esc(track.title) + '</span>' +
          '<span class="track-dur">' + esc(dur) + '</span>' +
          '<span class="track-caret" aria-hidden="true">▸</span>' +
        '</button>' +
        '<div class="track-panel" data-track-panel="' + key + '" hidden>' + demoMarkup(audio, key, streamLink(release)) + '</div>' +
      '</li>';
    }).join('');
  }

  /* ---------- релиз ---------- */

  /* акцентная рамка: у самого свежего релиза по умолчанию, любому другому — вручную из кабинета */
  function isFeatured(release, isNewest) {
    var mark = release.highlight || {};
    if (mark.on === false) return false;
    if (mark.on === true) {
      if (!mark.until) return true;
      var until = parseDate(mark.until);
      return until ? until >= Date.now() - 86400000 : true;
    }
    return !!isNewest;
  }

  /* ссылки релиза: основные, второстепенные и иконки стримингов (их можно выключить в кабинете) */
  function linkButtonsMarkup(release) {
    var iconsAllowed = !(data.site && data.site.icons === false);
    var links = (release.links || []).filter(function (link) {
      return link && link.target !== undefined && (link.style !== 'icon' || iconsAllowed) && !gamesLink(link);
    });

    return links.map(function (link) {
      var label = i18n.text(link.label) || link.target;
      if (link.style === 'icon') {
        return '<a class="link-pill" href="' + esc(link.target || '#') + '" title="' + esc(label) +
          '" aria-label="' + esc(label) + '">' + iconFor(label) + '</a>';
      }
      var cls = link.style === 'solid' ? 'btn btn--solid btn--sm' : 'btn btn--ghost btn--sm';
      return '<a class="' + cls + '" href="' + esc(link.target || '#') + '">' + esc(label) + '</a>';
    }).join('');
  }

  function releaseHTML(release, index, featured) {
    var tracks = release.tracks || [];
    var meta = [release.type, tracks.length ? i18n.trackCount(tracks.length) : '', dateLabel(release), release.feat ? 'feat. ' + release.feat : '']
      .filter(Boolean).join(' · ');
    var description = i18n.text(release.description);

    var trackRows = trackListMarkup(release, index);
    var single = (release.tracks || []).length <= 1;
    var actions = linkButtonsMarkup(release);

    return '<article class="card release' + (featured ? ' is-featured' : '') + '" data-release="' + index + '">' +
      coverMarkup(release, index) +
      '<div class="release-body">' +
        '<p class="eyebrow">' + esc(meta) + '</p>' +
        '<h3 class="release-title">' + esc(release.title) + '</h3>' +
        (description ? '<p class="release-desc">' + esc(description) + '</p>' : '') +
        (single ? demoMarkup(trackAudio(release, 0), String(index), streamLink(release)) : '') +
        '<ol class="tracks' + (single ? ' tracks--single' : ' tracks--list') + '">' + trackRows + '</ol>' +
        (actions ? '<div class="actions">' + actions + '</div>' : '') +
      '</div>' +
    '</article>';
  }

  /* ---------- полка ---------- */

  function shelfTile(release, index) {
    var cover = release.cover
      ? '<span class="tile-cover" style="background-image:url(' + esc(release.cover) + ')" aria-hidden="true"></span>'
      : '<span class="tile-cover tile-cover--empty" data-num="' + pad(index + 1) + '" aria-hidden="true"></span>';
    var meta = [release.type, yearLabel(release)].filter(Boolean).join(' · ');
    return '<button class="shelf-tile" type="button" data-shelf="' + index + '" aria-expanded="false">' +
      cover +
      '<span class="tile-title">' + esc(release.title) + '</span>' +
      '<span class="tile-meta mono">' + esc(meta) + '</span>' +
    '</button>';
  }

  function renderShelfDetail() {
    var box = document.getElementById('shelf-detail');
    if (!box) return;
    var release = (data.releases || [])[openIndex];
    if (!release) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.innerHTML = '<div class="release-list">' + releaseHTML(release, openIndex) + '</div>';
    box.hidden = false;
    document.querySelectorAll('[data-shelf]').forEach(function (tile) {
      tile.setAttribute('aria-expanded', String(Number(tile.dataset.shelf) === openIndex));
    });
  }

  function toggleShelf(index) {
    var wasOpen = openIndex === index;
    openIndex = wasOpen ? null : index;
    var box = document.getElementById('shelf-detail');
    if (wasOpen) {
      box.hidden = true;
      box.innerHTML = '';
      document.querySelectorAll('[data-shelf]').forEach(function (tile) {
        tile.setAttribute('aria-expanded', 'false');
      });
      return;
    }
    renderShelfDetail();
    if (box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ---------- игры ---------- */

  function gameHTML(game) {
    var tag = game.url ? 'a' : 'article';
    var href = game.url ? ' href="' + esc(game.url) + '"' : '';
    // game.url задаётся относительно /games/
    return '<' + tag + ' class="game card"' + href + '>' +
      '<div class="game-tile">' +
        '<span class="badge">' + esc(statusLabel(game.status)) + '</span>' +
        '<span class="game-word">' + esc(game.title) + '</span>' +
      '</div>' +
      '<div class="game-body">' +
        '<h2 class="game-title">' + esc(game.title) + '</h2>' +
        '<p class="game-meta mono">' + esc(game.year) + ' <span>·</span> ' + esc(kindLabel(game.kind)) + '</p>' +
      '</div>' +
    '</' + tag + '>';
  }

  /* ---------- герой ---------- */

  function safeUrl(value) {
    return String(value || '').replace(/["'()\\]/g, '');
  }

  function renderHero() {
    var hero = data.hero || {};
    var eyebrow = document.getElementById('hero-eyebrow');
    var title = document.getElementById('hero-title');
    var text = document.getElementById('hero-text');
    var art = document.getElementById('hero-art');
    var section = document.getElementById('hero');

    if (eyebrow) eyebrow.textContent = i18n.text(hero.eyebrow);

    if (title) {
      var lines = i18n.text(hero.title).split('\n');
      title.innerHTML = lines.map(esc).join('<br>');
    }

    if (text) text.textContent = i18n.text(hero.text);

    if (section && art) {
      if (hero.image) {
        section.classList.add('hero--art');
        art.style.setProperty('--hero-image', 'url("' + safeUrl(hero.image) + '")');
      } else {
        section.classList.remove('hero--art');
        art.style.removeProperty('--hero-image');
      }

      // мобильная версия: какие блоки героя показывать под картинкой
      var mobileBlocks = hero.mobile || {};
      section.classList.toggle('hero--m-hide-left', mobileBlocks.left === false);
      section.classList.toggle('hero--m-hide-right', mobileBlocks.right === false);
      section.classList.toggle('hero--m-hide-actions', mobileBlocks.actions === false);
    }
  }

  /* ---------- ссылки в футере ---------- */

  var ICON_PATHS = {
    yandex: '<path d="M10 17V6.5l5-1V16"/><circle cx="8" cy="17.5" r="2.2"/><circle cx="13.2" cy="16.3" r="2.2"/>',
    spotify: '<circle cx="12" cy="12" r="9"/><path d="M7 9.5c3.3-1 6.7-.7 9.5.8"/><path d="M7.6 12.4c2.7-.8 5.4-.5 7.8.7"/><path d="M8.3 15c2-.6 4-.4 5.9.5"/>',
    apple: '<path d="M9 17V6l7-1.5v9"/><circle cx="7" cy="17.5" r="2.2"/><circle cx="14" cy="16" r="2.2"/>',
    bandcamp: '<path d="M3 16L9 8h12l-6 8z"/>',
    vk: '<path d="M4 7l4 10 4-10"/><path d="M15 7v10"/><path d="M15 12l5-5"/><path d="M15 12l5 5"/>',
    telegram: '<path d="M21 4L3 11l6 2 2 6 3-4 4 3z"/>',
    instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r="1"/>',
    youtube: '<rect x="2.5" y="6" width="19" height="12" rx="3.5"/><path d="M10.5 9.5l4.5 2.5-4.5 2.5z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l2.5-2.5a4 4 0 0 0-5.7-5.7L11 7.3"/><path d="M14 10a4 4 0 0 0-5.7 0L5.8 12.5a4 4 0 0 0 5.7 5.7L13 16.7"/>',
  };

  /* брендовые иконки из набора: тёмная маска, красится currentColor */
  var MASK_ICONS = { yandex: 1, vk: 1, apple: 1, deezer: 1, bandcamp: 1 };

  function iconFor(label) {
    var text = String(label || '').toLowerCase();
    var key = 'link';
    if (/яндекс|yandex/.test(text)) key = 'yandex';
    else if (/spotify/.test(text)) key = 'spotify';
    else if (/apple/.test(text)) key = 'apple';
    else if (/bandcamp/.test(text)) key = 'bandcamp';
    else if (/deezer/.test(text)) key = 'deezer';
    else if (/вк|vk/.test(text)) key = 'vk';
    else if (/telegram|телеграм/.test(text)) key = 'telegram';
    else if (/instagram|инста/.test(text)) key = 'instagram';
    else if (/youtube|ютуб/.test(text)) key = 'youtube';

    if (MASK_ICONS[key]) {
      var base = document.documentElement.dataset.base || '';
      return '<img class="icon-img" src="' + base + 'icons/' + key + '.png" alt="" aria-hidden="true">';
    }

    return '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON_PATHS[key] + '</svg>';
  }

  function renderLinks(containerId, links) {
    var box = document.getElementById(containerId);
    if (!box) return;
    box.innerHTML = (links || []).map(function (link) {
      return '<a class="link-pill" href="' + esc(link.url || '#') + '" aria-label="' + esc(link.label) +
        '" title="' + esc(link.label) + '">' + iconFor(link.label) + '</a>';
    }).join('');
  }

  /* кнопки героя: слева 2 в ряд под текстом, справа такой же блок по правому краю */
  function actionHref(action, prefix) {
    if (action.kind === 'url') return action.target || '#';
    if (action.kind === 'page') return (prefix || '') + (action.target || '');
    // якорь: со внутренних страниц сначала возвращаемся на главную
    return (prefix ? prefix + 'index.html' : '') + (action.target || '#');
  }

  /* игры можно выключить целиком: тогда ни ссылки, ни страница не открываются */
  function gamesHidden() {
    return !!(data.site && data.site.games && data.site.games.enabled === false);
  }

  function gamesLink(link) {
    if (!gamesHidden()) return false;
    var target = String((link && link.target) || '');
    return target.indexOf('games/') !== -1;
  }

  function buttonsHTML(items, prefix) {
    return (items || []).slice(0, 4).filter(function (action) {
      return !gamesLink(action);
    }).map(function (action) {
      var style = action.style === 'ghost' ? 'btn--ghost' : 'btn--solid';
      return '<a class="btn ' + style + '" href="' + esc(actionHref(action, prefix)) + '">' + esc(i18n.text(action.label)) + '</a>';
    }).join('');
  }

  function renderHeroButtons(buttons) {
    var left = document.getElementById('hero-actions-left');
    if (left) left.innerHTML = buttonsHTML(buttons && buttons.left, '');
    var right = document.getElementById('hero-actions-right');
    if (right) right.innerHTML = buttonsHTML(buttons && buttons.right, '');
  }

  function renderHeroAside(right) {
    if (!right) return;
    var eyebrow = document.getElementById('hero-right-eyebrow');
    if (eyebrow) eyebrow.textContent = i18n.text(right.eyebrow);
    var title = document.getElementById('hero-right-title');
    if (title) title.textContent = i18n.text(right.title);
    var text = document.getElementById('hero-right-text');
    if (text) text.textContent = i18n.text(right.text);
  }

  function renderNav(items) {
    var box = document.getElementById('nav-links');
    if (!box) return;
    var prefix = box.dataset.navPrefix || '';
    box.innerHTML = (items || []).filter(function (item) {
      return !gamesLink(item);
    }).map(function (item) {
      return '<a href="' + esc(actionHref(item, prefix)) + '">' + esc(i18n.text(item.label)) + '</a>';
    }).join('');
  }

  /* подсветка пункта капсулы: текущая страница или блок, который сейчас на экране */
  function markNavCurrent() {
    var links = document.querySelectorAll('#nav-links a');
    if (!links.length) return;

    var prefix = (document.getElementById('nav-links') || {}).dataset;
    var isInnerPage = !!(prefix && prefix.navPrefix);
    var active = null;

    if (isInnerPage) {
      links.forEach(function (link) {
        if ((link.getAttribute('href') || '').indexOf('games/index.html') !== -1) active = link;
      });
    } else {
      var middle = window.innerHeight * 0.4;
      var sections = ['releases', 'about', 'donate', 'contact'];
      var currentId = '';
      sections.forEach(function (id) {
        var node = document.getElementById(id);
        if (node && node.getBoundingClientRect().top <= middle) currentId = id;
      });
      if (currentId) {
        links.forEach(function (link) {
          if ((link.getAttribute('href') || '').indexOf('#' + currentId) !== -1) active = link;
        });
      }
    }

    links.forEach(function (link) {
      if (link === active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  }

  var navTick = false;
  window.addEventListener('scroll', function () {
    if (navTick) return;
    navTick = true;
    requestAnimationFrame(function () { navTick = false; markNavCurrent(); });
  }, { passive: true });

  /* основная ссылка для «дальше на стриминге»: первый внешний адрес релиза */
  function streamLink(release) {
    var links = (release.links || []).filter(function (link) {
      return link && link.kind === 'url' && link.target && link.style !== 'icon';
    });
    if (links.length) return links[0].target;
    var icons = (release.links || []).filter(function (link) {
      return link && link.style === 'icon' && link.target;
    });
    return icons.length ? icons[0].target : '#';
  }

  function renderDonate(links) {
    var box = document.getElementById('donate-list');
    if (!box) return;
    box.innerHTML = (links || []).map(function (link) {
      return '<a class="card donate-card" href="' + esc(link.url || '#') + '" rel="noopener">' +
        '<span class="donate-icon">' + iconFor(link.label) + '</span>' +
        '<span class="donate-label">' + esc(link.label) + '</span>' +
        '<span class="donate-go mono">' + esc(i18n.t('donate.go')) + ' →</span>' +
      '</a>';
    }).join('');
  }

  /* ---------- сборка ---------- */

  function renderAll() {
    var order = orderedReleases();

    renderHero();

    var list = document.getElementById('release-list');
    if (list) {
      var newestIndex = -1;
      var newestTime = -1;
      order.forEach(function (item) {
        var time = releaseTime(item.release);
        if (time > newestTime) { newestTime = time; newestIndex = item.index; }
      });

      list.innerHTML = order.slice(0, RECENT).map(function (item) {
        return releaseHTML(item.release, item.index, isFeatured(item.release, item.index === newestIndex));
      }).join('');
    }

    var shelf = document.getElementById('shelf');
    if (shelf) {
      shelf.innerHTML = order.map(function (item) {
        return shelfTile(item.release, item.index);
      }).join('');

      // полка начинается с четвёртого релиза: верхние три выглядывают слева
      var firstTile = shelf.firstElementChild;
      var fourthTile = shelf.children[RECENT];
      var peek = 56;
      shelf.scrollLeft = (firstTile && fourthTile)
        ? Math.max(0, fourthTile.offsetLeft - firstTile.offsetLeft - peek)
        : 0;
    }

    if (openIndex !== null) renderShelfDetail();

    var gamesGrid = document.getElementById('games-grid');
    if (gamesGrid) {
      // страница игр выключена — уводим на главную, чтобы ссылки никуда не вели
      if (gamesHidden()) {
        location.replace('../index.html');
        return;
      }
      gamesGrid.innerHTML = (data.games || []).map(gameHTML).join('');
    }

    var site = data.site || {};
    var aboutBio = document.getElementById('about-bio');
    if (aboutBio) aboutBio.textContent = i18n.text(site.bio);

    var aboutFacts = document.getElementById('about-facts');
    if (aboutFacts) {
      var releases = data.releases || [];
      var years = releases.map(function (release) { return yearLabel(release); }).filter(Boolean);
      var firstYear = years.length ? Math.min.apply(null, years.map(Number)) : '';
      var trackTotal = releases.reduce(function (sum, release) { return sum + (release.tracks || []).length; }, 0);
      aboutFacts.textContent = i18n.t('about.facts', {
        n: trackTotal,
        year: firstYear || '—',
      });
    }

    var frames = document.getElementById('frames-section');
    if (frames) frames.hidden = !(site.frames && site.frames.enabled);

    var mail = document.getElementById('contact-mail');
    if (mail && site.email) {
      mail.href = 'mailto:' + site.email;
      mail.textContent = site.email;
    }

    renderLinks('listen-links', site.listen);
    renderLinks('social-links', site.socials);
    renderHeroButtons(data.hero && data.hero.buttons);
    renderHeroAside(data.hero && data.hero.right);
    renderNav(site.nav);
    markNavCurrent();
    renderDonate(site.donate);
  }

  /* аккордеон треков: открыт всегда только один */
  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-track-open]');
    if (!button) return;
    var key = button.dataset.trackOpen;
    var panel = document.querySelector('[data-track-panel="' + key + '"]');
    if (!panel) return;

    var wasOpen = !panel.hidden;

    document.querySelectorAll('[data-track-panel]').forEach(function (node) { node.hidden = true; });
    document.querySelectorAll('[data-track-open]').forEach(function (node) {
      node.classList.remove('is-open');
      node.setAttribute('aria-expanded', 'false');
    });

    if (!wasOpen) {
      panel.hidden = false;
      button.classList.add('is-open');
      button.setAttribute('aria-expanded', 'true');
    }
  });

  renderAll();
  document.addEventListener('langchange', renderAll);

  /* полка: клик раскрывает карточку, мышью можно тянуть */
  var shelfEl = document.getElementById('shelf');
  if (shelfEl) {
    var dragging = false;
    var moved = false;
    var startX = 0;
    var startLeft = 0;

    shelfEl.addEventListener('pointerdown', function (event) {
      if (event.pointerType !== 'mouse') return;
      dragging = true;
      moved = false;
      startX = event.clientX;
      startLeft = shelfEl.scrollLeft;
      shelfEl.classList.add('is-dragging');
    });

    window.addEventListener('pointermove', function (event) {
      if (!dragging) return;
      var dx = event.clientX - startX;
      if (Math.abs(dx) > 6) moved = true;
      shelfEl.scrollLeft = startLeft - dx;
    });

    window.addEventListener('pointerup', function () {
      dragging = false;
      shelfEl.classList.remove('is-dragging');
    });

    shelfEl.addEventListener('click', function (event) {
      if (moved) {
        moved = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      var tile = event.target.closest('[data-shelf]');
      if (tile) toggleShelf(Number(tile.dataset.shelf));
    }, true);
  }
})();
