import '@fontsource-variable/manrope';
import './style.css';
import { calculate, type CalcInput, type CalcResult, type Fee } from './calc';
import { formatInput, formatPct, formatRp, parsePct, parseRp } from './format';
import { PLATFORMS, getPlatform } from './platforms';
import type { FeeDef, Platform, PlatformId } from './platforms/types';
import { defaultFees, loadState, saveState, type State } from './state';

/* ───────────── helper DOM (tanpa innerHTML → aman dari XSS) ───────────── */

type Child = Node | string | null | undefined | false;
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, string | boolean | undefined> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function icon(paths: string[], size = 20): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}
const I = {
  calc: ['M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z', 'M8 7h8', 'M8 12h.01', 'M12 12h.01', 'M16 12h.01', 'M8 16h.01', 'M12 16h.01', 'M16 16h.01'],
  tag: ['M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z', 'M7.5 7.5h.01'],
  flip: ['M7 16V4', 'M3 8l4-4 4 4', 'M17 8v12', 'M21 16l-4 4-4-4'],
  up: ['M7 17 17 7', 'M8 7h9v9'],
  down: ['M7 7l10 10', 'M17 8v9H8'],
  reset: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'],
  chevron: ['m6 9 6 6 6-6'],
  arrowDown: ['M12 5v14', 'm19 12-7 7-7-7'],
};

/* ───────────── state ───────────── */

const state: State = loadState();
const app = document.getElementById('app')!;

function feesFor(id: PlatformId): Fee[] {
  return getPlatform(id).fees.map((f) => {
    const s = state.fees[id][f.id] ?? { value: f.value, cap: f.cap ?? null };
    return { id: f.id, label: f.label, kind: f.kind, value: s.value, cap: f.cap !== undefined ? s.cap : null, ads: f.ads };
  });
}

function inputFor(id: PlatformId): CalcInput {
  const base = { hpp: state.hpp, diskonPct: state.diskonPct, fees: feesFor(id) };
  return state.mode === 'harga'
    ? { ...base, mode: 'harga', profitPct: state.profitPct, basis: state.basis }
    : { ...base, mode: 'balik', hargaJual: state.hargaJual };
}

/* ───────────── field input ───────────── */

interface FieldOpts {
  id: string;
  label: string;
  kind: 'rp' | 'pct';
  get: () => number;
  set: (n: number) => void;
  hint?: string;
  optionalTag?: boolean;
  compact?: boolean;
}

function field(o: FieldOpts): HTMLElement {
  const input = h('input', {
    id: o.id,
    type: 'text',
    inputmode: o.kind === 'rp' ? 'numeric' : 'decimal',
    autocomplete: 'off',
    class: 'input',
    'aria-describedby': o.hint ? `${o.id}-hint` : undefined,
  });
  input.value = formatInput(o.get(), o.kind);

  input.addEventListener('input', () => {
    if (o.kind === 'rp') {
      // format titik ribuan sambil menjaga posisi kursor dari kanan
      const fromRight = input.value.length - (input.selectionEnd ?? input.value.length);
      const n = parseRp(input.value);
      input.value = input.value.trim() === '' ? '' : formatInput(n, 'rp');
      const pos = Math.max(0, input.value.length - fromRight);
      input.setSelectionRange(pos, pos);
      o.set(n);
    } else {
      o.set(parsePct(input.value));
    }
    update();
  });
  input.addEventListener('blur', () => {
    const v = o.get();
    if (Number.isFinite(v)) input.value = formatInput(v, o.kind);
  });
  input.addEventListener('focus', () => input.select());

  return h(
    'div',
    { class: o.compact ? 'field compact' : 'field' },
    h('label', { for: o.id }, o.label, o.optionalTag ? h('span', { class: 'opt' }, 'opsional') : null),
    h(
      'div',
      { class: `input-wrap ${o.kind}` },
      o.kind === 'rp' ? h('span', { class: 'affix' }, 'Rp') : null,
      input,
      o.kind === 'pct' ? h('span', { class: 'affix' }, '%') : null,
    ),
    o.hint ? h('p', { class: 'hint', id: `${o.id}-hint` }, o.hint) : null,
  );
}

function segmented<T extends string>(
  name: string,
  options: { value: T; label: string; icon?: string[] }[],
  current: T,
  onChange: (v: T) => void,
  cls = '',
): HTMLElement {
  const wrap = h('div', { class: `segmented ${cls}`, role: 'radiogroup', 'aria-label': name });
  for (const opt of options) {
    const b = h(
      'button',
      { type: 'button', role: 'radio', 'aria-checked': String(opt.value === current), class: opt.value === current ? 'active' : '' },
      opt.icon ? icon(opt.icon, 16) : null,
      opt.label,
    );
    b.addEventListener('click', () => onChange(opt.value));
    wrap.append(b);
  }
  return wrap;
}

function feeField(p: Platform, f: FeeDef): HTMLElement {
  const s = state.fees[p.id][f.id]!;
  const main = field({
    id: `fee-${f.id}`,
    label: f.label,
    kind: f.kind === 'percent' ? 'pct' : 'rp',
    get: () => s.value,
    set: (n) => (s.value = n),
    hint: f.hint,
  });
  if (f.cap === undefined) return main;
  const capField = field({
    id: `cap-${f.id}`,
    label: 'Maks / item',
    kind: 'rp',
    get: () => s.cap ?? 0,
    set: (n) => (s.cap = n),
    compact: true,
  });
  return h('div', { class: 'fee-row' }, main, capField);
}

/* ───────────── layout ───────────── */

const tabsEl = h('nav', { class: 'platform-tabs', 'aria-label': 'Pilih platform' });
const formEl = h('div', { class: 'form-col' });
const resultEl = h('div', { class: 'result-col', id: 'hasil', 'aria-live': 'polite' });
const mobileInfo = h('div', { class: 'mb-info' });
const toTop = h('button', { type: 'button', class: 'mb-go', 'aria-label': 'Lihat rincian hasil' }, icon(I.arrowDown, 18));
toTop.addEventListener('click', () => resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' }));
const mobileBar = h('div', { class: 'mobile-bar' }, mobileInfo, toTop);

function renderTabs(): void {
  tabsEl.replaceChildren(
    ...PLATFORMS.map((p) => {
      const b = h(
        'button',
        { type: 'button', class: p.id === state.platform ? 'active' : '', 'aria-pressed': String(p.id === state.platform) },
        h('span', { class: 'dot', 'data-p': p.id }),
        h('span', { class: 'name-long' }, p.name),
        h('span', { class: 'name-short' }, p.short),
      );
      b.addEventListener('click', () => switchPlatform(p.id));
      return b;
    }),
  );
}

function switchPlatform(id: PlatformId): void {
  if (state.platform === id) return;
  state.platform = id;
  renderTabs();
  renderForm();
  update();
}

function renderForm(): void {
  const p = getPlatform(state.platform);
  const harga = state.mode === 'harga';

  const modeToggle = segmented(
    'Mode hitung',
    [
      { value: 'harga', label: 'Hitung Harga Jual', icon: I.tag },
      { value: 'balik', label: 'Hitung Balik', icon: I.flip },
    ],
    state.mode,
    (v) => {
      state.mode = v;
      renderForm();
      update();
    },
    'mode',
  );

  const produk = h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, 'Produk'), h('span', { class: 'chip' }, harga ? 'Cari harga jual' : 'Cek untung')),
    field({ id: 'hpp', label: 'HPP / Modal per item', kind: 'rp', get: () => state.hpp, set: (n) => (state.hpp = n) }),
    harga
      ? h(
          'div',
          { class: 'field' },
          h('label', { for: 'profit' }, 'Target keuntungan'),
          h(
            'div',
            { class: 'profit-row' },
            (() => {
              const f = field({ id: 'profit', label: '', kind: 'pct', get: () => state.profitPct, set: (n) => (state.profitPct = n) });
              f.querySelector('label')?.remove();
              return f;
            })(),
            segmented(
              'Basis keuntungan',
              [
                { value: 'jual', label: 'dari harga jual' },
                { value: 'hpp', label: 'dari HPP' },
              ],
              state.basis,
              (v) => {
                state.basis = v;
                renderForm();
                update();
              },
              'small',
            ),
          ),
        )
      : field({ id: 'hargajual', label: 'Harga jual (sebelum diskon)', kind: 'rp', get: () => state.hargaJual, set: (n) => (state.hargaJual = n) }),
    field({ id: 'diskon', label: 'Diskon / harga coret', kind: 'pct', get: () => state.diskonPct, set: (n) => (state.diskonPct = n), optionalTag: true }),
  );

  const capLast = (a: FeeDef, b: FeeDef) => Number(a.cap !== undefined) - Number(b.cap !== undefined);
  const wajib = p.fees.filter((f) => !f.optional).sort(capLast);
  const opsional = p.fees.filter((f) => f.optional).sort(capLast);
  const adaOpsional = opsional.some((f) => (state.fees[p.id][f.id]?.value ?? 0) > 0);

  const resetBtn = h('button', { type: 'button', class: 'ghost-btn' }, icon(I.reset, 16), 'Reset tarif');
  resetBtn.addEventListener('click', () => {
    state.fees[p.id] = defaultFees(p.id);
    renderForm();
    update();
  });

  const biaya = h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, `Biaya ${p.name}`), resetBtn),
    h('div', { class: 'fee-grid' }, ...wajib.map((f) => feeField(p, f))),
  );

  const opsi = h(
    'details',
    { class: 'card details', open: adaOpsional },
    h('summary', {}, h('h2', {}, 'Program & biaya opsional'), h('span', { class: 'chev' }, icon(I.chevron, 18))),
    h('div', { class: 'fee-grid' }, ...opsional.map((f) => feeField(p, f))),
  );

  const note = h('p', { class: 'platform-note' }, h('strong', {}, `Tarif default ${p.updated}. `), p.note);

  formEl.replaceChildren(modeToggle, produk, biaya, opsi, note);
}

/* ───────────── hasil ───────────── */

function pctBadge(value: number, suffix: string, tone: 'lime' | 'up' | 'down'): HTMLElement {
  return h('span', { class: `badge ${tone}` }, icon(value >= 0 ? I.up : I.down, 14), `${formatPct(value)} ${suffix}`);
}

function renderResult(r: CalcResult): void {
  const p = getPlatform(state.platform);
  const harga = state.mode === 'harga';

  if (!r.ok) {
    resultEl.replaceChildren(
      h(
        'section',
        { class: 'hero error' },
        h('p', { class: 'hero-label' }, harga ? 'Saran Harga Jual' : 'Untung Bersih'),
        h('p', { class: 'hero-value small' }, 'Belum bisa dihitung'),
        h('p', { class: 'hero-error', role: 'alert' }, r.error),
      ),
      compareCard(),
    );
    mobileInfo.replaceChildren(h('span', { class: 'mb-label' }, 'Periksa input'), h('span', { class: 'mb-value' }, '—'));
    return;
  }

  const rugi = r.untung < 0;
  const hero = h(
    'section',
    { class: 'hero' },
    h(
      'div',
      { class: 'hero-top' },
      h('p', { class: 'hero-label' }, harga ? 'Saran Harga Jual' : 'Untung Bersih'),
      h('span', { class: 'hero-platform' }, h('span', { class: 'dot', 'data-p': p.id }), p.name),
    ),
    h('p', { class: `hero-value${!harga && rugi ? ' neg' : ''}` }, harga ? formatRp(r.hargaJual) : formatRp(r.untung)),
    pctBadge(r.marginPct, 'margin', rugi ? 'down' : 'lime'),
    h(
      'div',
      { class: 'hero-stats' },
      stat(harga ? 'Harga final' : 'Harga jual', harga ? formatRp(r.hargaFinal) : formatRp(r.hargaJual)),
      stat('HPP', formatRp(r.hpp)),
      stat(harga ? 'Untung' : 'Harga final', harga ? formatRp(r.untung) : formatRp(r.hargaFinal), harga),
    ),
  );

  const duo = h(
    'div',
    { class: 'duo' },
    h(
      'section',
      { class: 'card mini' },
      h('p', { class: 'mini-label' }, 'Untung bersih'),
      h('p', { class: `mini-value${rugi ? ' neg' : ''}` }, formatRp(r.untung)),
      h('p', { class: `mini-sub ${rugi ? 'down' : 'up'}` }, `${formatPct(r.markupPct)} `, h('span', {}, 'dari HPP')),
    ),
    h(
      'section',
      { class: 'card mini' },
      h('p', { class: 'mini-label' }, 'Total potongan'),
      h('p', { class: 'mini-value' }, formatRp(r.totalPotongan)),
      h('p', { class: 'mini-sub down' }, `${formatPct(r.totalPotonganPct)} `, h('span', {}, 'dari harga final')),
    ),
  );

  const rows = r.deductions.filter((d) => d.amount > 0 || !getPlatform(state.platform).fees.find((f) => f.id === d.id)?.optional);
  const rincian = h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, 'Rincian potongan'), h('span', { class: 'chip' }, 'dari harga final')),
    h(
      'ul',
      { class: 'list' },
      ...rows.map((d) =>
        h(
          'li',
          {},
          h('span', { class: `tile ${d.kind}` }, d.kind === 'percent' ? '%' : 'Rp'),
          h(
            'span',
            { class: 'li-main' },
            h('span', { class: 'li-title' }, d.label),
            h(
              'span',
              { class: 'li-sub' },
              d.kind === 'percent' ? `${formatInput(d.pct ?? 0, 'pct')}%` : 'Biaya tetap',
              d.capped ? h('span', { class: 'cap-tag' }, 'kena batas maks') : null,
            ),
          ),
          h('span', { class: 'li-amount' }, formatRp(d.amount)),
        ),
      ),
      h(
        'li',
        { class: 'total' },
        h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, 'Total potongan')),
        h('span', { class: 'li-amount' }, formatRp(r.totalPotongan)),
      ),
    ),
  );

  const x = (n: number) => `${formatInput(Math.round(n * 100) / 100, 'pct')}×`;
  const adsFee = p.fees.find((f) => f.ads);
  const iklan = h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, 'Iklan & ROI'), h('span', { class: 'chip' }, 'per item')),
    h(
      'div',
      { class: 'metrics' },
      metric('ROI', formatPct(r.roiPct), 'untung ÷ total uang keluar', r.roiPct < 0 ? 'down' : 'up'),
      metric(
        'ROAS aktual',
        r.roas === null ? '—' : x(r.roas),
        r.roas === null ? 'isi ACOS untuk menghitung' : `biaya iklan ${formatRp(r.biayaIklan)}`,
        r.roas === null ? '' : r.roasBep !== null && r.roas >= r.roasBep ? 'up' : 'down',
      ),
      metric(
        'ROAS balik modal',
        r.roasBep === null ? 'Tidak tercapai' : x(r.roasBep),
        r.roasBep === null ? 'tanpa iklan pun sudah rugi' : 'ROAS di bawah ini = rugi',
        r.roasBep === null ? 'down' : '',
      ),
      metric('Batas biaya iklan', formatRp(r.maxIklan), 'maks per pesanan sebelum rugi', ''),
    ),
    adsFee && r.roas === null
      ? h('p', { class: 'metrics-note' }, 'Isi “ACOS / Biaya Iklan” di bagian Program & biaya opsional untuk melihat ROAS aktual.')
      : null,
  );

  resultEl.replaceChildren(hero, duo, iklan, rincian, compareCard());

  mobileInfo.replaceChildren(
    h(
      'span',
      { class: 'mb-text' },
      h('span', { class: 'mb-label' }, harga ? 'Saran harga' : 'Untung bersih'),
      h('span', { class: 'mb-value' }, harga ? formatRp(r.hargaJual) : formatRp(r.untung)),
    ),
    pctBadge(r.marginPct, '', rugi ? 'down' : 'lime'),
  );
}

function metric(label: string, value: string, sub: string, tone: '' | 'up' | 'down'): HTMLElement {
  return h(
    'div',
    { class: 'metric' },
    h('span', { class: 'metric-label' }, label),
    h('span', { class: `metric-value ${tone}` }, value),
    h('span', { class: 'metric-sub' }, sub),
  );
}

function stat(label: string, value: string, highlight = false): HTMLElement {
  return h('div', { class: `stat${highlight ? ' hl' : ''}` }, h('span', { class: 'stat-label' }, label), h('span', { class: 'stat-value' }, value));
}

function compareCard(): HTMLElement {
  const harga = state.mode === 'harga';
  return h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, 'Bandingkan platform'), h('span', { class: 'chip' }, harga ? 'saran harga' : 'untung bersih')),
    h(
      'div',
      { class: 'compare' },
      ...PLATFORMS.map((p) => {
        const r = calculate(inputFor(p.id));
        const b = h(
          'button',
          { type: 'button', class: `cmp${p.id === state.platform ? ' active' : ''}` },
          h('span', { class: 'cmp-name' }, h('span', { class: 'dot', 'data-p': p.id }), p.name),
          h('span', { class: `cmp-value${r.ok && !harga && r.untung < 0 ? ' neg' : ''}` }, r.ok ? formatRp(harga ? r.hargaJual : r.untung) : '—'),
          h('span', { class: 'cmp-sub' }, r.ok ? `potongan ${formatPct(r.totalPotonganPct)}` : 'input belum valid'),
        );
        b.addEventListener('click', () => switchPlatform(p.id));
        return b;
      }),
    ),
  );
}

/* ───────────── loop ───────────── */

function update(): void {
  renderResult(calculate(inputFor(state.platform)));
  saveState(state);
}

const header = h(
  'header',
  { class: 'top' },
  h('div', { class: 'brand' }, h('span', { class: 'logo' }, icon(I.calc, 22)), h('div', {}, h('h1', {}, 'Kalkulator Seller'), h('p', {}, 'Harga jual & untung bersih setelah semua potongan'))),
);

const footer = h(
  'footer',
  { class: 'foot' },
  'Hasil bersifat estimasi berdasarkan skema biaya umum tiap platform. Tarif asli tergantung kategori produk & status toko — selalu cek Seller Centre masing-masing.',
);

app.replaceChildren(header, tabsEl, h('main', { class: 'grid' }, formEl, resultEl), footer, mobileBar);

renderTabs();
renderForm();
update();
