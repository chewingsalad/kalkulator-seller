import '@fontsource-variable/manrope';
import './style.css';
import { calculate, type CalcInput, type CalcOk, type CalcResult, type Fee } from './calc';
import { GLOSSARY, POLICIES, type Policy } from './content';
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
  for (const [k, v] of Object.entries({
    viewBox: '0 0 24 24', width: String(size), height: String(size), fill: 'none', stroke: 'currentColor',
    'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true',
  })) svg.setAttribute(k, v);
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
  sliders: ['M4 6h10', 'M18 6h2', 'M4 12h4', 'M12 12h8', 'M4 18h12', 'M20 18h0', 'M16 4v4', 'M10 10v4', 'M18 16v4'],
  shield: ['M12 3 4 6v6c0 4.4 3.4 8.3 8 9 4.6-.7 8-4.6 8-9V6l-8-3Z', 'm9 12 2 2 4-4'],
  book: ['M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z', 'M4 19a2 2 0 0 1 2-2h13', 'M9 7h6'],
  up: ['M7 17 17 7', 'M8 7h9v9'],
  down: ['M7 7l10 10', 'M17 8v9H8'],
  reset: ['M3 12a9 9 0 1 0 3-6.7L3 8', 'M3 3v5h5'],
  arrowDown: ['M12 5v14', 'm19 12-7 7-7-7'],
  arrowRight: ['M5 12h14', 'm12 5 7 7-7 7'],
  external: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
  search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z', 'm20 20-4-4'],
};

/* ───────────── state & routing ───────────── */

const state: State = loadState();

type Route = 'harga' | 'balik' | 'potongan' | 'kebijakan' | 'panduan';
const ROUTES: { id: Route; label: string; short: string; icon: string[]; group: string }[] = [
  { id: 'harga', label: 'Hitung Harga Jual', short: 'Harga Jual', icon: I.tag, group: 'Kalkulator' },
  { id: 'balik', label: 'Hitung Balik', short: 'Hitung Balik', icon: I.flip, group: 'Kalkulator' },
  { id: 'potongan', label: 'Atur Potongan', short: 'Potongan', icon: I.sliders, group: 'Pengaturan' },
  { id: 'kebijakan', label: 'Kebijakan Platform', short: 'Kebijakan', icon: I.shield, group: 'Informasi' },
  { id: 'panduan', label: 'Panduan & Istilah', short: 'Panduan', icon: I.book, group: 'Informasi' },
];

function currentRoute(): Route {
  const id = location.hash.replace(/^#\/?/, '');
  const r = ROUTES.find((x) => x.id === id);
  return r ? r.id : state.mode;
}
const go = (r: Route) => {
  location.hash = `#/${r}`;
};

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

/** Bagian halaman yang harus diperbarui setiap kali angka berubah. */
let refreshers: (() => void)[] = [];
function update(): void {
  for (const fn of refreshers) fn();
  saveState(state);
}

/* ───────────── komponen input ───────────── */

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
    id: o.id, type: 'text', inputmode: o.kind === 'rp' ? 'numeric' : 'decimal', autocomplete: 'off', class: 'input',
    'aria-describedby': o.hint ? `${o.id}-hint` : undefined,
    'aria-label': o.label === '' ? 'Target keuntungan (%)' : undefined,
  });
  input.value = formatInput(o.get(), o.kind);
  input.addEventListener('input', () => {
    if (o.kind === 'rp') {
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
    o.label ? h('label', { for: o.id }, o.label, o.optionalTag ? h('span', { class: 'opt' }, 'opsional') : null) : null,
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
    id: `fee-${f.id}`, label: f.label, kind: f.kind === 'percent' ? 'pct' : 'rp',
    get: () => s.value, set: (n) => (s.value = n), hint: f.hint,
  });
  if (f.cap === undefined) return main;
  const capField = field({
    id: `cap-${f.id}`, label: 'Maks / item', kind: 'rp',
    get: () => s.cap ?? 0, set: (n) => (s.cap = n), compact: true,
  });
  return h('div', { class: 'fee-row' }, main, capField);
}

function platformTabs(): HTMLElement {
  const nav = h('nav', { class: 'platform-tabs', 'aria-label': 'Pilih platform' });
  for (const p of PLATFORMS) {
    const b = h(
      'button',
      { type: 'button', class: p.id === state.platform ? 'active' : '', 'aria-pressed': String(p.id === state.platform) },
      h('span', { class: 'dot', 'data-p': p.id }),
      h('span', { class: 'name-long' }, p.name),
      h('span', { class: 'name-short' }, p.short),
    );
    b.addEventListener('click', () => {
      if (state.platform === p.id) return;
      state.platform = p.id;
      saveState(state);
      render();
    });
    nav.append(b);
  }
  return nav;
}

function pageHead(title: string, sub: string, extra?: Node): HTMLElement {
  return h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, title), h('p', {}, sub)), extra ?? null);
}

function linkBtn(label: string, route: Route, ic = I.arrowRight): HTMLButtonElement {
  const b = h('button', { type: 'button', class: 'link-btn' }, label, icon(ic, 16));
  b.addEventListener('click', () => go(route));
  return b;
}

const extLink = (s: { label: string; url: string }, cls = 'ext') =>
  h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', class: cls }, s.label, icon(I.external, 14));

/* ───────────── kartu hasil ───────────── */

function pctBadge(value: number, suffix: string, tone: 'lime' | 'up' | 'down'): HTMLElement {
  return h('span', { class: `badge ${tone}` }, icon(value >= 0 ? I.up : I.down, 14), `${formatPct(value)}${suffix ? ' ' + suffix : ''}`);
}
function stat(label: string, value: string, highlight = false): HTMLElement {
  return h('div', { class: `stat${highlight ? ' hl' : ''}` }, h('span', { class: 'stat-label' }, label), h('span', { class: 'stat-value' }, value));
}
function metric(label: string, value: string, sub: string, tone: '' | 'up' | 'down'): HTMLElement {
  return h('div', { class: 'metric' }, h('span', { class: 'metric-label' }, label), h('span', { class: `metric-value ${tone}` }, value), h('span', { class: 'metric-sub' }, sub));
}

function heroCard(r: CalcResult): HTMLElement {
  const p = getPlatform(state.platform);
  const harga = state.mode === 'harga';
  if (!r.ok) {
    return h(
      'section',
      { class: 'hero error' },
      h('p', { class: 'hero-label' }, harga ? 'Saran Harga Jual' : 'Untung Bersih'),
      h('p', { class: 'hero-value small' }, 'Belum bisa dihitung'),
      h('p', { class: 'hero-error', role: 'alert' }, r.error),
    );
  }
  const rugi = r.untung < 0;
  return h(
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
}

function duoCard(r: CalcOk): HTMLElement {
  const rugi = r.untung < 0;
  return h(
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
}

function iklanCard(r: CalcOk): HTMLElement {
  const x = (n: number) => `${formatInput(Math.round(n * 100) / 100, 'pct')}×`;
  const note = h('p', { class: 'metrics-note' }, 'Isi “ACOS / Biaya Iklan” di halaman Atur Potongan untuk melihat ROAS aktual. ');
  note.append(linkBtn('Atur potongan', 'potongan'));
  return h(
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
        r.roas === null ? 'belum ada biaya iklan' : `biaya iklan ${formatRp(r.biayaIklan)}`,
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
    r.roas === null ? note : null,
  );
}

function rincianCard(r: CalcOk): HTMLElement {
  const p = getPlatform(state.platform);
  const rows = r.deductions.filter((d) => d.amount > 0 || !p.fees.find((f) => f.id === d.id)?.optional);
  return h(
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
      h('li', { class: 'total' }, h('span', { class: 'li-main' }, h('span', { class: 'li-title' }, 'Total potongan')), h('span', { class: 'li-amount' }, formatRp(r.totalPotongan))),
    ),
  );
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
        b.addEventListener('click', () => {
          state.platform = p.id;
          saveState(state);
          render();
        });
        return b;
      }),
    ),
  );
}

/** Ringkasan potongan aktif (read-only) di halaman kalkulator. */
function activeFeesCard(): HTMLElement {
  const p = getPlatform(state.platform);
  const list = h('ul', { class: 'fee-summary' });
  const fill = () => {
    const active = p.fees.filter((f) => (state.fees[p.id][f.id]?.value ?? 0) > 0);
    list.replaceChildren(
      ...active.map((f) => {
        const s = state.fees[p.id][f.id]!;
        return h(
          'li',
          {},
          h('span', {}, f.label),
          h(
            'strong',
            {},
            f.kind === 'percent' ? `${formatInput(s.value, 'pct')}%` : formatRp(s.value),
            f.cap !== undefined && s.cap ? h('small', {}, ` maks ${formatRp(s.cap)}`) : null,
          ),
        );
      }),
    );
    if (active.length === 0) list.append(h('li', { class: 'empty' }, 'Belum ada potongan aktif.'));
  };
  fill();
  return h(
    'section',
    { class: 'card' },
    h('div', { class: 'card-head' }, h('h2', {}, `Potongan ${p.name}`), linkBtn('Atur', 'potongan', I.sliders)),
    list,
    h('p', { class: 'hint' }, 'Biaya program (Gratis Ongkir, iklan, affiliate) diatur di halaman Atur Potongan.'),
  );
}

/* ───────────── halaman ───────────── */

function pageKalkulator(mode: 'harga' | 'balik'): HTMLElement {
  if (state.mode !== mode) {
    state.mode = mode;
    saveState(state);
  }
  const harga = mode === 'harga';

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
            field({ id: 'profit', label: '', kind: 'pct', get: () => state.profitPct, set: (n) => (state.profitPct = n) }),
            segmented(
              'Basis keuntungan',
              [
                { value: 'jual', label: 'dari harga jual' },
                { value: 'hpp', label: 'dari HPP' },
              ],
              state.basis,
              (v) => {
                state.basis = v;
                render();
              },
              'small',
            ),
          ),
        )
      : field({ id: 'hargajual', label: 'Harga jual (sebelum diskon)', kind: 'rp', get: () => state.hargaJual, set: (n) => (state.hargaJual = n) }),
    field({ id: 'diskon', label: 'Diskon / harga coret', kind: 'pct', get: () => state.diskonPct, set: (n) => (state.diskonPct = n), optionalTag: true }),
  );

  const resultCol = h('div', { class: 'result-col', id: 'hasil', 'aria-live': 'polite' });
  const mobileInfo = h('div', { class: 'mb-info' });
  const toResult = h('button', { type: 'button', class: 'mb-go', 'aria-label': 'Lihat rincian hasil' }, icon(I.arrowDown, 18));
  toResult.addEventListener('click', () => resultCol.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  const mobileBar = h('div', { class: 'mobile-bar' }, mobileInfo, toResult);

  refreshers.push(() => {
    const r = calculate(inputFor(state.platform));
    if (!r.ok) {
      resultCol.replaceChildren(heroCard(r), compareCard());
      mobileInfo.replaceChildren(h('span', { class: 'mb-text' }, h('span', { class: 'mb-label' }, 'Periksa input'), h('span', { class: 'mb-value' }, '—')));
      return;
    }
    resultCol.replaceChildren(heroCard(r), duoCard(r), iklanCard(r), rincianCard(r), compareCard());
    mobileInfo.replaceChildren(
      h(
        'span',
        { class: 'mb-text' },
        h('span', { class: 'mb-label' }, harga ? 'Saran harga' : 'Untung bersih'),
        h('span', { class: 'mb-value' }, harga ? formatRp(r.hargaJual) : formatRp(r.untung)),
      ),
      pctBadge(r.marginPct, '', r.untung < 0 ? 'down' : 'lime'),
    );
  });

  return h(
    'div',
    { class: 'page' },
    pageHead(
      harga ? 'Hitung Harga Jual' : 'Hitung Balik',
      harga ? 'Isi modal & target untung — kalkulator mencarikan harga jual yang menutup semua potongan.' : 'Isi modal & harga jual — lihat untung bersih setelah semua potongan.',
    ),
    platformTabs(),
    h('div', { class: 'grid' }, h('div', { class: 'form-col' }, produk, activeFeesCard()), resultCol),
    mobileBar,
  );
}

function pagePotongan(): HTMLElement {
  const p = getPlatform(state.platform);
  const capLast = (a: FeeDef, b: FeeDef) => Number(a.cap !== undefined) - Number(b.cap !== undefined);
  const wajib = p.fees.filter((f) => !f.optional).sort(capLast);
  const opsional = p.fees.filter((f) => f.optional).sort(capLast);

  const resetBtn = h('button', { type: 'button', class: 'ghost-btn' }, icon(I.reset, 16), 'Reset ke default');
  resetBtn.addEventListener('click', () => {
    state.fees[p.id] = defaultFees(p.id);
    saveState(state);
    render();
  });

  const preview = h('div', { class: 'result-col' });
  refreshers.push(() => {
    const fees = feesFor(p.id);
    const pctTotal = fees.filter((f) => f.kind === 'percent').reduce((s, f) => s + (Number.isFinite(f.value) ? f.value : 0), 0);
    const fixTotal = fees.filter((f) => f.kind === 'fixed').reduce((s, f) => s + (Number.isFinite(f.value) ? f.value : 0), 0);
    const capped = fees.filter((f) => f.cap !== null && f.value > 0);
    const r = calculate(inputFor(p.id));
    preview.replaceChildren(
      h(
        'section',
        { class: 'hero' },
        h('div', { class: 'hero-top' }, h('p', { class: 'hero-label' }, 'Total potongan'), h('span', { class: 'hero-platform' }, h('span', { class: 'dot', 'data-p': p.id }), p.name)),
        h('p', { class: 'hero-value' }, `${formatInput(Math.round(pctTotal * 100) / 100, 'pct')}%`),
        h('span', { class: 'badge lime' }, `+ ${formatRp(fixTotal)} per pesanan`),
        h(
          'div',
          { class: 'hero-stats' },
          stat('Biaya persen', `${fees.filter((f) => f.kind === 'percent' && f.value > 0).length} aktif`),
          stat('Biaya tetap', `${fees.filter((f) => f.kind === 'fixed' && f.value > 0).length} aktif`),
          stat('Pakai batas maks', `${capped.length}`, capped.length > 0),
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h('div', { class: 'card-head' }, h('h2', {}, 'Dampak ke produkmu'), h('span', { class: 'chip' }, state.mode === 'harga' ? 'Hitung Harga Jual' : 'Hitung Balik')),
        r.ok
          ? h(
              'div',
              { class: 'metrics' },
              metric(state.mode === 'harga' ? 'Saran harga jual' : 'Harga jual', formatRp(r.hargaJual), `HPP ${formatRp(r.hpp)}`, ''),
              metric('Untung bersih', formatRp(r.untung), `${formatPct(r.marginPct)} margin`, r.untung < 0 ? 'down' : 'up'),
              metric('Potongan', formatRp(r.totalPotongan), `${formatPct(r.totalPotonganPct)} dari harga final`, 'down'),
              metric('ROAS balik modal', r.roasBep === null ? '—' : `${formatInput(Math.round(r.roasBep * 100) / 100, 'pct')}×`, 'target ROAS minimum', ''),
            )
          : h('p', { class: 'hero-error dark', role: 'alert' }, r.error),
        h('div', { class: 'card-actions' }, linkBtn('Buka kalkulator', state.mode), linkBtn('Lihat kebijakan', 'kebijakan', I.shield)),
      ),
    );
  });

  return h(
    'div',
    { class: 'page' },
    pageHead('Atur Potongan', 'Sesuaikan tarif dengan kategori produk & status tokomu. Tersimpan otomatis di browser ini.', resetBtn),
    platformTabs(),
    h(
      'div',
      { class: 'grid' },
      h(
        'div',
        { class: 'form-col' },
        h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Biaya wajib'), h('span', { class: 'chip' }, 'dipotong tiap pesanan')), h('div', { class: 'fee-grid' }, ...wajib.map((f) => feeField(p, f)))),
        h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Program & biaya opsional'), h('span', { class: 'chip' }, 'isi jika ikut')), h('div', { class: 'fee-grid' }, ...opsional.map((f) => feeField(p, f)))),
        h('p', { class: 'platform-note' }, h('strong', {}, `Tarif default ${p.updated}. `), p.note),
      ),
      preview,
    ),
  );
}

const TAG_LABEL: Record<Policy['tag'], string> = { wajib: 'Wajib', program: 'Program', info: 'Info', 'akan datang': 'Akan datang' };

function pageKebijakan(): HTMLElement {
  const p = getPlatform(state.platform);
  const pol = POLICIES[p.id];
  const summary = h(
    'section',
    { class: 'hero policy-hero' },
    h('div', { class: 'hero-top' }, h('p', { class: 'hero-label' }, 'Kebijakan biaya'), h('span', { class: 'hero-platform' }, h('span', { class: 'dot', 'data-p': p.id }), p.name)),
    h('p', { class: 'hero-value small' }, `${pol.items.length} aturan penting`),
    h('p', { class: 'policy-checked' }, `Terakhir dicek ${pol.checked}. Ringkasan ini bukan pengganti pengumuman resmi.`),
    h('div', { class: 'card-actions' }, extLink(pol.sellerCenter, 'ext on-dark')),
  );

  const list = h(
    'div',
    { class: 'policy-list' },
    ...pol.items.map((it) =>
      h(
        'article',
        { class: 'card policy' },
        h('div', { class: 'policy-top' }, h('span', { class: `ptag ${it.tag.replace(' ', '-')}` }, TAG_LABEL[it.tag]), it.since ? h('span', { class: 'since' }, `Berlaku ${it.since}`) : null),
        h('h2', {}, it.title),
        h('p', { class: 'policy-detail' }, it.detail),
        it.source ? h('p', { class: 'policy-src' }, 'Sumber: ', extLink(it.source)) : null,
      ),
    ),
  );

  return h(
    'div',
    { class: 'page' },
    pageHead('Kebijakan Platform', 'Ringkasan aturan biaya terbaru tiap marketplace — supaya tahu potongan apa saja yang berlaku.', linkBtn('Atur potongan', 'potongan', I.sliders)),
    platformTabs(),
    h('div', { class: 'grid policy-grid' }, list, h('div', { class: 'result-col' }, summary)),
  );
}

function pagePanduan(): HTMLElement {
  const input = h('input', { type: 'search', class: 'input', placeholder: 'Cari istilah, mis. "ROAS" atau "diskon"', 'aria-label': 'Cari istilah', autocomplete: 'off' });
  const grid = h('div', { class: 'glossary' });
  const empty = h('p', { class: 'platform-note' }, 'Istilah tidak ditemukan.');
  const fill = () => {
    const q = input.value.trim().toLowerCase();
    const items = GLOSSARY.filter((t) => !q || `${t.term} ${t.desc} ${t.keywords ?? ''}`.toLowerCase().includes(q));
    grid.replaceChildren(...items.map((t) => h('article', { class: 'card term' }, h('h2', {}, t.term), h('p', {}, t.desc))));
    if (items.length === 0) grid.append(empty);
  };
  input.addEventListener('input', fill);
  fill();

  const steps = h(
    'section',
    { class: 'hero guide-hero' },
    h('p', { class: 'hero-label' }, 'Cara pakai singkat'),
    h(
      'ol',
      { class: 'guide-steps' },
      h('li', {}, h('strong', {}, 'Pilih platform '), 'di tab atas.'),
      h('li', {}, h('strong', {}, 'Atur potongan '), 'sesuai kategori produk & program yang kamu ikuti.'),
      h('li', {}, h('strong', {}, 'Hitung Harga Jual '), 'untuk mencari harga, atau '),
      h('li', {}, h('strong', {}, 'Hitung Balik '), 'untuk mengecek untung dari harga yang sudah ada.'),
    ),
    h('div', { class: 'card-actions' }, linkBtn('Mulai hitung', 'harga')),
  );

  return h(
    'div',
    { class: 'page' },
    pageHead('Panduan & Istilah', 'Penjelasan singkat semua angka di kalkulator ini.'),
    h('div', { class: 'grid policy-grid' }, h('div', { class: 'form-col' }, h('div', { class: 'input-wrap search' }, h('span', { class: 'affix' }, icon(I.search, 18)), input), grid), h('div', { class: 'result-col' }, steps)),
  );
}

/* ───────────── shell: sidebar + bottom nav ───────────── */

const app = document.getElementById('app')!;
const sidebarNav = h('nav', { class: 'side-nav', 'aria-label': 'Menu utama' });
const bottomNav = h('nav', { class: 'bottom-nav', 'aria-label': 'Menu utama' });
const content = h('main', { class: 'content' });

const brand = () =>
  h('div', { class: 'brand' }, h('span', { class: 'logo' }, icon(I.calc, 22)), h('div', {}, h('p', { class: 'brand-name' }, 'Kalkulator Seller'), h('p', { class: 'brand-sub' }, 'Shopee · Lazada · TikTok')));

app.replaceChildren(
  h(
    'div',
    { class: 'shell' },
    h(
      'aside',
      { class: 'sidebar' },
      brand(),
      sidebarNav,
      h('div', { class: 'side-foot' }, h('p', {}, h('strong', {}, 'Estimasi. '), 'Tarif asli tergantung kategori & status toko — cek Seller Centre masing-masing.')),
    ),
    h('div', { class: 'main-col' }, h('div', { class: 'mobile-top' }, brand()), content),
  ),
  bottomNav,
);

function renderNav(active: Route): void {
  let lastGroup = '';
  const items: Node[] = [];
  for (const r of ROUTES) {
    if (r.group !== lastGroup) {
      items.push(h('p', { class: 'nav-group' }, r.group));
      lastGroup = r.group;
    }
    items.push(
      h('a', { href: `#/${r.id}`, class: `nav-item${r.id === active ? ' active' : ''}`, 'aria-current': r.id === active ? 'page' : undefined }, h('span', { class: 'nav-ic' }, icon(r.icon, 18)), r.label),
    );
  }
  sidebarNav.replaceChildren(...items);

  bottomNav.replaceChildren(
    ...ROUTES.map((r) =>
      h(
        'a',
        { href: `#/${r.id}`, class: `bn-item${r.id === active ? ' active' : ''}${r.id === 'potongan' ? ' center' : ''}`, 'aria-current': r.id === active ? 'page' : undefined },
        h('span', { class: 'bn-ic' }, icon(r.icon, r.id === 'potongan' ? 22 : 20)),
        h('span', { class: 'bn-label' }, r.short),
      ),
    ),
  );
}

let lastRoute: Route | null = null;
function render(): void {
  const route = currentRoute();
  refreshers = [];
  renderNav(route);
  const page =
    route === 'harga' || route === 'balik'
      ? pageKalkulator(route)
      : route === 'potongan'
        ? pagePotongan()
        : route === 'kebijakan'
          ? pageKebijakan()
          : pagePanduan();
  content.replaceChildren(page);
  document.body.dataset.route = route;
  document.title = `${ROUTES.find((r) => r.id === route)!.label} — Kalkulator Seller`;
  update();
  if (lastRoute !== null && lastRoute !== route) window.scrollTo({ top: 0 });
  lastRoute = route;
}

window.addEventListener('hashchange', render);
render();
