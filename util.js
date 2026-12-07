/* Общие утилиты сайта и кабинета. Подключается первым на всех страницах,
   чтобы fmt/esc/parseDate/segmentsOf существовали в единственном экземпляре. */

function fmt(seconds) {
  var total = Math.max(0, Math.floor(seconds || 0));
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
  });
}

/* дата релиза: понимаем ISO, 2021.04.11, 11.04.2021 и просто год */
function parseDate(raw) {
  var value = String(raw || '').trim();
  var match;
  if ((match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value))) return Date.UTC(+match[1], +match[2] - 1, +match[3]);
  if ((match = /^(\d{4})[.\/](\d{1,2})[.\/](\d{1,2})$/.exec(value))) return Date.UTC(+match[1], +match[2] - 1, +match[3]);
  if ((match = /^(\d{1,2})[.\/](\d{1,2})[.\/](\d{4})$/.exec(value))) return Date.UTC(+match[3], +match[2] - 1, +match[1]);
  if ((match = /^(\d{4})$/.exec(value))) return Date.UTC(+match[1], 0, 1);
  return 0;
}

function releaseTime(release) {
  return release ? parseDate(release.date) : 0;
}

/* отрезки демо: массив до трёх; если пусто — первые 30 секунд, чтобы плеер не исчезал */
function segmentsOf(audio) {
  var demo = audio && audio.demo;
  if (Array.isArray(demo)) {
    var list = demo.filter(function (seg) { return seg && seg.end > seg.start; }).slice(0, 3);
    if (list.length) return list;
  } else if (demo && demo.end > demo.start) {
    return [{ start: demo.start, end: demo.end }];
  }
  if (audio && audio.file && audio.dur) return [{ start: 0, end: Math.min(30, audio.dur) }];
  return [];
}
