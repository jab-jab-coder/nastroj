// Generator przykładowego użytkownika (dane-testowe/generuj.mjs): działa, obejmuje każdy klucz danych
// i daje kopię, którą aplikacja importuje w całości.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { boot, storageFromExport, EXPORT_FIELDS, ROOT } from './harness.mjs';

const KONIEC = '2026-10-15';
let dir, raw, data;
const generate = out => execFileSync(process.execPath, [path.join(ROOT, 'tests/dane-testowe/generuj.mjs'), `--koniec=${KONIEC}`, `--out=${out}`]);

describe('dane przykładowego użytkownika', () => {
  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nastroj-dane-'));
    generate(dir);
    raw = fs.readFileSync(path.join(dir, 'dane-testowe.json'), 'utf8');
    data = JSON.parse(raw);
  });
  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  test('każda sekcja kopii ma dane, a strona wczytująca zna każdy klucz', () => {
    const html = fs.readFileSync(path.join(dir, 'dane-testowe.html'), 'utf8');
    for (const [f, key] of Object.entries(EXPORT_FIELDS)) {
      assert.ok(Object.keys(data[f] ?? {}).length, `generator nie wypełnia sekcji „${f}”`);
      assert.ok(html.includes(`"${f}":"${key}"`), `dane-testowe.html nie wczytuje ${key}`);
    }
  });

  test('waga: moduł włączony, realistyczne pomiary, także dni bez pomiaru', () => {
    const days = Object.keys(data.measurelog);
    assert.equal(data.settings.weight.on, true);
    assert.ok(days.length > 25 && days.length < 61, `dni z pomiarem: ${days.length}`);
    for (const k of days) {
      assert.ok(k <= KONIEC);
      assert.equal(data.measurelog[k].length, 1);
      const { p, v } = data.measurelog[k][0];
      assert.ok(p === 'waga' && v > 76 && v < 81, `${k}: ${v}`);
    }
  });

  test('import odtwarza wszystkie sekcje (poza ustawieniami)', async () => {
    const app = boot();
    await app.importJson(raw);
    for (const [f, key] of Object.entries(EXPORT_FIELDS)) if (f !== 'settings') assert.deepEqual(app.stored(key), data[f], f);
  });

  test('po wczytaniu strony z danymi waga jest na Dziś i w Miesiącu', () => {
    const app = boot({ storage: storageFromExport(data), now: `${KONIEC}T23:00:00` });
    assert.match(app.call('weightTodayAt', KONIEC, 'bottom'), /kg/);
    assert.match(app.call('weightChartCard', Object.keys(data.measurelog).slice(-14), 'month'), /<polyline/);
  });

  test('dane są powtarzalne', () => {
    generate(dir);
    assert.equal(fs.readFileSync(path.join(dir, 'dane-testowe.json'), 'utf8'), raw);
  });
});
