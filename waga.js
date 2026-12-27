/* =========================================================
   Moduł „Waga”: jeden pomiar dziennie, wykres w Tygodniu i Miesiącu.
   Ładowany po leki.js, przed app.js (wspólny zakres globalny).
   Korzysta z: $, esc, dkey, parseKey, addDays, minutesOf, dayStartMin, fmt, hhmm, store, load, toast,
   settings, ui, rerender, renderSettings (app.js), uid, openSheet, closeSheet, todayKey (energy.js),
   parseNum, isKey (leki.js).

   Domyślnie wyłączony. Celowo bez celu, BMI, ocen i kolorów „dobrze/źle” — sama liczba i linia.

   Dane (localStorage):
   nastroj.measurelog.v1 { 'YYYY-MM-DD': [{ id, p: 'waga', t, v }] }
                          p = rodzaj pomiaru (na razie tylko 'waga'; format pozwala dodać kolejne),
                          t = godzina pomiaru (ms), v = wartość w kg; jeden wpis na (dzień, rodzaj).
   settings.weight       { on, last, share, pos }: moduł włączony · ostatni wynik na Dziś · waga w wyciągu ·
                          karta nad osią doby ('top') albo pod nią ('bottom'), niezależnie od godziny pomiaru
   ========================================================= */
const KEY_MEASURELOG = 'nastroj.measurelog.v1';
const WEIGHT = 'waga';
const WEIGHT_MIN = 20, WEIGHT_MAX = 400;   // tylko ochrona przed literówką
const WEIGHT_SPAN = 4;                     // najmniejszy zakres osi (kg), żeby zwykłe wahania nie wyglądały na skoki
const WEIGHT_COLOR = '#7b5cd6';
const WEIGHT_DEFAULTS = { on: false, last: true, share: false, pos: 'bottom' };
const WEIGHT_STEP = 0.2;                   // podpowiedzi w arkuszu: ostatni pomiar ± tyle kg
const WEIGHT_TIMES = ['07:00', '11:00'];   // podpowiedzi godziny

let measurelog = {};
const wui = { k: null, sel: { week: null, month: null } };   // k — dzień edytowany w arkuszu

function weightInit() {
  measurelog = load(KEY_MEASURELOG, {});
  if (!measurelog || typeof measurelog !== 'object' || Array.isArray(measurelog)) measurelog = {};
  settings.weight = { ...WEIGHT_DEFAULTS, ...(settings.weight || {}) };
}
const saveMeasurelog = () => store(KEY_MEASURELOG, measurelog);
const weightOn = () => !!settings.weight?.on;

const weightAt = k => (measurelog[k] || []).find(x => x.p === WEIGHT) || null;
const weightKeys = () => Object.keys(measurelog).filter(weightAt).sort();
const weightValid = v => Number.isFinite(v) && v >= WEIGHT_MIN && v <= WEIGHT_MAX;
const kg = v => (Math.round(v * 10) / 10).toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Ostatni pomiar z dnia ≤ k
function weightLast(k) {
  const day = weightKeys().filter(x => x <= k).at(-1);
  return day ? { k: day, ...weightAt(day) } : null;
}
function weightPut(k, v, t) {
  const cur = weightAt(k);
  const val = Math.round(v * 10) / 10;
  if (cur) { cur.v = val; cur.t = t; } else (measurelog[k] ||= []).push({ id: uid(), p: WEIGHT, t, v: val });
  return saveMeasurelog();
}
function weightDel(k) {
  const rest = (measurelog[k] || []).filter(x => x.p !== WEIGHT);
  if (rest.length) measurelog[k] = rest; else delete measurelog[k];
  return saveMeasurelog();
}
// Godzina wpisana dla dnia k; przed początkiem doby = już następny dzień kalendarzowy (jak na Dziś)
function weightTs(k, time) {
  const d = addDays(parseKey(k), minutesOf(time) < dayStartMin() ? 1 : 0);
  const [h, m] = time.split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

/* ---------- karta na Dziś i arkusz wpisu ---------- */
// Karta na Dziś tylko w wybranym miejscu ('top' | 'bottom')
const weightTodayAt = (k, pos) => (weightOn() && (settings.weight.pos === 'top' ? 'top' : 'bottom') === pos ? weightTodayHtml(k) : '');

function weightTodayHtml(k) {
  const e = weightAt(k), last = e ? null : weightLast(k), show = settings.weight.last;
  const info = e ? `✓ ${hhmm(e.t)}${show ? ` · ${kg(e.v)} kg` : ' · zapisano'}`
    : last && show ? `ostatnio ${kg(last.v)} kg · ${fmt(parseKey(last.k), { day: 'numeric', month: 'short' })}`
      : 'dotknij, żeby wpisać';
  return `
    <section class="card weight${e ? ' done' : ''}" aria-label="Waga">
      <button class="mname" data-act="w-open" data-k="${k}"><b>⚖️ Waga</b><small>${esc(info)}</small></button>
      <button class="mcheck${e ? ' done' : ''}" style="--mc:${WEIGHT_COLOR}" data-act="w-open" data-k="${k}" aria-label="${e ? 'Popraw wagę' : 'Wpisz wagę'}">${e ? '✓' : '＋'}</button>
    </section>`;
}

function openWeightSheet(k) {
  wui.k = k;
  const e = weightAt(k), last = weightLast(k);
  const prev = weightLast(dkey(addDays(parseKey(k), -1)));   // podpowiedzi liczone od pomiaru sprzed tego dnia
  const hints = prev ? [-WEIGHT_STEP, WEIGHT_STEP].map(d => [d, prev.v + d]).filter(([, v]) => weightValid(v)) : [];
  const time = hhmm(e ? e.t : k === todayKey() ? Date.now() : parseKey(k).setHours(8, 0, 0, 0));
  openSheet(`
    <div class="sheet-head"><h2>⚖️ Waga</h2><button class="x" data-act="sheet-close" aria-label="Zamknij">×</button></div>
    <p class="note" style="margin-top:0">${esc(fmt(parseKey(k), { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
    <div class="card">
      <div class="numrow w-val"><label for="w-val">Waga (kg)</label>
        <span class="w-hints">${hints.map(([d, v]) => `<button type="button" class="chip" data-act="w-fill" data-for="w-val" data-v="${kg(v)}" aria-label="Ostatni pomiar ${d < 0 ? 'minus' : 'plus'} ${kg(WEIGHT_STEP)} kg">${d < 0 ? '−' : '+'}${kg(WEIGHT_STEP)}</button>`).join('')}</span>
        <input type="text" inputmode="decimal" id="w-val" autocomplete="off" value="${e ? kg(e.v) : ''}" placeholder="${last && settings.weight.last ? kg(last.v) : 'np. 70,5'}"></div>
      <div class="numrow w-time"><label for="w-time">Godzina</label>
        <span class="w-hints">${WEIGHT_TIMES.map(t => `<button type="button" class="chip" data-act="w-fill" data-for="w-time" data-v="${t}">${t.replace(/^0/, '')}</button>`).join('')}</span>
        <input type="time" id="w-time" value="${time}"></div>
    </div>
    <div class="stack">
      <button class="btn primary block" data-act="w-save">${e ? 'Zapisz zmiany' : 'Zapisz'}</button>
      ${e ? '<button class="btn ghost block" data-act="w-del">Usuń wpis</button>' : ''}
    </div>
  `);
  $('#w-val')?.focus();
}

/* ---------- wykres (Tydzień / Miesiąc) ---------- */
// Zakres osi: pełne kilogramy wokół danych, nie węższy niż WEIGHT_SPAN
function weightRange(vals) {
  let lo = Math.floor(Math.min(...vals) - 0.5), hi = Math.ceil(Math.max(...vals) + 0.5);
  while (hi - lo < WEIGHT_SPAN) { if ((hi - lo) % 2) hi++; else lo--; }
  return { lo, hi };
}

function weightChartSvg(keys, scope) {
  const WW = 360, H = 170, l = 38, r = 12, top = 14, bot = scope === 'week' ? 36 : 26;
  const iw = WW - l - r, ih = H - top - bot, colW = iw / keys.length, tk = todayKey();
  const pts = keys.map((k, i) => ({ k, i, e: weightAt(k) })).filter(p => p.e);
  const { lo, hi } = weightRange(pts.map(p => p.e.v));
  const x = i => l + colW * (i + 0.5), y = v => top + ih * (hi - v) / (hi - lo);
  let s = '';
  const step = Math.max(1, Math.ceil((hi - lo) / 4));
  for (let v = lo; v <= hi; v += step) {
    s += `<line class="grid" x1="${l}" x2="${WW - r}" y1="${y(v)}" y2="${y(v)}"/><text x="${l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  }
  keys.forEach((k, i) => {
    const d = parseKey(k), cls = k === tk ? 'today-lbl' : '';
    if (k <= tk) s += `<rect class="hit ${wui.sel[scope] === k ? 'sel' : ''}" x="${l + colW * i}" y="${top - 6}" width="${colW}" height="${ih + 12}" rx="${scope === 'week' ? 10 : 4}" data-act="w-pick" data-scope="${scope}" data-day="${k}"/>`;
    if (scope === 'week') {
      s += `<text class="${cls}" x="${x(i)}" y="${H - 18}" text-anchor="middle">${esc(fmt(d, { weekday: 'short' }).replace('.', ''))}</text>`
        + `<text class="${cls}" x="${x(i)}" y="${H - 4}" text-anchor="middle">${d.getDate()}</text>`;
    } else if (d.getDate() === 1 || d.getDate() % 5 === 0) {
      s += `<text class="${cls}" x="${x(i)}" y="${H - 8}" text-anchor="middle">${d.getDate()}</text>`;
    }
  });
  if (pts.length > 1) s += `<polyline points="${pts.map(p => `${x(p.i).toFixed(1)},${y(p.e.v).toFixed(1)}`).join(' ')}" fill="none" stroke="${WEIGHT_COLOR}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>`;
  for (const p of pts) s += `<circle cx="${x(p.i).toFixed(1)}" cy="${y(p.e.v).toFixed(1)}" r="${scope === 'week' ? 5 : 3.4}" fill="${WEIGHT_COLOR}" stroke="#fff" stroke-width="1.5" pointer-events="none"/>`;
  return `<svg class="chart" viewBox="0 0 ${WW} ${H}" role="img" aria-label="Wykres wagi w kilogramach">${s}</svg>`;
}

function weightDetail(k) {
  if (!k) return '<span class="muted">Dotknij dnia, aby zobaczyć pomiar.</span>';
  const e = weightAt(k);
  return `<b>${esc(fmt(parseKey(k), { weekday: 'long', day: 'numeric', month: 'long' }))}</b><div class="drow">${e ? `${hhmm(e.t)} → <b>${kg(e.v)} kg</b>` : 'Brak pomiaru tego dnia.'}</div>`;
}

function weightChartCard(keys, scope) {
  const used = keys.filter(weightAt);
  if (!used.length) return '';
  const a = weightAt(used[0]), b = weightAt(used.at(-1));
  return `
    <div class="card chart-card weight-chart">
      <h3>⚖️ Waga <small>kg</small></h3>
      ${weightChartSvg(keys, scope)}
      ${used.length > 1 ? `<p class="note">Pierwszy pomiar: <b>${kg(a.v)}</b> · ostatni: <b>${kg(b.v)}</b> · pomiarów: ${used.length}</p>` : ''}
      <div class="detail">${weightDetail(keys.includes(wui.sel[scope]) ? wui.sel[scope] : null)}</div>
    </div>`;
}

/* ---------- wyciąg (tylko po zaznaczeniu) ---------- */
const weightShared = () => weightOn() && !!settings.weight.share && weightKeys().length > 0;
function weightStatementHtml(first) {
  if (!weightShared()) return '';
  const used = weightKeys().filter(k => k.startsWith(dkey(first).slice(0, 7)));
  return used.length ? `<h3>Waga</h3><ul class="plain">${used.map(k => `<li>${parseKey(k).getDate()}. — <b>${kg(weightAt(k).v)} kg</b></li>`).join('')}</ul>` : '';
}

/* ---------- ustawienia ---------- */
function weightSettingsHtml() {
  const w = settings.weight;
  const row = (id, on, label, small) => `
      <div class="row">
        <label for="${id}">${label}<small>${small}</small></label>
        <span class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span></span></span>
      </div>`;
  return `
    <div class="card">
      <h3>⚖️ Waga</h3>
      ${row('w-on', w.on, 'Moduł Waga', 'Karta na ekranie Dziś i wykres w Tygodniu/Miesiącu')}
      ${w.on ? `<div class="def-block">
        <div class="def-title">Miejsce karty na Dziś<small>Stałe, niezależnie od godziny pomiaru</small></div>
        <div class="seg sm" role="radiogroup" aria-label="Miejsce karty Waga na Dziś">
          ${[['top', 'Na górze'], ['bottom', 'Na dole']].map(([v, t]) => { const on = (w.pos === 'top' ? 'top' : 'bottom') === v; return `<button class="chip ${on ? 'on' : ''}" data-act="w-pos" data-v="${v}" role="radio" aria-checked="${on}">${t}</button>`; }).join('')}
        </div>
      </div>` + row('w-last', w.last, 'Pokazuj wynik na Dziś', 'Po wyłączeniu liczbę widać tylko na wykresie i przy poprawianiu wpisu')
        + row('w-share', w.share, 'Waga w wyciągu', 'Domyślnie wyłączone — to dane wrażliwe') : ''}
    </div>`;
}

/* ---------- zdarzenia (wywoływane z app.js) ---------- */
function weightClick(act, el) {
  const d = el.dataset;
  switch (act) {
    case 'w-open': openWeightSheet(d.k); return true;
    case 'w-fill': { const f = $(`#${d.for}`); if (f) f.value = d.v; return true; }
    case 'w-pos': settings.weight.pos = d.v === 'top' ? 'top' : 'bottom'; store(KEY_SETTINGS, settings); renderSettings(); return true;
    case 'w-save': {
      const v = parseNum($('#w-val')?.value), time = $('#w-time')?.value;
      if (!weightValid(v)) { toast('Wpisz wagę w kilogramach, np. 70,5'); return true; }
      if (!time) { toast('Wpisz godzinę'); return true; }
      const ok = weightPut(wui.k, v, weightTs(wui.k, time));
      closeSheet(); rerender();
      if (ok) toast('Zapisano');
      return true;
    }
    case 'w-del': {
      const ok = weightDel(wui.k);
      closeSheet(); rerender();
      if (ok) toast('Usunięto wpis');
      return true;
    }
    case 'w-pick': wui.sel[d.scope] = wui.sel[d.scope] === d.day ? null : d.day; rerender(); return true;
    default: return false;
  }
}
function weightChange(t) {
  const field = { 'w-on': 'on', 'w-last': 'last', 'w-share': 'share' }[t.id];
  if (!field) return false;
  settings.weight[field] = t.checked;
  store(KEY_SETTINGS, settings);
  if (field === 'on') { renderSettings(); toast(t.checked ? 'Moduł włączony' : 'Moduł wyłączony'); }
  return true;
}

/* ---------- eksport / import / usuwanie (wywoływane z energy.js) ---------- */
function weightExport() { return { measurelog }; }

// Tylko dopisuje: dzień, który ma już pomiar, zostaje bez zmian
function weightImport(data) {
  let n = 0;
  if (data.measurelog && typeof data.measurelog === 'object') {
    for (const [k, list] of Object.entries(data.measurelog)) {
      if (!isKey(k) || !Array.isArray(list)) continue;
      for (const x of list) {
        if (!x || typeof x.id !== 'string' || x.p !== WEIGHT || !weightValid(x.v) || !Number.isFinite(x.t) || weightAt(k)) continue;
        (measurelog[k] ||= []).push({ id: x.id, p: WEIGHT, t: x.t, v: x.v });
        n++;
      }
    }
    saveMeasurelog();
  }
  return { weights: n };
}
function weightWipe() {
  measurelog = {};
  try { localStorage.removeItem(KEY_MEASURELOG); } catch { /* ignore */ }
}
