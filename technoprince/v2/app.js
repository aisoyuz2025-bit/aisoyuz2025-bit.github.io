/* TECHNOPRINCE v2
   Сигналы читаются только из signals.json рядом с этой страницей.
   status: waiting | in_position | closed
   result у закрытых: win | loss | breakeven | null
   Время — ISO 8601. На экране показывается UTC+7.
*/
(function (factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') api.boot();
})(function () {
  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const RULES = ['Только лимитный вход', 'Всегда есть стоп', 'Тейков от 1 до 3'];
  const ACTIVE = { in_position: 0, waiting: 1 };

  function num(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v !== 'string' || !v.trim()) return null;
    const n = Number(v.replace(/\s/g, '').replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }

  function normStatus(v) {
    const x = String(v ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (x === 'in_position' || x === 'waiting' || x === 'closed') return x;
    return 'unknown';
  }

  function normDirection(v) {
    const x = String(v ?? '').trim().toUpperCase();
    if (x === 'SHORT' || x === 'ШОРТ') return 'SHORT';
    if (x === 'LONG' || x === 'ЛОНГ') return 'LONG';
    return x;
  }

  function normOutcome(v) {
    if (v == null || v === '') return null;
    const x = String(v).trim().toLowerCase();
    if (x === 'win' || x === 'плюс' || x === 'profit') return 'win';
    if (x === 'loss' || x === 'минус') return 'loss';
    if (x === 'breakeven' || x === 'be' || x === 'ноль' || x === 'flat') return 'breakeven';
    return 'other';
  }

  function normResult(v) {
    if (v && typeof v === 'object') {
      return { outcome: normOutcome(v.outcome), note: v.note ? String(v.note) : '' };
    }
    return { outcome: normOutcome(v), note: '' };
  }

  function normalizeSignal(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const list = Array.isArray(src.takeProfits) ? src.takeProfits : (Array.isArray(src.tps) ? src.tps : []);
    const takeProfits = list.map((tp, i) => {
      const item = tp && typeof tp === 'object' ? tp : { price: tp };
      const closePercent = num(item.closePercent != null ? item.closePercent : item.percent);
      return { price: num(item.price), closePercent, index: i + 1 };
    }).filter(tp => tp.price != null);

    return {
      id: src.id == null ? '' : String(src.id),
      pair: src.pair ? String(src.pair) : '—',
      direction: normDirection(src.direction || src.side),
      entry: num(src.entry),
      stop: num(src.stop != null ? src.stop : src.stopLoss),
      takeProfits,
      leverage: src.leverage == null ? '' : String(src.leverage),
      status: normStatus(src.status),
      statusRaw: src.status == null ? '' : String(src.status),
      result: normResult(src.result),
      resultNote: src.resultNote ? String(src.resultNote) : '',
      reasoning: src.reasoning ? String(src.reasoning) : '',
      openedAt: src.openedAt || null,
      filledAt: src.filledAt || null,
      closedAt: src.closedAt || null
    };
  }

  function stamp(value) {
    const t = Date.parse(value || '');
    return Number.isFinite(t) ? t : null;
  }

  function pickActive(signals) {
    return signals.filter(s => s.status === 'in_position' || s.status === 'waiting').slice()
      .sort((a, b) => (ACTIVE[a.status] - ACTIVE[b.status]) || ((stamp(b.openedAt) || 0) - (stamp(a.openedAt) || 0)));
  }

  function pickOther(signals) {
    return signals.filter(s => s.status === 'unknown');
  }

  function pickClosed(signals) {
    return signals.filter(s => s.status === 'closed').slice().sort((a, b) => {
      const ta = stamp(a.closedAt) ?? stamp(a.openedAt) ?? -Infinity;
      const tb = stamp(b.closedAt) ?? stamp(b.openedAt) ?? -Infinity;
      return tb - ta;
    });
  }

  function computeStats(signals) {
    const stats = { closed: 0, wins: 0, losses: 0, flat: 0, unmarked: 0 };
    signals.forEach(s => {
      if (s.status !== 'closed') return;
      stats.closed += 1;
      const outcome = s.result && s.result.outcome;
      if (outcome === 'win') stats.wins += 1;
      else if (outcome === 'loss') stats.losses += 1;
      else if (outcome === 'breakeven') stats.flat += 1;
      else stats.unmarked += 1;
    });
    return stats;
  }

  function formatPrice(n) {
    if (n == null || !Number.isFinite(Number(n))) return '—';
    const x = Number(n);
    const text = String(x);
    const dot = text.indexOf('.');
    const digits = Number.isInteger(x) ? 0 : Math.min(8, text.length - dot - 1);
    return new Intl.NumberFormat('ru-RU', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    }).format(x).replace(/[\u202F\u00A0]/g, ' ');
  }

  function formatUtc7(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    const shifted = new Date(d.getTime() + 7 * 60 * 60 * 1000);
    const hh = String(shifted.getUTCHours()).padStart(2, '0');
    const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
    return shifted.getUTCDate() + ' ' + MONTHS[shifted.getUTCMonth()] + ' ' + shifted.getUTCFullYear() + ', ' + hh + ':' + mm + ' UTC+7';
  }

  function formatLeverage(v) {
    const s = String(v ?? '').trim();
    if (!s) return '';
    const m = s.match(/(\d+(?:[.,]\d+)?)\s*[xх×]/i);
    if (!m) return s;
    const n = m[1].replace('.', ',');
    if (/isolat|изол/i.test(s)) return 'плечо ' + n + '× · изолированная маржа';
    if (/cross|кросс/i.test(s)) return 'плечо ' + n + '× · кросс-маржа';
    return 'плечо ' + n + '×';
  }

  function directionLabel(dir) {
    if (dir === 'SHORT') return 'Шорт';
    if (dir === 'LONG') return 'Лонг';
    return dir || 'Направление не указано';
  }

  function directionHint(dir) {
    if (dir === 'SHORT') return 'Шорт: стоп выше входа, тейки ниже.';
    if (dir === 'LONG') return 'Лонг: стоп ниже входа, тейки выше.';
    return '';
  }

  function statusView(signal) {
    if (signal.status === 'in_position') return { cls: 'status-live', label: 'В позиции', dot: true };
    if (signal.status === 'waiting') return { cls: 'status-waiting', label: 'Ждём лимитку', dot: false };
    if (signal.status === 'closed') return { cls: 'status-closed', label: 'Закрыт', dot: false };
    return { cls: 'status-unknown', label: signal.statusRaw || 'Статус не указан', dot: false };
  }

  function resultView(signal) {
    const outcome = signal.result.outcome;
    const note = signal.result.note || signal.resultNote;
    if (outcome === 'win') return { cls: 'result-win', label: 'Плюс', note };
    if (outcome === 'loss') return { cls: 'result-loss', label: 'Минус', note };
    if (outcome === 'breakeven') return { cls: 'result-flat', label: 'Ноль', note };
    if (outcome === 'other') return { cls: 'result-none', label: 'Итог не разобран', note: note || signal.resultNote };
    return { cls: 'result-none', label: 'Итог не указан', note };
  }

  function ladder(signal) {
    const rows = [];
    if (signal.stop != null) rows.push({ role: 'stop', name: 'Стоп', price: signal.stop });
    if (signal.entry != null) rows.push({ role: 'entry', name: 'Вход · лимит', price: signal.entry });
    signal.takeProfits.forEach(tp => {
      const pct = tp.closePercent != null ? ' · закрыть ' + formatPercent(tp.closePercent) : '';
      rows.push({ role: 'tp', name: 'Тейк ' + tp.index + pct, price: tp.price });
    });
    rows.sort((a, b) => b.price - a.price);
    return rows;
  }

  function formatPercent(n) {
    const text = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(n);
    return text.replace(/[\u202F\u00A0]/g, ' ') + '%';
  }

  function timeRows(signal) {
    const rows = [];
    if (signal.status === 'waiting') {
      rows.push(['Лимит', 'ещё не исполнен']);
      if (signal.openedAt) rows.push(['Сигнал', formatUtc7(signal.openedAt)]);
    } else {
      const filled = signal.filledAt || signal.openedAt;
      if (filled) rows.push(['Исполнен', formatUtc7(filled)]);
      if (signal.openedAt && signal.filledAt && signal.openedAt !== signal.filledAt) {
        rows.push(['Открыт', formatUtc7(signal.openedAt)]);
      }
    }
    if (signal.closedAt) rows.push(['Закрыт', formatUtc7(signal.closedAt)]);
    return rows;
  }

  function signalText(signal) {
    const lines = [
      (signal.id ? 'Сигнал ' + signal.id + ' · ' : '') + signal.pair + ' · ' + directionLabel(signal.direction),
      signal.entry != null ? 'Лимит: ' + formatPrice(signal.entry) : null,
      signal.stop != null ? 'Стоп: ' + formatPrice(signal.stop) : null
    ];
    signal.takeProfits.forEach(tp => {
      lines.push('Тейк ' + tp.index + ': ' + formatPrice(tp.price) + (tp.closePercent != null ? ' (закрыть ' + tp.closePercent + '%)' : ''));
    });
    const lev = formatLeverage(signal.leverage);
    if (lev) lines.push(lev.charAt(0).toUpperCase() + lev.slice(1));
    lines.push('Только лимитный вход. Стоп обязателен. Тейков 1–3.');
    lines.push('Не финансовый совет.');
    return lines.filter(Boolean).join('\n');
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function rulesHtml() {
    return '<ul class="rules" aria-label="Правила сигнала">' + RULES.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul>';
  }

  function ladderHtml(signal) {
    const rows = ladder(signal).map(row => (
      '<div class="lvl lvl-' + row.role + '">' +
        '<span class="lvl-mark" aria-hidden="true"></span>' +
        '<span class="lvl-name">' + esc(row.name) + '</span>' +
        '<span class="lvl-price">' + esc(formatPrice(row.price)) + '</span>' +
      '</div>'
    )).join('');
    const hint = directionHint(signal.direction);
    const hasPct = signal.takeProfits.some(tp => tp.closePercent != null);
    return '<div class="ladder">' + rows + '</div>' +
      (hint ? '<p class="hint">' + esc(hint) + '</p>' : '') +
      (hasPct ? '<p class="pct-note">Процент у тейка — доля позиции, которую закрываем на этой цене, а не размер прибыли.</p>' : '');
  }

  function timesHtml(signal) {
    const rows = timeRows(signal);
    if (!rows.length) return '';
    return '<dl class="times">' + rows.map(r => '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>').join('') + '</dl>';
  }

  function cardHtml(signal, mode, index) {
    const st = statusView(signal);
    const dirCls = signal.direction === 'SHORT' ? 'dir-short' : 'dir-long';
    const lev = formatLeverage(signal.leverage);
    const result = mode === 'history' ? resultView(signal) : null;
    const copy = mode === 'current'
      ? '<button type="button" class="btn btn-copy" data-copy-signal="' + esc(signal.id) + '">Скопировать уровни</button>'
      : '';
    const motion = mode === 'history' ? ' rise-child" style="--i:' + (Number(index) || 0) + '"' : '"';
    return '<article class="card' + motion + '>' +
      '<div class="card-top"><span class="pill ' + st.cls + '">' +
        (st.dot ? '<span class="live-dot" aria-hidden="true"></span>' : '') + esc(st.label) +
      '</span><span class="sig-id">' + (signal.id ? '№ ' + esc(signal.id) : '') + '</span></div>' +
      '<div class="pair-row"><h3 class="pair">' + esc(signal.pair) + '</h3>' +
        '<span class="pill ' + dirCls + '">' + esc(directionLabel(signal.direction)) + '</span></div>' +
      (lev ? '<p class="lev">' + esc(lev) + '</p>' : '') +
      (result ? '<p class="result ' + result.cls + '">' + esc(result.label) + (result.note ? '<small>' + esc(result.note) + '</small>' : '') + '</p>' : '') +
      ladderHtml(signal) +
      (signal.reasoning ? '<div class="why"><span>Почему так</span><p>' + esc(signal.reasoning) + '</p></div>' : '') +
      rulesHtml() +
      timesHtml(signal) +
      copy +
      '</article>';
  }

  function emptyCurrent() {
    return '<div class="card"><h3 class="pair" style="font-size:26px">Сейчас нет открытого сигнала</h3>' +
      '<p class="hint">Новый сетап появится здесь, когда будет лимитный вход. Пока его нет — сделки по сигналу нет.</p>' +
      rulesHtml() + '</div>';
  }

  function statCell(label, value, tone) {
    const cls = value && tone ? ' class="' + tone + '"' : '';
    return '<div class="stat"><b' + cls + ' data-count="' + Number(value) + '">' + value + '</b><span>' + esc(label) + '</span></div>';
  }

  function historyHtml(signals) {
    const stats = computeStats(signals);
    const active = pickActive(signals);
    const closed = pickClosed(signals);
    const extra = stats.flat || stats.unmarked;
    const cells = [
      statCell('Закрыто', stats.closed, ''),
      statCell('В плюсе', stats.wins, 'tone-win'),
      statCell('В минусе', stats.losses, 'tone-loss')
    ];
    if (stats.flat) cells.push(statCell('В нуле', stats.flat, ''));
    if (stats.unmarked) cells.push(statCell('Без итога', stats.unmarked, ''));
    const note = closed.length
      ? 'Счётчики считаются только по закрытым записям. Открытая позиция в них не входит.'
      : (active.length
        ? 'Открытый сигнал в историю не входит. Когда он закроется, итог появится здесь — плюс или минус.'
        : 'Закрытых сигналов пока нет. Когда сделка закроется, она появится здесь — с плюсом или с минусом.');
    const list = closed.length
      ? '<div class="history-list">' + closed.map((s, i) => cardHtml(s, 'history', i)).join('') + '</div>'
      : '';
    return '<div class="stats' + (extra ? ' more' : '') + '" aria-label="Счётчики закрытых сигналов">' + cells.join('') + '</div>' +
      '<p class="stats-note">' + esc(note) + '</p>' + list;
  }

  function currentHtml(signals) {
    const cards = pickActive(signals).concat(pickOther(signals));
    if (!cards.length) return emptyCurrent();
    return cards.map(s => cardHtml(s, 'current')).join('');
  }

  function liveText(signals) {
    const cards = pickActive(signals).concat(pickOther(signals));
    if (!cards.length) return 'Открытого сигнала нет.';
    return cards.map(s => {
      const st = statusView(s);
      return 'Сигнал ' + (s.id || '') + ', ' + s.pair + ', ' + directionLabel(s.direction) + ', ' + st.label + '.';
    }).join(' ');
  }

  let booted = false;
  function boot() {
    if (booted) return;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
      return;
    }
    booted = true;
    revealOnScroll();
    const signalRoot = document.getElementById('signal-root');
    const historyRoot = document.getElementById('history-root');
    const signalLive = document.getElementById('signal-live');
    const signalTitle = document.getElementById('signal-title');
    const copyStatus = document.getElementById('copy-status');
    const copies = new Map();

    document.addEventListener('click', async event => {
      const btn = event.target.closest('[data-copy], [data-copy-signal]');
      if (!btn) return;
      const text = btn.hasAttribute('data-copy-signal')
        ? (copies.get(btn.getAttribute('data-copy-signal')) || '')
        : (btn.getAttribute('data-copy') || '');
      const ok = await copyText(text);
      const previous = btn.dataset.label || btn.textContent;
      btn.dataset.label = previous;
      btn.textContent = ok ? 'Скопировано' : 'Не вышло';
      btn.classList.toggle('ok', ok);
      if (copyStatus) copyStatus.textContent = ok ? 'Скопировано' : 'Не удалось скопировать';
      clearTimeout(btn._timer);
      btn._timer = setTimeout(() => {
        btn.textContent = previous;
        btn.classList.remove('ok');
      }, 1600);
    });

    loadSignals().then(signals => {
      copies.clear();
      pickActive(signals).concat(pickOther(signals)).forEach(s => copies.set(s.id, signalText(s)));
      if (signalTitle) signalTitle.textContent = pickActive(signals).length > 1 ? 'Текущие сигналы' : 'Текущий сигнал';
      if (signalRoot) signalRoot.innerHTML = currentHtml(signals);
      if (historyRoot) {
        historyRoot.innerHTML = historyHtml(signals);
        animateWhenSeen(historyRoot);
      }
      if (signalLive) signalLive.textContent = liveText(signals);
    }).catch(() => {
      const msg = '<p class="empty-note">Не получилось прочитать signals.json. Проверьте файл и обновите страницу.</p>';
      if (signalRoot) signalRoot.innerHTML = msg;
      if (historyRoot) historyRoot.innerHTML = msg;
      if (signalLive) signalLive.textContent = 'Сигнал не загрузился.';
    });
  }

  function prefersStill() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function revealOnScroll() {
    const nodes = Array.prototype.slice.call(document.querySelectorAll('.reveal'));
    if (!nodes.length || prefersStill() || !('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('motion');
    const vh = window.innerHeight || 800;
    nodes.forEach(node => {
      if (node.getBoundingClientRect().top < vh * 0.92) node.classList.add('in');
    });
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    nodes.forEach(node => { if (!node.classList.contains('in')) io.observe(node); });
  }

  function animateCounts(root) {
    if (!root || prefersStill()) return;
    root.querySelectorAll('[data-count]').forEach(el => {
      const target = Number(el.getAttribute('data-count'));
      if (!Number.isFinite(target) || target === 0) {
        el.textContent = String(Number.isFinite(target) ? target : 0);
        return;
      }
      const start = performance.now();
      const dur = 720;
      function frame(now) {
        const t = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = String(Math.round(target * eased));
        if (t < 1) requestAnimationFrame(frame);
      }
      el.textContent = '0';
      requestAnimationFrame(frame);
    });
  }

  function animateWhenSeen(el) {
    if (!el || prefersStill()) return;
    const visible = () => {
      const rect = el.getBoundingClientRect();
      return rect.top < (window.innerHeight || 800) * 0.92 && rect.bottom > 0;
    };
    if (visible()) {
      animateCounts(el);
      return;
    }
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      animateCounts(el);
      io.disconnect();
    }, { threshold: 0.3 });
    io.observe(el);
  }

  async function loadSignals() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch('signals.json', { cache: 'no-store', signal: ctrl.signal });
      if (!res.ok) throw new Error('status');
      const data = await res.json();
      const list = Array.isArray(data) ? data : data && data.signals;
      if (!Array.isArray(list)) throw new Error('shape');
      return list.map(normalizeSignal);
    } finally {
      clearTimeout(timer);
    }
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) { /* fallback below */ }
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch (e) {
      return false;
    }
  }

  return {
    boot,
    normalizeSignal,
    pickActive,
    pickClosed,
    pickOther,
    computeStats,
    formatPrice,
    formatUtc7,
    formatLeverage,
    signalText,
    ladder,
    currentHtml,
    historyHtml
  };
});
