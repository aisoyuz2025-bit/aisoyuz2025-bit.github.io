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
      exit: num(src.exit),
      pnlUsdt: num(src.pnlUsdt),
      marginPercent: num(src.marginPercent),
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

  const FEE_PER_SIDE = 0.0005;
  const BINGX_LINK = 'https://bingx.com/ru/invite/NK5IC2JRR';

  function leverageNumber(v) {
    const m = String(v ?? '').match(/(\d+(?:[.,]\d+)?)\s*[xх×]/i);
    if (m) return parseFloat(m[1].replace(',', '.'));
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  }

  function tradeExample(signal, margin) {
    const leverage = leverageNumber(signal.leverage) || 1;
    const entry = signal.entry;
    const notional = margin * leverage;
    function leg(price, portion) {
      if (entry == null || price == null || !(portion > 0)) return null;
      const move = signal.direction === 'SHORT' ? (entry - price) / entry : (price - entry) / entry;
      const part = notional * portion;
      const gross = part * move;
      const fees = part * FEE_PER_SIDE * 2;
      return { gross, fees, net: gross - fees, portion };
    }
    const tps = signal.takeProfits.map(tp => {
      const portion = tp.closePercent == null
        ? 1 / Math.max(1, signal.takeProfits.length)
        : tp.closePercent / 100;
      const row = leg(tp.price, portion);
      return row && Object.assign(row, { index: tp.index, price: tp.price, closePercent: tp.closePercent });
    }).filter(Boolean);
    return {
      leverage,
      notional,
      feeRate: FEE_PER_SIDE,
      stop: leg(signal.stop, 1),
      tps,
      bothNet: tps.reduce((sum, tp) => sum + tp.net, 0),
      bothFees: tps.reduce((sum, tp) => sum + tp.fees, 0)
    };
  }

  function formatSigned(n) {
    const abs = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (n < 0) return '−$' + abs + ' · убыток';
    if (n > 0) return '+$' + abs;
    return '$' + abs;
  }

  function formatUsd(n) {
    return '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
  }

  function formatRecorded(n, suffix) {
    const abs = Math.abs(n).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\u202F\u00A0]/g, ' ');
    const sign = n < 0 ? '−' : n > 0 ? '+' : '';
    return sign + abs + suffix;
  }

  function outcomeHtml(signal) {
    const view = resultView(signal);
    const parts = [view.label];
    if (view.note) parts.push(view.note);
    // exit price intentionally not shown on the public page
    if (signal.pnlUsdt != null) parts.push(formatRecorded(signal.pnlUsdt, ' USDT'));
    if (signal.marginPercent != null) parts.push(formatRecorded(signal.marginPercent, '% маржи с комиссией'));
    return '<section class="outcome"><p class="flow-k">Фактический итог</p><p class="result ' + view.cls + '">' +
      esc(parts.join(' · ')) +
      '</p><p class="hint">Цифры записаны по сделке. Это не прогноз и не обещание следующей.</p></section>';
  }

  function calcBlock(signal) {
    const preface = signal.status === 'waiting' ? '<p class="hint">Если лимитка исполнится по этим ценам.</p>' : '';
    return '<section class="calc" data-calc="' + esc(signal.id) + '"><p class="flow-k">2 · На твоей марже</p>' + preface +
      '<label class="slider"><span>Маржа <output data-margin>100</output> $</span>' +
      '<input type="range" min="10" max="1000" step="10" value="100" aria-label="Маржа на сделку в долларах"></label>' +
      '<div data-out></div>' +
      '<p class="fine">Пример расчёта, не обещание. Комиссия заложена примерно 0,05% на вход и 0,05% на выход.</p></section>';
  }

  function tradeBlock(signal) {
    const perp = esc(String(signal.pair || 'пару').replace('/', '-'));
    return '<section class="act"><p class="flow-k">3 · Если берёшь сделку</p>' +
      '<a class="btn btn-primary btn-block" href="' + BINGX_LINK + '" target="_blank" rel="noopener noreferrer">Открыть эту сделку на BingX<span class="sr-only"> (откроется в новой вкладке)</span></a>' +
      '<p class="fine">Новым: регистрация по этой ссылке и код NK5IC2JRR в поле Invitation code. Уже есть аккаунт: открой бессрочный ' + perp + ' и поставь лимитку по уровням выше.</p></section>';
  }

  function paintCalc(box, signal, margin) {
    const ex = tradeExample(signal, margin);
    const marginOut = box.querySelector('[data-margin]');
    const out = box.querySelector('[data-out]');
    if (marginOut) marginOut.textContent = String(margin);
    if (!out) return;
    const rows = [['Позиция', formatUsd(ex.notional) + ' · ' + ex.leverage + '×', null]];
    if (ex.stop) rows.push(['Стоп, вся позиция', formatSigned(ex.stop.net), ex.stop.net]);
    ex.tps.forEach(tp => {
      const name = 'Тейк ' + tp.index + (tp.closePercent != null ? ' · закрыть ' + tp.closePercent + '%' : '');
      rows.push([name, formatSigned(tp.net), tp.net]);
    });
    if (ex.tps.length > 1) rows.push(['Все указанные тейки', formatSigned(ex.bothNet), ex.bothNet]);
    out.innerHTML = '<dl class="calc-rows">' + rows.map(row => {
      const cls = row[2] == null ? '' : row[2] < 0 ? 'is-loss' : row[2] > 0 ? 'is-gain' : '';
      return '<div><dt>' + esc(row[0]) + '</dt><dd class="' + cls + '">' + esc(row[1]) + '</dd></div>';
    }).join('') + '</dl>';
  }

  function bindCalcs(root, signals) {
    if (!root) return;
    const byId = new Map();
    signals.forEach(signal => { if (!byId.has(signal.id)) byId.set(signal.id, signal); });
    root.querySelectorAll('[data-calc]').forEach(box => {
      const signal = byId.get(box.getAttribute('data-calc'));
      const input = box.querySelector('input[type="range"]');
      if (!signal || !input) return;
      const paint = () => paintCalc(box, signal, Number(input.value));
      paint();
      input.addEventListener('input', paint);
    });
  }

  function bindSpotlight() {
    if (typeof window === 'undefined' || prefersStill()) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;
    document.addEventListener('pointermove', event => {
      const el = event.target.closest('.btn-primary, .card, .step');
      if (!el) return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', (event.clientX - rect.left) + 'px');
      el.style.setProperty('--my', (event.clientY - rect.top) + 'px');
    });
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
    const copy = mode === 'current'
      ? '<button type="button" class="btn btn-copy" data-copy-signal="' + esc(signal.id) + '">Скопировать уровни</button>'
      : '';
    const after = signal.status === 'closed'
      ? outcomeHtml(signal)
      : (mode === 'current' ? calcBlock(signal) + tradeBlock(signal) : '');
    const motion = mode === 'history' ? ' rise-child" style="--i:' + (Number(index) || 0) + '"' : '"';
    return '<article class="card' + motion + '>' +
      '<div class="card-top"><span class="pill ' + st.cls + '">' +
        (st.dot ? '<span class="live-dot" aria-hidden="true"></span>' : '') + esc(st.label) +
      '</span><span class="sig-id">' + (signal.id ? '№ ' + esc(signal.id) : '') + '</span></div>' +
      '<div class="pair-row"><h3 class="pair">' + esc(signal.pair) + '</h3>' +
        '<span class="pill ' + dirCls + '">' + esc(directionLabel(signal.direction)) + '</span></div>' +
      (lev ? '<p class="lev">' + esc(lev) + '</p>' : '') +
      (mode === 'history' ? '' : ladderHtml(signal)) +
      (mode !== 'history' && signal.reasoning ? '<div class="why"><span>Почему так</span><p>' + esc(signal.reasoning) + '</p></div>' : '') +
      rulesHtml() +
      timesHtml(signal) +
      copy +
      after +
      '</article>';
  }

  function emptyCurrent() {
    return '<div class="card empty-live"><h3>Сейчас открытых сигналов нет — следующий опубликуем, когда рынок даст сетап.</h3>' +
      '<p class="hint">Пока сетапа нет, сделки по сигналу нет. Закрытые остаются в истории.</p>' +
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


  /* Live status of the AI's autonomous trades: data/signal.json (sanitized, no levels). */
  const AI_REFRESH_MS = 60000;

  async function loadAiStatus() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch('data/signal.json?t=' + Date.now(), { cache: 'no-store', signal: ctrl.signal });
      if (!res.ok) throw new Error('status');
      const data = await res.json();
      const list = Array.isArray(data) ? data : data && data.trades;
      if (!Array.isArray(list)) throw new Error('shape');
      return { updatedAt: data && data.updated_at, trades: list.filter(t => t && typeof t === 'object') };
    } finally {
      clearTimeout(timer);
    }
  }

  function aiStatusView(t) {
    if (t.status === 'in_trade') return { cls: 'status-live', label: 'ИИ в сделке', dot: true };
    if (t.status === 'orders_placed') return { cls: 'status-waiting', label: 'ордера выставлены', dot: false };
    if (t.status === 'closed') return { cls: 'status-closed', label: 'сделка закрыта', dot: false };
    return { cls: 'status-unknown', label: 'статус уточняется', dot: false };
  }

  function aiSigned(n, suffix) {
    const x = Number(n);
    const abs = Math.abs(x).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\u202F\u00A0]/g, ' ');
    return (x < 0 ? '\u2212' : x > 0 ? '+' : '') + abs + suffix;
  }

  function aiResultHtml(t) {
    if (t.status !== 'closed') return '';
    const outcome = t.result;
    const cls = outcome === 'win' ? 'result-win' : outcome === 'loss' ? 'result-loss' : 'result-flat';
    const parts = [outcome === 'win' ? 'Плюс' : outcome === 'loss' ? 'Минус' : outcome === 'breakeven' ? 'Ноль' : 'Итог уточняется'];
    if (typeof t.result_pct === 'number') parts.push(aiSigned(t.result_pct, '%'));
    return '<section class="outcome"><p class="flow-k">Итог</p><p class="result ' + cls + '">' + esc(parts.join(' \u00b7 ')) + '</p></section>';
  }

  function aiCardHtml(t) {
    const st = aiStatusView(t);
    const closed = t.status === 'closed';
    const dir = closed && (t.direction === 'LONG' || t.direction === 'SHORT')
      ? '<span class="pill ' + (t.direction === 'SHORT' ? 'dir-short' : 'dir-long') + '">' + esc(directionLabel(t.direction)) + '</span>'
      : '';
    const when = t.updated_at ? formatUtc7(t.updated_at) : '';
    return '<article class="card">' +
      '<div class="card-top"><span class="pill ' + st.cls + '">' +
        (st.dot ? '<span class="live-dot" aria-hidden="true"></span>' : '') + esc(st.label) +
      '</span><span class="sig-id">' + (t.id ? esc(String(t.id)) : '') + '</span></div>' +
      '<div class="pair-row"><h3 class="pair">' + esc(String(t.coin || '\u2014')) + '</h3>' + dir + '</div>' +
      aiResultHtml(t) +
      (when ? '<dl class="times"><div><dt>Обновлено</dt><dd>' + esc(when) + '</dd></div></dl>' : '') +
      '</article>';
  }

  function aiActive(trades) {
    return trades.filter(t => t.status === 'in_trade' || t.status === 'orders_placed');
  }

  function aiClosed(trades) {
    return trades.filter(t => t.status === 'closed').slice().sort((a, b) => {
      return (stamp(b.updated_at) || 0) - (stamp(a.updated_at) || 0);
    });
  }

  function aiOpenBookHtml(count) {
    const label = count === 1 ? '1 активная позиция' : count + ' активные позиции';
    return '<article class="card live-book">' +
      '<div class="card-top"><span class="pill status-live"><span class="live-dot" aria-hidden="true"></span>ИИ в сделке</span></div>' +
      '<h3 class="pair">' + esc(label) + '</h3>' +
      '<p class="hint">Монеты, точки входа и сопровождение в реальном времени открыты только в закрытом VIP.</p>' +
      '</article>';
  }

  function aiStatusHtml(state) {
    const trades = aiActive(state.trades);
    if (!trades.length) {
      return '<div class="card empty-live"><h3>Сейчас у ИИ нет открытых сделок и выставленных ордеров.</h3>' +
        '<p class="hint">Когда ИИ выставит ордера или войдёт в сделку, статус появится здесь. Закрытые сделки остаются в журнале ниже.</p></div>';
    }
    return aiOpenBookHtml(trades.length);
  }

  function aiHistoryHtml(state) {
    const closed = aiClosed(state.trades);
    const note = closed.length
      ? 'Журнал автономных сделок ИИ. Открытая позиция сюда не входит. Уровни закрытых сделок не публикуются.'
      : 'Закрытых сделок ИИ пока нет.';
    const list = closed.length
      ? '<div class="history-list">' + closed.map(aiCardHtml).join('') + '</div>'
      : '';
    return '<p class="stats-note">' + esc(note) + '</p>' + list;
  }

  function aiLiveText(state) {
    const active = aiActive(state.trades);
    if (!active.length) return 'У ИИ нет открытых сделок.';
    return 'ИИ в сделке: ' + active.length + (active.length === 1 ? ' активная позиция.' : ' активные позиции.');
  }

  let aiTimer = null;
  function renderAiStatus() {
    const signalRoot = document.getElementById('signal-root');
    const signalLive = document.getElementById('signal-live');
    const signalTitle = document.getElementById('signal-title');
    loadAiStatus().then(state => {
      const active = aiActive(state.trades);
      const closed = aiClosed(state.trades);
      if (signalTitle) {
        const slot = signalTitle.querySelector('.h-text');
        const text = 'Сделки ИИ';
        if (slot) slot.textContent = text; else signalTitle.textContent = text;
      }
      const layout = document.querySelector('.hero-layout');
      if (layout) layout.classList.toggle('is-multi', active.length > 1);
      if (signalRoot) {
        signalRoot.classList.toggle('is-multi', active.length > 1);
        const html = aiStatusHtml(state);
        if (signalRoot._aiHtml !== html) {
          signalRoot.innerHTML = html;
          signalRoot._aiHtml = html;
        }
      }
      const historyAi = document.getElementById('ai-history-root');
      if (historyAi) {
        const html = aiHistoryHtml(state);
        if (historyAi._aiHtml !== html) {
          historyAi.innerHTML = html;
          historyAi._aiHtml = html;
        }
      }
      if (signalLive) signalLive.textContent = aiLiveText(state);
      const box = document.getElementById('telemetry');
      if (box) {
        const node = box.querySelector('[data-tel="active"]');
        if (node) node.textContent = String(active.length);
        box.dataset.aiActive = '1';
        const closedNode = box.querySelector('[data-tel="closed"]');
        const winsNode = box.querySelector('[data-tel="wins"]');
        const lossesNode = box.querySelector('[data-tel="losses"]');
        if (closedNode) closedNode.textContent = String(closed.length);
        if (winsNode) winsNode.textContent = String(closed.filter(t => t.result === 'win').length);
        if (lossesNode) lossesNode.textContent = String(closed.filter(t => t.result === 'loss').length);
        box.dataset.aiJournal = '1';
        const lastNode = box.querySelector('[data-tel="last"]');
        if (lastNode && closed[0]) {
          const last = closed[0];
          const when = last.updated_at ? formatUtc7(last.updated_at) : '';
          lastNode.textContent = String(last.coin || 'сделка') + (when ? ' · ' + when : '');
        }
        const badge = document.getElementById('live-badge');
        if (badge) {
          badge.innerHTML = active.length
            ? '<i></i>В СЕТИ'
            : '<i></i>ОЖИДАНИЕ';
        }
      }
    }).catch(() => {
      if (signalRoot && !signalRoot._aiHtml) {
        signalRoot.innerHTML = '<p class="empty-note">Статус сделок ИИ сейчас не загрузился. Обновите страницу чуть позже.</p>';
      }
      const historyAi = document.getElementById('ai-history-root');
      if (historyAi && !historyAi._aiHtml) {
        historyAi.innerHTML = '<p class="empty-note">Журнал ИИ сейчас не загрузился. Обновите страницу чуть позже.</p>';
      }
    });
  }

  function formatUsdt(n) {
    return Number(n).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\u202F\u00A0]/g, ' ') + ' USDT';
  }

  const IKI_STATES = {
    analysis: { pill: 'Анализ рынка', title: 'Сканирование 40 активов · Срез структуры', text: 'Фокус на точках притяжения ликвидности' },
    search: { pill: 'Поиск сценария', title: 'Отбор гипотез · 36 рыночных гипотез в дневнике', text: 'Ики отделяет рабочий сценарий от рыночного шума' },
    data: { pill: 'Сбор данных', title: 'Журнал движения · учёт в %', text: 'Каждый исход фиксируется в процентах, без мелких сумм' },
    learn: { pill: 'Обучение', title: 'Разбор закрытых сценариев', text: 'Плюс и минус остаются в дневнике без правок задним числом' },
    auto: { pill: 'Автономно', title: 'Наблюдение 24/7', text: 'Человек задаёт рамку. Ики держит дисциплину исполнения' },
    wait: { pill: 'Ожидание', title: 'Нет подтверждённого сценария', text: 'Без подтверждения Ики не открывает новую работу' },
    symbiosis: { pill: 'Симбиоз', title: 'Человек и Ики. Единый разум.', text: 'Решение о доступе и риске остаётся за человеком' }
  };

  function bindIkiStates() {
    const root = document.getElementById('iki-states');
    if (!root) return;
    const pill = document.getElementById('mode-pill');
    const title = document.getElementById('mode-title');
    const text = document.getElementById('mode-text');
    root.addEventListener('click', event => {
      const btn = event.target.closest('[data-state]');
      if (!btn) return;
      const key = btn.getAttribute('data-state');
      const view = IKI_STATES[key] || IKI_STATES.analysis;
      root.querySelectorAll('[data-state]').forEach(node => {
        const on = node === btn;
        node.classList.toggle('is-on', on);
        node.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      if (pill) pill.textContent = view.pill;
      if (title) title.textContent = view.title;
      if (text) text.textContent = view.text;
      if (window.TPSingularity) window.TPSingularity.setState(key);
    });
  }

  function bindDepositCalc() {
    const root = document.getElementById('risk-calc');
    const input = document.getElementById('deposit');
    if (!root || !input) return;
    const out = document.getElementById('deposit-out');
    const riskOut = document.getElementById('risk-out');
    const stopOut = document.getElementById('stop-out');
    const leftOut = document.getElementById('left-out');
    const plusOut = document.getElementById('plus-out');
    const presets = Array.prototype.slice.call(root.querySelectorAll('[data-deposit]'));
    function paint() {
      const deposit = Number(input.value);
      const risk = deposit * 0.01;
      if (out) out.textContent = String(deposit);
      if (riskOut) riskOut.textContent = formatUsdt(risk);
      if (stopOut) stopOut.textContent = '−' + formatUsdt(risk);
      if (leftOut) leftOut.textContent = formatUsdt(deposit - risk);
      if (plusOut) plusOut.textContent = '+' + formatUsdt(risk * 2);
      input.setAttribute('aria-valuenow', String(deposit));
      presets.forEach(btn => btn.classList.toggle('is-on', Number(btn.getAttribute('data-deposit')) === deposit));
    }
    input.addEventListener('input', paint);
    presets.forEach(btn => {
      btn.addEventListener('click', () => {
        input.value = btn.getAttribute('data-deposit');
        paint();
      });
    });
    paint();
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
    bindSpotlight();
    bindDepositCalc();
    bindIkiStates();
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

    renderAiStatus();
    if (!aiTimer) aiTimer = setInterval(renderAiStatus, AI_REFRESH_MS);

    loadSignals().then(signals => {
      copies.clear();
      pickActive(signals).concat(pickOther(signals)).forEach(s => copies.set(s.id, signalText(s)));
      const shown = pickActive(signals).concat(pickOther(signals));
      if (false && signalTitle) {
        var titleText = shown.length > 1 ? 'Текущие сигналы' : 'Текущий сигнал';
        var titleSlot = signalTitle.querySelector('.h-text');
        if (titleSlot) titleSlot.textContent = titleText;
        else signalTitle.textContent = titleText;
      }
      if (false && signalRoot) {
        signalRoot.classList.toggle('is-multi', shown.length > 1);
        signalRoot.innerHTML = currentHtml(signals);
        bindCalcs(signalRoot, shown);
      }
      if (historyRoot) {
        historyRoot.innerHTML = '';
      }
      // signal section is rendered by renderAiStatus() from data/signal.json
      paintTelemetry(signals);
    }).catch(() => {
      const msg = '<p class="empty-note">Не получилось прочитать signals.json. Проверьте файл и обновите страницу.</p>';
      if (historyRoot) historyRoot.innerHTML = msg;
      if (signalLive) signalLive.textContent = 'Сигнал не загрузился.';
    });
  }

  function journalReadout(signals) {
    const stats = computeStats(signals);
    const last = pickClosed(signals)[0];
    let lastText = 'нет';
    if (last) {
      const when = formatUtc7(last.closedAt);
      const pnl = last.pnlUsdt == null ? '' : ' · ' + formatRecorded(last.pnlUsdt, ' USDT');
      lastText = (last.pair || 'сделка') + (when ? ' · ' + when : '') + pnl;
    }
    return {
      active: String(pickActive(signals).length),
      closed: String(stats.closed),
      losses: String(stats.losses),
      last: lastText
    };
  }

  function paintTelemetry(signals) {
    const box = document.getElementById('telemetry');
    if (!box) return;
    const data = journalReadout(signals);
    Object.keys(data).forEach(key => {
      if (key === 'active' && box.dataset.aiActive) return; // set from data/signal.json
      if ((key === 'closed' || key === 'losses' || key === 'wins' || key === 'last') && box.dataset.aiJournal) return;
      const node = box.querySelector('[data-tel="' + key + '"]');
      if (node) node.textContent = data[key];
    });
  }

  function decodeNumbers(root) {
    if (!root || prefersStill()) return;
    root.querySelectorAll('.lvl-price, .stat b').forEach((el, index) => {
      const finalText = el.textContent;
      if (!/\d/.test(finalText)) return;
      const delay = index * 28;
      const duration = 460;
      const begun = performance.now();
      function frame(now) {
        const t = Math.min(1, (now - begun - delay) / duration);
        if (t <= 0) { requestAnimationFrame(frame); return; }
        if (t >= 1) { el.textContent = finalText; return; }
        el.textContent = finalText.replace(/\d/g, digit => (Math.random() < t ? digit : String(Math.floor(Math.random() * 10))));
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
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
    historyHtml,
    tradeExample,
    leverageNumber,
    journalReadout,
    BINGX_LINK,
    aiActive,
    aiClosed,
    aiStatusHtml,
    aiHistoryHtml,
    aiLiveText
  };
});
