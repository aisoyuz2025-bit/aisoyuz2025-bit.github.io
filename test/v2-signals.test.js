// Запуск: node test/v2-signals.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const TP = require('../technoprince/v2/app.js');

let passed = 0;
function t(name, fn) {
  fn();
  passed += 1;
  console.log('✓ ' + name);
}

const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../technoprince/v2/signals.json'), 'utf8'));
const seed = data.signals.map(TP.normalizeSignal);

t('в файле один реальный сигнал BTC/USDT SHORT', () => {
  assert.strictEqual(seed.length, 1);
  const s = seed[0];
  assert.strictEqual(s.id, '1');
  assert.strictEqual(s.pair, 'BTC/USDT');
  assert.strictEqual(s.direction, 'SHORT');
  assert.strictEqual(s.status, 'closed');
  assert.strictEqual(s.entry, 45300);
  assert.strictEqual(s.stop, 45850);
  assert.strictEqual(s.exit, 45850.6);
  assert.strictEqual(s.pnlUsdt, -6.41);
  assert.strictEqual(s.marginPercent, -6.43);
  assert.strictEqual(s.result.outcome, 'loss');
  assert.deepStrictEqual(s.takeProfits.map(tp => tp.price), [44400, 43550]);
  assert.deepStrictEqual(s.takeProfits.map(tp => tp.closePercent), [60, 40]);
  assert.ok(s.reasoning.includes('45 150'));
});

t('время исполнения — 15 декабря 2026, 17:25 UTC+7', () => {
  assert.strictEqual(TP.formatUtc7(seed[0].filledAt), '15 декабря 2026, 17:25 UTC+7');
  assert.strictEqual(TP.formatUtc7('2026-12-15T10:25:00Z'), '15 декабря 2026, 17:25 UTC+7');
});

t('плечо и цена читаются по-русски', () => {
  assert.strictEqual(TP.formatLeverage('5x isolated'), 'плечо 5× · изолированная маржа');
  assert.strictEqual(TP.formatLeverage('20x cross'), 'плечо 20× · кросс-маржа');
  assert.strictEqual(TP.formatPrice(45300), '45 300');
  assert.strictEqual(TP.formatPrice(43550), '43 550');
});

t('закрытый сигнал №1: один минус, ноль плюсов, пустой текущий', () => {
  assert.strictEqual(TP.pickActive(seed).length, 0);
  assert.strictEqual(TP.pickClosed(seed).length, 1);
  assert.deepStrictEqual(TP.computeStats(seed), { closed: 1, wins: 0, losses: 1, flat: 0, unmarked: 0 });
  const html = TP.historyHtml(seed);
  assert.ok(html.includes('>1</b><span>Закрыто</span>'));
  assert.ok(html.includes('>0</b><span>В плюсе</span>'));
  assert.ok(html.includes('>1</b><span>В минусе</span>'));
  assert.ok(html.includes('BTC/USDT'));
  assert.ok(html.includes('Минус'));
  assert.ok(html.includes('−6,41 USDT'));
  assert.ok(html.includes('Минус · Стоп · −6,41 USDT · −6,43% маржи с комиссией'));
  assert.ok(!html.includes('Выход 45 850,6'));
  assert.ok(html.includes('19:33 UTC+7'));
  assert.ok(TP.currentHtml(seed).includes('Сейчас открытых сигналов нет — следующий опубликуем, когда рынок даст сетап'));
});

t('карточка открытого сигнала показывает уровни, правила и статус', () => {
  const open = TP.normalizeSignal(Object.assign({}, data.signals[0], {
    status: 'in_position', result: null, resultNote: '', exit: null, pnlUsdt: null, marginPercent: null, closedAt: null
  }));
  const html = TP.currentHtml([open]);
  assert.ok(html.includes('BTC/USDT'));
  assert.ok(html.includes('Шорт'));
  assert.ok(html.includes('В позиции'));
  assert.ok(html.includes('45 300'));
  assert.ok(html.includes('45 850'));
  assert.ok(html.includes('44 400'));
  assert.ok(html.includes('43 550'));
  assert.ok(html.includes('закрыть 60%'));
  assert.ok(html.includes('закрыть 40%'));
  assert.ok(html.includes('Только лимитный вход'));
  assert.ok(html.includes('Всегда есть стоп'));
  assert.ok(html.includes('Тейков от 1 до 3'));
  assert.ok(html.includes('не размер прибыли'));
  assert.ok(html.includes('17:25 UTC+7'));
  assert.ok(html.includes('Скопировать уровни'));
  assert.ok(html.includes('Пример расчёта, не обещание'));
  assert.ok(html.includes('Открыть эту сделку на BingX'));
  assert.ok(html.includes('https://bingx.com/ru/invite/NK5IC2JRR'));
  assert.ok(html.includes('NK5IC2JRR'));
  const rows = TP.ladder(seed[0]).map(r => r.role);
  assert.deepStrictEqual(rows, ['stop', 'entry', 'tp', 'tp']);
});

t('статистика считает и плюс, и минус только у закрытых', () => {
  const mixed = [
    { status: 'closed', result: 'win', pair: 'AAA', closedAt: '2026-12-01T00:00:00Z' },
    { status: 'closed', result: 'loss', pair: 'BBB', closedAt: '2026-12-02T00:00:00Z' },
    { status: 'closed', result: 'loss', pair: 'CCC', closedAt: '2026-12-03T00:00:00Z' },
    { status: 'closed', result: 'breakeven', pair: 'DDD', closedAt: '2026-12-04T00:00:00Z' },
    { status: 'closed', result: null, pair: 'EEE', closedAt: '2026-12-05T00:00:00Z' },
    { status: 'in_position', result: 'win', pair: 'FFF' },
    { status: 'waiting', result: 'win', pair: 'GGG' },
    { status: 'in position', pair: 'HHH' }
  ].map(TP.normalizeSignal);
  const stats = TP.computeStats(mixed);
  assert.strictEqual(stats.closed, 5);
  assert.strictEqual(stats.wins, 1);
  assert.strictEqual(stats.losses, 2);
  assert.strictEqual(stats.flat, 1);
  assert.strictEqual(stats.unmarked, 1);
  assert.strictEqual(TP.pickActive(mixed).length, 3);
  const history = TP.historyHtml(mixed);
  assert.ok(history.includes('Плюс'));
  assert.ok(history.includes('Минус'));
  assert.ok(history.includes('Ноль'));
  assert.ok(history.includes('Итог не указан'));
  assert.ok(!history.includes('FFF'));
  assert.ok(!history.includes('GGG'));
  assert.ok(!history.includes('HHH'));
  const closedPairs = TP.pickClosed(mixed).map(s => s.pair);
  assert.deepStrictEqual(closedPairs, ['EEE', 'DDD', 'CCC', 'BBB', 'AAA']);
});

t('пустой список показывает спокойное пустое состояние', () => {
  assert.ok(TP.currentHtml([]).includes('Сейчас открытых сигналов нет'));
  assert.ok(TP.historyHtml([]).includes('Закрытых сигналов пока нет'));
});

t('лестница лонга идёт сверху вниз по цене', () => {
  const s = TP.normalizeSignal({
    direction: 'LONG', entry: 100, stop: 95,
    takeProfits: [{ price: 110, closePercent: 50 }, { price: 120, closePercent: 50 }],
    status: 'waiting'
  });
  assert.deepStrictEqual(TP.ladder(s).map(r => r.price), [120, 110, 100, 95]);
});

t('ссылки и адреса оплаты совпадают со старой страницей, закрытого инвайта нет', () => {
  const v2 = path.join(__dirname, '../technoprince/v2');
  const v1 = path.join(__dirname, '../technoprince/index.html');
  const html = fs.readFileSync(path.join(v2, 'index.html'), 'utf8');
  const v1html = fs.readFileSync(v1, 'utf8');
  const json = fs.readFileSync(path.join(v2, 'signals.json'), 'utf8');
  const stale = [
    'The_Crypto_Tech_Prince',
    'https://bingxdao.com/invite/NK5IC2',
    'PULSECRYPTO',
    'partner.bybit.com',
    'TXWWi322Z5Ghs6NXdBLwhbmbYw7z12coQ3',
    '0xcf738b46e3308f64c9b481ca968be03164e9b5bf',
    'APEX',
    'binary'
  ];
  function walk(dir) {
    for (const file of fs.readdirSync(dir)) {
      const full = path.join(dir, file);
      if (fs.statSync(full).isDirectory()) { walk(full); continue; }
      if (!/\.(html|js|css|json|svg)$/i.test(file)) continue;
      const text = fs.readFileSync(full, 'utf8');
      assert.ok(!/t\.me\/\+NZG/i.test(text), file + ' содержит закрытый инвайт');
      assert.ok(!/\+NZG/i.test(text), file);
      for (const item of stale) {
        assert.ok(!text.includes(item), full + ' содержит устаревшее: ' + item);
      }
    }
  }
  walk(path.join(__dirname, '../technoprince'));
  for (const page of [html, v1html]) {
    assert.ok(page.includes('NK5IC2JRR'));
    assert.ok(page.includes('https://bingx.com/ru/invite/NK5IC2JRR'));
    assert.ok(page.includes('https://t.me/technoprinceofficial'));
    assert.ok(page.includes('@technoprinceofficial'));
    assert.ok(page.includes('https://t.me/+OuZDsoYFso5mYzAy'));
    assert.ok(page.includes('https://t.me/BingXService_bot?start=gj1_SgAAAAAAAAR4AAAAAAAAAZ0AAAAAAAAAAGKppNi-xeAb'));
    assert.ok(page.includes('TRiSUEJWRwXxAhU7RsJh16isAbkPqx3orZ'));
    assert.ok(page.includes('0x1f4fcbe85649753c32f5d35caad81aa602d9ff8e'));
    assert.ok(page.includes('F3rqdQ6a5ViZGUocMAiHDACHXXKAKjNEH857tqVoVppm'));
    assert.ok(page.includes('USDT · TRC20 (Tron)'));
    assert.ok(page.includes('USDT · BEP20 (BNB Chain)'));
    assert.ok(page.includes('USDT · SOL (Solana)'));
    assert.ok(page.includes('59 USDT'));
    assert.ok(page.includes('79 USDT'));
    assert.ok(page.includes('199 USDT'));
    assert.ok(page.includes('237 USDT'));
    assert.ok(page.includes('599 USDT'));
    assert.ok(page.includes('799 USDT'));
    assert.ok(page.includes('−20%') || page.includes('-20%'));
    assert.ok(!page.includes('$36'));
    assert.ok(!page.includes('$400'));
    assert.ok(!page.includes('USDT · ERC20'));
    assert.ok(!page.includes('USDC · ERC20'));
  }
  assert.strictEqual((json.match(/"id":/g) || []).length, 1);
});

t('журнал считает факты из файла и не рисует котировку', () => {
  const j = TP.journalReadout(seed);
  assert.strictEqual(j.active, '0');
  assert.strictEqual(j.closed, '1');
  assert.strictEqual(j.losses, '1');
  assert.ok(j.last.includes('BTC/USDT'));
  assert.ok(j.last.includes('19:33 UTC+7'));
  assert.ok(j.last.includes('−6,41 USDT'));
});

t('пример на марже считает стоп и каждый тейк, с примерной комиссией', () => {
  const ex = TP.tradeExample(seed[0], 100);
  assert.strictEqual(ex.leverage, 5);
  assert.strictEqual(ex.notional, 500);
  assert.ok(ex.stop.net < 0);
  assert.strictEqual(ex.tps.length, 2);
  assert.ok(ex.tps[0].net > 0 && ex.tps[1].net > 0);
  const expectedStop = 500 * (45300 - 45850) / 45300 - 500 * 0.001;
  assert.ok(Math.abs(ex.stop.net - expectedStop) < 1e-9);
  assert.ok(Math.abs(ex.bothNet - (ex.tps[0].net + ex.tps[1].net)) < 1e-9);
  const twice = TP.tradeExample(seed[0], 200);
  assert.ok(Math.abs(twice.stop.net - ex.stop.net * 2) < 1e-9);
});

t('несколько активных сигналов дают отдельную карточку каждому, закрытый показывает итог', () => {
  const extra = [
    TP.normalizeSignal(Object.assign({}, data.signals[0], { status: 'in_position', result: null, closedAt: null })),
    TP.normalizeSignal({ id: '2', pair: 'ETH/USDT', direction: 'LONG', entry: 2000, stop: 1900, takeProfits: [{ price: 2200, closePercent: 100 }], leverage: '3x isolated', status: 'waiting' }),
    TP.normalizeSignal({ id: '3', pair: 'SOL/USDT', direction: 'SHORT', entry: 140, stop: 148, takeProfits: [{ price: 120, closePercent: 100 }], leverage: '5x isolated', status: 'in_position' }),
    TP.normalizeSignal({ id: '4', pair: 'XRP/USDT', direction: 'LONG', entry: 0.5, stop: 0.45, takeProfits: [{ price: 0.6, closePercent: 100 }], leverage: '2x isolated', status: 'closed', result: 'loss', resultNote: 'Стоп' })
  ];
  const html = TP.currentHtml(extra);
  assert.strictEqual(TP.pickActive(extra).length, 3);
  assert.strictEqual((html.match(/Открыть эту сделку на BingX/g) || []).length, 3);
  assert.strictEqual((html.match(/data-calc="/g) || []).length, 3);
  assert.ok(!html.includes('XRP/USDT'));
  const history = TP.historyHtml(extra);
  assert.ok(history.includes('Фактический итог'));
  assert.ok(history.includes('Минус'));
  assert.ok(history.includes('Стоп'));
});

t('публичный журнал на 21 декабря 2026: 3 в работе без монет, 8 закрытых исходов в %', () => {
  const feed = JSON.parse(fs.readFileSync(path.join(__dirname, '../technoprince/v2/data/signal.json'), 'utf8'));
  assert.strictEqual(feed.updated_at, '2026-12-21T10:21:00+07:00');
  assert.strictEqual(feed.hypotheses, 36);
  assert.strictEqual(feed.assets_watched, 40);
  const open = feed.trades.filter(t => t.status === 'in_trade' || t.status === 'orders_placed');
  const closed = feed.trades.filter(t => t.status === 'closed');
  assert.strictEqual(open.length, 3);
  assert.strictEqual(closed.length, 8);
  assert.strictEqual(closed.filter(t => t.result === 'win').length, 1);
  assert.strictEqual(closed.filter(t => t.result === 'loss').length, 7);
  open.forEach(t => {
    assert.strictEqual(t.coin, undefined);
    assert.strictEqual(t.entry, undefined);
    assert.strictEqual(t.stop, undefined);
    assert.strictEqual(t.exit, undefined);
  });
  const htmlOpen = TP.aiStatusHtml({ trades: feed.trades });
  assert.ok(htmlOpen.includes('3 активные позиции'));
  assert.ok(htmlOpen.includes('ИИ в сделке'));
  assert.ok(htmlOpen.includes('закрытом VIP'));
  assert.ok(!htmlOpen.includes('ETH'));
  assert.ok(!htmlOpen.includes('SOL'));
  assert.ok(!htmlOpen.includes('BTC'));
  const htmlClosed = TP.aiHistoryHtml({ trades: feed.trades });
  assert.deepStrictEqual(TP.aiClosed(feed.trades).map(t => t.id), ['T-008', 'T-011', 'T-009', 'T-006', 'T-005', 'T-004', 'T-003', 'T-001']);
  assert.ok(htmlClosed.includes('Плюс · +39,82%'));
  assert.ok(htmlClosed.includes('Минус · −14,65%'));
  assert.ok(htmlClosed.includes('Минус · −0,70%'));
  assert.ok(htmlClosed.includes('Минус · −11,32%'));
  assert.ok(htmlClosed.includes('Минус · −0,62%'));
  assert.ok(htmlClosed.includes('Минус · −16,05%'));
  assert.ok(htmlClosed.includes('Минус · −9,96%'));
  assert.ok(htmlClosed.includes('Минус · −6,43%'));
  assert.ok(!htmlClosed.includes('USDT'));
  assert.ok(!/\$/.test(htmlClosed));
  assert.strictEqual(TP.aiLiveText({ trades: feed.trades }), 'ИИ в сделке: 3 активные позиции.');
});

console.log(passed + ' tests passed');
