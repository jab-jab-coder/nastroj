// Moduł Waga (waga.js): wpis, poprawka, usunięcie, walidacja, ustawienia, wyciąg, import.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { boot, plain, TODAY, YESTERDAY, TOMORROW, dayKey } from './harness.mjs';

const KEY = 'nastroj.measurelog.v1', SET = 'nastroj.settings.v1';
const ON = { onboarded: true, weight: { on: true } };
const start = (log, weight = {}) => boot({ storage: { [SET]: { ...ON, weight: { on: true, ...weight } }, ...(log ? { [KEY]: log } : {}) } });
const entry = (v, id = 'w1') => [{ id, p: 'waga', t: 1792476420000, v }];
async function save(app, k, v, time = '08:00') {
  await app.click('w-open', { k });
  app.dom({ '#w-val': v, '#w-time': time });
  await app.click('w-save');
}

describe('waga: wpisy', () => {
  test('zapis z przecinkiem trafia do pamięci i przeżywa restart', async () => {
    const app = start();
    await save(app, TODAY, '70,46', '07:30');
    const [e] = app.stored(KEY)[TODAY];
    assert.equal(e.v, 70.5);
    assert.equal(e.p, 'waga');
    assert.equal(e.t, new Date(`${TODAY}T07:30:00`).getTime());
    assert.equal(app.reload().call('weightAt', TODAY).v, 70.5);
  });

  test('drugi zapis tego samego dnia poprawia wpis, nie tworzy duplikatu', async () => {
    const app = start({ [TODAY]: entry(70) });
    await save(app, TODAY, '71');
    assert.equal(app.stored(KEY)[TODAY].length, 1);
    assert.deepEqual([app.stored(KEY)[TODAY][0].id, app.stored(KEY)[TODAY][0].v], ['w1', 71]);
  });

  test('wpis do poprzedniego dnia', async () => {
    const app = start();
    await save(app, YESTERDAY, '69.8');
    assert.deepEqual(Object.keys(app.stored(KEY)), [YESTERDAY]);
  });

  test('godzina po północy, przed początkiem doby, należy do następnego dnia kalendarzowego', () => {
    const app = start();
    assert.equal(dayKey(app.call('weightTs', TODAY, '00:30')), app.run('dayStartMin()') > 30 ? TOMORROW : TODAY);
    assert.equal(dayKey(app.call('weightTs', TODAY, '12:00')), TODAY);
  });

  test('puste pole, tekst i literówki nie są zapisywane', async () => {
    const app = start();
    for (const v of ['', 'abc', '0', '-70', '7', '705']) await save(app, TODAY, v);
    assert.equal(app.raw(KEY), null);
    assert.match(app.toasts.at(-1), /kilogramach/);
    await save(app, TODAY, '70', '');
    assert.equal(app.raw(KEY), null);
  });

  test('usunięcie wpisu usuwa pusty dzień', async () => {
    const app = start({ [TODAY]: entry(70), [YESTERDAY]: entry(71, 'w2') });
    await app.click('w-open', { k: TODAY });
    await app.click('w-del');
    assert.deepEqual(Object.keys(app.stored(KEY)), [YESTERDAY]);
  });

  test('pełna pamięć: komunikat o błędzie, bez „Zapisano”', async () => {
    const app = boot({ storage: { [SET]: ON }, quota: 1 });
    await save(app, TODAY, '70');
    assert.ok(app.toasts.includes('Nie udało się zapisać danych'));
    assert.ok(!app.toasts.includes('Zapisano'));
  });

  test('uszkodzone dane nie blokują startu', () => {
    for (const bad of ['{zle', '[]', '"x"']) assert.equal(start(bad).call('weightAt', TODAY), null);
  });
});

describe('waga: ustawienia i widoki', () => {
  test('domyślnie wyłączona; przełączniki zapisują się w ustawieniach', async () => {
    const app = boot({ storage: { [SET]: { onboarded: true } } });
    assert.equal(app.call('weightOn'), false);
    await app.change({ id: 'w-on', checked: true });
    await app.change({ id: 'w-last', checked: false });
    await app.change({ id: 'w-share', checked: true });
    assert.deepEqual(app.stored(SET).weight, { on: true, last: false, share: true, pos: 'bottom' });
  });

  test('miejsce karty: domyślnie na dole, wybór „na górze” zapisuje się i przeżywa restart', async () => {
    const app = start();
    assert.equal(app.call('weightTodayAt', TODAY, 'top'), '');
    assert.match(app.call('weightTodayAt', TODAY, 'bottom'), /Waga/);
    await app.click('w-pos', { v: 'top' });
    assert.equal(app.stored(SET).weight.pos, 'top');
    const again = app.reload();
    assert.match(again.call('weightTodayAt', TODAY, 'top'), /Waga/);
    assert.equal(again.call('weightTodayAt', TODAY, 'bottom'), '');
  });

  test('podpowiedzi: wartości −0,2 / +0,2 / bez zmian względem wcześniejszego pomiaru; bez pomiaru ich nie ma', async () => {
    const hints = async (log) => {
      const app = start(log), sheet = { innerHTML: '' };
      app.dom({ '#sheet': sheet });
      app.run("openSheet = html => { globalThis.__sheet = html; }");
      await app.click('w-open', { k: TODAY });
      return [...app.run('__sheet').matchAll(/data-for="w-val" data-v="([^"]+)"/g)].map(m => m[1]);
    };
    assert.deepEqual(await hints(), []);
    assert.deepEqual(await hints({ [YESTERDAY]: entry(70.5) }), ['70,3', '70,7', '70,5']);
    assert.deepEqual(await hints({ [YESTERDAY]: entry(70.5), [TODAY]: entry(75, 'w2') }), ['70,3', '70,7', '70,5']);
  });

  test('dotknięcie podpowiedzi wypełnia pole, ale jeszcze nie zapisuje', async () => {
    const app = start({ [YESTERDAY]: entry(70.5) });
    await app.click('w-open', { k: TODAY });
    app.dom({ '#w-val': '', '#w-time': '00:10' });
    await app.click('w-fill', { for: 'w-val', v: '70,3' });
    await app.click('w-fill', { for: 'w-time', v: '07:00' });
    assert.equal(app.stored(KEY)[TODAY], undefined);
    await app.click('w-save');
    assert.equal(app.stored(KEY)[TODAY][0].v, 70.3);
    assert.equal(app.stored(KEY)[TODAY][0].t, new Date(`${TODAY}T07:00:00`).getTime());
  });

  test('zapisana waga jest w tytule karty; ukryty wynik nie pojawia się na Dziś', () => {
    const log = { [YESTERDAY]: entry(70.5) };
    assert.match(start(log).call('weightTodayHtml', TODAY), /70,5 kg/);
    assert.match(start(log).call('weightTodayHtml', YESTERDAY), /Waga: 70,5 kg<\/b>/);
    for (const k of [TODAY, YESTERDAY]) assert.doesNotMatch(start(log, { last: false }).call('weightTodayHtml', k), /70,5/);
  });

  test('zakres osi ma co najmniej 4 kg i obejmuje dane', () => {
    const app = start();
    for (const vals of [[70], [70.1, 70.3], [64.9, 81.2]]) {
      const { lo, hi } = app.call('weightRange', vals);
      assert.ok(hi - lo >= 4 && lo < Math.min(...vals) && hi > Math.max(...vals), `${vals}: ${lo}–${hi}`);
    }
  });

  test('wykres pojawia się tylko w okresie z pomiarami', async () => {
    const app = start({ [YESTERDAY]: entry(71), [TODAY]: entry(70, 'w2') });
    assert.match(app.call('weightChartCard', [YESTERDAY, TODAY], 'week'), /<polyline/);
    assert.equal(app.call('weightChartCard', ['2026-01-01'], 'week'), '');
    await app.click('w-pick', { scope: 'week', day: TODAY });
    assert.match(app.call('weightChartCard', [YESTERDAY, TODAY], 'week'), /70,0 kg/);
  });

  test('wyciąg i CSV zawierają wagę tylko po zaznaczeniu', async () => {
    for (const share of [false, true]) {
      const app = start({ [TODAY]: entry(70.5) }, { share });
      app.run(`entries['${TODAY}'] = { morning: { v: 5, t: 1 } }; eui.stmt = startOfMonth(new Date()); statementCsv()`);
      assert.equal(/waga_kg/.test(app.downloads.at(-1).content), share);
      assert.equal(/;70,5/.test(app.downloads.at(-1).content), share);
      assert.equal(/70,5 kg/.test(app.run('weightStatementHtml(startOfMonth(new Date()))')), share);
    }
  });
});

describe('waga: import', () => {
  test('dopisuje brakujące dni, nie nadpisuje istniejących, odrzuca śmieci', async () => {
    const app = start({ [TODAY]: entry(70, 'moj') });
    await app.importJson({ entries: {}, measurelog: {
      [TODAY]: entry(99, 'obcy'), [YESTERDAY]: entry(71, 'nowy'),
      '2026-10-01': [{ id: 'x', p: 'waga', t: 1, v: '<b>' }, { id: 'y', p: 'inne', t: 1, v: 70 }, null], 'zly-klucz': entry(70),
    } });
    assert.deepEqual(app.stored(KEY), { [TODAY]: entry(70, 'moj'), [YESTERDAY]: entry(71, 'nowy') });
  });

  test('kopia bez wagi niczego nie zmienia', async () => {
    const app = start({ [TODAY]: entry(70) });
    const raw = app.raw(KEY);
    await app.importJson({ entries: {} });
    assert.equal(app.raw(KEY), raw);
  });
});

// Wyrenderowany HTML widoku (atrapa DOM zapamiętuje innerHTML)
function view(app, sel, code) {
  app.dom({ [sel]: { innerHTML: '' } });
  app.run(code);
  return app.run(`$('${sel}').innerHTML`);
}
const today = app => view(app, '#view-today', 'renderToday()');

describe('waga: na ekranach aplikacji', () => {
  test('Dziś: brak karty przy wyłączonym module, a dane zostają', async () => {
    const app = start({ [TODAY]: entry(70.5) });
    assert.match(today(app), /Waga: 70,5 kg/);
    await app.change({ id: 'w-on', checked: false });
    assert.doesNotMatch(today(app), /Waga/);
    assert.deepEqual(app.stored(KEY), { [TODAY]: entry(70.5) });
  });

  test('Dziś: karta nad albo pod osią doby, zawsze jedna, niezależnie od godziny pomiaru', () => {
    for (const pos of ['top', 'bottom', undefined, 'cos-dziwnego']) for (const h of [0, 7, 23]) {
      const html = today(start({ [TODAY]: [{ id: 'w1', p: 'waga', t: new Date(2026, 9, 23, h).getTime(), v: 70 }] }, { pos }));
      assert.equal(html.split('aria-label="Waga"').length, 2, `${pos} ${h}:00`);
      assert.equal(html.indexOf('aria-label="Waga"') < html.indexOf('class="tl"'), pos === 'top', `${pos} ${h}:00`);
    }
  });

  test('Dziś: dzień bez pomiaru pokazuje ostatni wcześniejszy, nigdy późniejszy', () => {
    const app = start({ [YESTERDAY]: entry(71), [TODAY]: entry(70, 'w2') });
    app.run(`delete measurelog['${TODAY}']`);
    assert.match(today(app), /ostatnio 71,0 kg/);
    app.run(`ui.day = addDays(parseKey('${YESTERDAY}'), -1)`);
    assert.match(today(app), /dotknij, żeby wpisać/);
  });

  test('Tydzień i Miesiąc: wykres tylko przy włączonym module', () => {
    for (const on of [true, false]) {
      const app = start({ [TODAY]: entry(70.5) }, { on });
      assert.equal(/weight-chart/.test(view(app, '#view-week', 'renderWeek()')), on);
      assert.equal(/weight-chart/.test(view(app, '#view-month', 'renderMonth()')), on);
    }
  });

  test('wykres miesiąca: punkt na każdy pomiar, podpisy dni, dni przyszłe nieklikalne', () => {
    const app = start({ '2026-10-01': entry(71), '2026-10-10': entry(70, 'w2'), [TODAY]: entry(70.5, 'w3') });
    const keys = Array.from({ length: 31 }, (_, i) => `2026-10-${String(i + 1).padStart(2, '0')}`);
    const html = app.call('weightChartCard', keys, 'month');
    assert.equal(html.match(/<circle/g).length, 3);
    assert.equal(html.match(/data-act="w-pick"/g).length, 23);
    assert.match(html, />30<\/text>/);
    assert.match(html, /Pierwszy pomiar: <b>71,0<\/b> · ostatni: <b>70,5<\/b> · pomiarów: 3/);
    assert.doesNotMatch(html, /NaN|undefined/);
  });

  test('ponowne dotknięcie dnia na wykresie zwija szczegóły; dzień bez pomiaru ma opis', async () => {
    const app = start({ [TODAY]: entry(70.5) });
    const card = () => app.call('weightChartCard', [YESTERDAY, TODAY], 'week');
    await app.click('w-pick', { scope: 'week', day: YESTERDAY });
    assert.match(card(), /Brak pomiaru tego dnia/);
    await app.click('w-pick', { scope: 'week', day: YESTERDAY });
    assert.match(card(), /Dotknij dnia/);
  });

  test('Ustawienia: opcje widoczne dopiero po włączeniu, liczba pomiarów w sekcji Dane', () => {
    const off = view(start(null, { on: false }), '#view-settings', 'renderSettings()');
    assert.match(off, /id="w-on"/);
    assert.doesNotMatch(off, /id="w-last"|w-pos|pomiary wagi/);
    const on = view(start({ [TODAY]: entry(70) }), '#view-settings', 'renderSettings()');
    assert.match(on, /id="w-last"[\s\S]*id="w-share"/);
    assert.match(on, /data-act="w-pos" data-v="bottom" role="radio" aria-checked="true"/);
    assert.match(on, /pomiary wagi: 1/);
  });

  test('przełączniki wagi nie ruszają innych ustawień', async () => {
    const app = boot({ storage: { [SET]: { onboarded: true, carry: 0.75, dayStart: '05:00' } } });
    await app.change({ id: 'w-on', checked: true });
    assert.equal(app.stored(SET).carry, 0.75);
    assert.equal(app.stored(SET).dayStart, '05:00');
  });
});

describe('waga: okienko wpisu', () => {
  async function sheet(app, k) {
    app.run('openSheet = html => { globalThis.__sheet = html; }');
    await app.click('w-open', { k });
    return app.run('__sheet');
  }
  test('nowy wpis: puste pole, dwie godziny do wyboru, bez „Usuń”', async () => {
    const html = await sheet(start(), TODAY);
    assert.match(html, /id="w-val"[^>]*value=""/);
    assert.deepEqual([...html.matchAll(/data-for="w-time" data-v="([^"]+)"/g)].map(m => m[1]), ['07:00', '11:00']);
    assert.match(html, /id="w-time" value="12:00"/);
    assert.doesNotMatch(html, /w-del/);
  });
  test('poprawka: zapisana wartość i godzina, „Usuń wpis”', async () => {
    const html = await sheet(start({ [TODAY]: [{ id: 'w1', p: 'waga', t: new Date(2026, 9, 23, 6, 45).getTime(), v: 70.5 }] }), TODAY);
    assert.match(html, /id="w-val"[^>]*value="70,5"/);
    assert.match(html, /id="w-time" value="06:45"/);
    assert.match(html, /w-del/);
  });
  test('podpowiedzi nie wychodzą poza dopuszczalny zakres', async () => {
    const html = await sheet(start({ [YESTERDAY]: entry(400) }), TODAY);
    assert.deepEqual([...html.matchAll(/data-for="w-val" data-v="([^"]+)"/g)].map(m => m[1]), ['399,8', '400,0']);
  });
  test('zakres: 20 i 400 kg przechodzą, tuż poza nie', async () => {
    for (const [v, ok] of [['20', true], ['400', true], ['19,9', false], ['400,1', false]]) {
      const app = start();
      await save(app, TODAY, v);
      assert.equal(app.raw(KEY) !== null, ok, v);
    }
  });
  test('przesunięty początek doby: 02:00 zapisuje się pod oglądanym dniem z datą kalendarzową następnego', async () => {
    const app = boot({ storage: { [SET]: { ...ON, dayStart: '05:00' } } });
    await save(app, YESTERDAY, '70', '02:00');
    assert.deepEqual(Object.keys(app.stored(KEY)), [YESTERDAY]);
    assert.equal(app.stored(KEY)[YESTERDAY][0].t, new Date(`${TODAY}T02:00:00`).getTime());
  });
});

describe('waga: zgodność danych', () => {
  test('eksport i import na drugim telefonie odtwarzają pomiary 1:1', async () => {
    const app = start({ [YESTERDAY]: entry(71), [TODAY]: entry(70.5, 'w2') });
    await app.click('export');
    const other = boot();
    await other.importJson(app.downloads.at(-1).content);
    assert.deepEqual(other.stored(KEY), app.stored(KEY));
    await other.importJson(app.downloads.at(-1).content);   // drugi raz: bez duplikatów
    assert.deepEqual(other.stored(KEY), app.stored(KEY));
  });

  test('pomiar innego rodzaju w tym samym dniu przetrwa zapis i usunięcie wagi', async () => {
    const inny = { id: 'c1', p: 'cisnienie', t: 1, v: 120 };
    const app = start({ [TODAY]: [inny] });
    await save(app, TODAY, '70');
    assert.equal(app.stored(KEY)[TODAY].length, 2);
    await app.click('w-open', { k: TODAY });
    await app.click('w-del');
    assert.deepEqual(app.stored(KEY)[TODAY], [inny]);
  });

  test('wyłączony moduł: wagi nie ma w wyciągu mimo wcześniejszej zgody', () => {
    const app = start({ [TODAY]: entry(70.5) }, { on: false, share: true });
    assert.equal(plain(app.call('weightShared')), false);
  });
});
