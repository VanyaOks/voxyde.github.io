/* Двуязычный словарь и переключатель RU | EN. Тексты контента — в content.js как { ru, en }. */
(function () {
  'use strict';

  var DICT = {
    ru: {
      'nav.releases': 'Релизы',
      'nav.games': 'Игры',
      'nav.contact': 'Контакты',
      'sec.releases': 'Релизы',
      'sec.releases.title': 'Всё, что можно послушать.',
      'sec.frames': 'Кадры',
      'sec.frames.title': 'То, что можно увидеть.',
      'sec.contact': 'Контакты',
      'sec.contact.title': 'Связаться.',
      'sec.about': 'Об артисте',
      'sec.about.title': 'О проекте.',
      'sec.donate': 'Поддержать',
      'sec.donate.title': 'Поддержать проект.',
      'donate.go': 'Поддержать',
      'contact.lede': 'Для вопросов по букингу, коллаборациям, лицензированию и прессе.',
      'about.facts': '{n} треков · с {year} · без вокала',
      'frame.clip': 'кадр',
      'frame.soon': 'скоро',
      'action.stream': 'Слушать',
      'shelf.title': 'Все релизы',
      'shelf.hint': 'тяни или листай',
      'demo.play': 'Слушать демо',
      'demo.pause': 'Пауза',
      'demo.stream': 'дальше на стриминге',
      'tracks.one': '{n} трек',
      'tracks.few': '{n} трека',
      'tracks.many': '{n} треков',
      'status.play': 'играть',
      'status.dev': 'в разработке',
      'status.soon': 'скоро',
      'status.open': 'слот свободен',
      'kind.game': 'игра',
      'kind.toy': 'игрушка',
      'kind.cover': 'обложка',
      'games.eyebrow': 'Один трек — одна игра',
      'games.title': 'Игры по релизам.',
      'games.lede': 'Каждый релиз приходит с чем-то играбельным: полноценная игра, минутная игрушка или интерактивная обложка. Тот же трек, другое тело.',
      'games.note': 'Эта страница заполняется по мере выхода релизов. Не каждому релизу нужна игра одного размера — слоту достаточно чего-то честного.',
      'games.kinds': 'игры · игрушки · интерактивные обложки',
      'games.contact.title': 'Соберём игру вместе.',
      'games.contact.bio': 'Каждая игра начинается с трека. Хочешь собрать одну вместе или лицензировать звук — напиши.',
      'footer.listen': 'Слушать',
      'footer.social': 'Соцсети',
      'sound.on': 'звук: вкл',
      'sound.off': 'звук: выкл',
      'sound.mute': 'Выключить звук',
      'sound.unmute': 'Включить звук',
      'lang.label': 'Язык',
    },
    en: {
      'nav.releases': 'Releases',
      'nav.games': 'Games',
      'nav.contact': 'Contact',
      'sec.releases': 'Releases',
      'sec.releases.title': 'Everything you can listen to.',
      'sec.frames': 'Frames',
      'sec.frames.title': 'The parts you can see.',
      'sec.contact': 'Contact',
      'sec.contact.title': 'Get in touch.',
      'sec.about': 'About',
      'sec.about.title': 'About the project.',
      'sec.donate': 'Support',
      'sec.donate.title': 'Support the project.',
      'donate.go': 'Support',
      'contact.lede': 'For booking, collaborations, licensing and press.',
      'about.facts': '{n} tracks · since {year} · instrumental',
      'frame.clip': 'clip',
      'frame.soon': 'soon',
      'action.stream': 'Stream',
      'shelf.title': 'All releases',
      'shelf.hint': 'drag or scroll',
      'demo.play': 'Play demo',
      'demo.pause': 'Pause',
      'demo.stream': 'the rest on streaming',
      'tracks.one': '{n} track',
      'tracks.few': '{n} tracks',
      'tracks.many': '{n} tracks',
      'status.play': 'play',
      'status.dev': 'in development',
      'status.soon': 'soon',
      'status.open': 'slot open',
      'kind.game': 'game',
      'kind.toy': 'toy',
      'kind.cover': 'cover',
      'games.eyebrow': 'One track — one game',
      'games.title': 'Games for the releases.',
      'games.lede': 'Every release ships with something playable: a full game, a one-minute toy or an interactive cover. Same track, another body.',
      'games.note': 'This page fills up as releases drop. Not every release needs the same size of game — the slot only needs something honest.',
      'games.kinds': 'games · toys · interactive covers',
      'games.contact.title': 'Build one with us.',
      'games.contact.bio': 'Every game starts with a track. If you want to build one together, or license the sound — write.',
      'footer.listen': 'Listen',
      'footer.social': 'Socials',
      'sound.on': 'sound: on',
      'sound.off': 'sound: off',
      'sound.mute': 'Mute sound',
      'sound.unmute': 'Unmute sound',
      'lang.label': 'Language',
    },
  };

  var STORAGE = 'voxyde.lang';
  var lang = 'ru';

  try {
    var saved = localStorage.getItem(STORAGE);
    if (saved === 'ru' || saved === 'en') lang = saved;
  } catch (error) { /* file:// может запрещать storage — не повод падать */ }

  function t(key, params) {
    var overrides = (window.VOXYDE_DATA && window.VOXYDE_DATA.texts) || {};
    var override = overrides[key];
    var value;
    if (override && typeof override === 'object') value = override[lang] || override.en || override.ru;
    if (!value) {
      var table = DICT[lang] || DICT.en;
      value = table[key];
      if (value == null) value = DICT.en[key];
    }
    if (value == null) return key;
    if (params) {
      Object.keys(params).forEach(function (name) {
        value = value.replace('{' + name + '}', params[name]);
      });
    }
    return value;
  }

  function trackCount(n) {
    var key;
    if (lang === 'en') {
      key = n === 1 ? 'tracks.one' : 'tracks.many';
    } else {
      var mod10 = n % 10;
      var mod100 = n % 100;
      if (mod10 === 1 && mod100 !== 11) key = 'tracks.one';
      else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) key = 'tracks.few';
      else key = 'tracks.many';
    }
    return t(key, { n: n });
  }

  /* текст из content.js: либо строка, либо { ru, en } */
  function text(value) {
    if (value == null) return '';
    if (typeof value === 'string') return value;
    return value[lang] || value.en || value.ru || '';
  }

  function apply() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      el.setAttribute('aria-label', t(el.dataset.i18nAria));
    });
    document.querySelectorAll('[data-lang]').forEach(function (el) {
      el.setAttribute('aria-pressed', String(el.dataset.lang === lang));
    });
    document.title = t('title.' + (document.body.dataset.page || 'home'));
  }

  function setLang(next) {
    if ((next !== 'ru' && next !== 'en') || next === lang) return;
    lang = next;
    try { localStorage.setItem(STORAGE, next); } catch (error) { /* ок */ }
    apply();
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang: lang } }));
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-lang]');
    if (button) setLang(button.dataset.lang);
  });

  // перерисовка статических подписей, когда кто-то меняет данные или язык
  document.addEventListener('langchange', apply);

  window.i18n = {
    t: t,
    text: text,
    trackCount: trackCount,
    apply: apply,
    setLang: setLang,
    defaults: DICT,
    get lang() { return lang; },
  };

  apply();
})();
