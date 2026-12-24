// Panelin grafikleri. Adlar kullanıcıdan gelir; hiçbir yerde innerHTML'e yazılmaz.

type Child = Node | string;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

function s(tag: string, attributes: Record<string, string | number>, ...children: Child[]): SVGElement {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  element.append(...children);
  return element;
}

/** Fare ve klavye odağıyla açılan ortak bilgi kutusu. */
function tooltip(): HTMLElement {
  return document.querySelector<HTMLElement>('#tooltip') ?? document.body.appendChild(h('div', { id: 'tooltip', 'aria-hidden': 'true' }));
}

function showTooltip(at: DOMRect, title: string, rows: readonly { value: string; label: string; series?: number }[]): void {
  const box = tooltip();
  box.replaceChildren(
    h('strong', {}, title),
    ...rows.map((row) =>
      h('span', {}, h('i', { class: row.series ? `key s${row.series}` : 'key' }), h('b', {}, row.value), ` ${row.label}`),
    ),
  );
  box.dataset.open = 'true';
  const { width, height } = box.getBoundingClientRect();
  const left = Math.min(window.innerWidth - width - 8, Math.max(8, at.left + at.width / 2 - width / 2));
  const top = at.top - height - 8 < 8 ? at.bottom + 8 : at.top - height - 8;
  box.style.transform = `translate(${left}px, ${top}px)`;
}

const hideTooltip = () => delete tooltip().dataset.open;

export function table(caption: string, header: readonly string[], rows: readonly (readonly string[])[]): HTMLElement {
  return h(
    'div',
    { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': caption },
    h(
      'table',
      {},
      h('caption', { class: 'sr-only' }, caption),
      h('thead', {}, h('tr', {}, ...header.map((name) => h('th', { scope: 'col' }, name)))),
      h('tbody', {}, ...rows.map((row) => h('tr', {}, ...row.map((value, i) => (i === 0 ? h('th', { scope: 'row' }, value) : h('td', {}, value)))))),
    ),
  );
}

/** Grafiğin aynı sayıları taşıyan tablosu. */
export function tableView(caption: string, header: readonly string[], rows: readonly (readonly string[])[]): HTMLElement {
  return h('details', { class: 'table-view' }, h('summary', {}, 'Tablo olarak göster'), table(caption, header, rows));
}

export function legend(names: readonly string[], shape: 'rect' | 'line' = 'rect'): HTMLElement {
  return h('ul', { class: 'legend' }, ...names.map((name, i) => h('li', {}, h('i', { class: `${shape} s${i + 1}` }), name)));
}

export interface BarRow {
  label: string;
  /** Seri başına değer; null ise çubuk çizilmez. */
  values: readonly (number | null)[];
  /** Çubuk ucundaki yazı; seri başına. Yığılmış çubukta yalnız ilki, toplam olarak yazılır. */
  texts: readonly string[];
}

/** Yatay çubuklar: yan yana seriler ya da (stacked) uç uca eklenmiş seriler. */
export function bars(
  label: string,
  rows: readonly BarRow[],
  names: readonly string[],
  { stacked = false, max, firstSeries = 1 }: { stacked?: boolean; max?: number; firstSeries?: number } = {},
): HTMLElement {
  const total = (row: BarRow) => row.values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const top = max ?? Math.max(1e-9, ...rows.map((row) => (stacked ? total(row) : Math.max(...row.values.map((v) => v ?? 0)))));
  const list = h('div', { class: 'bars', role: 'list', 'aria-label': label });
  for (const row of rows) {
    const detail = names.map((name, i) => ({ value: stacked ? String(row.values[i] ?? 0) : (row.texts[i] ?? '—'), label: name, series: i + firstSeries }));
    const spoken = `${row.label}: ${detail.map((d) => `${d.label} ${d.value}`).join(', ')}`;
    const segment = (value: number | null, i: number) => {
      const bar = h('span', { class: `bar s${i + firstSeries}` });
      bar.style.width = `${(100 * (value ?? 0)) / top}%`;
      return bar;
    };
    const tracks = stacked
      ? [h('span', { class: 'track' }, ...row.values.flatMap((v, i) => (v ? [segment(v, i)] : [])), h('span', { class: 'value' }, row.texts[0] ?? ''))]
      : row.values.map((v, i) => h('span', { class: 'track' }, segment(v, i), h('span', { class: 'value' }, row.texts[i] ?? '—')));
    const line = h('div', { class: 'bar-row', role: 'listitem', tabindex: '0', 'aria-label': spoken }, h('span', { class: 'bar-label' }, row.label), h('span', { class: 'tracks' }, ...tracks));
    const open = () => showTooltip(line.getBoundingClientRect(), row.label, detail);
    line.addEventListener('pointerenter', open);
    line.addEventListener('focus', open);
    line.addEventListener('pointerleave', hideTooltip);
    line.addEventListener('blur', hideTooltip);
    list.append(line);
  }
  return list;
}

export interface CurveData {
  /** Deneme sırasına göre vurgulu çizgi (dakika). */
  main: { name: string; points: readonly number[]; notes: readonly string[] };
  /** Arkadaki ince çizgiler: tek tek kişiler. */
  others: readonly { name: string; points: readonly number[] }[];
}

function niceStep(top: number): number {
  return [1, 2, 5, 10, 20, 30, 60].find((step) => top / step <= 5) ?? Math.ceil(top / 5);
}

/** Öğrenme eğrisi: x deneme sırası, y süre (dakika). Genişliği kutusundan alır. */
export function curve(label: string, data: CurveData): HTMLElement {
  const host = h('div', { class: 'curve' });
  const draw = () => {
    const width = Math.max(280, host.clientWidth || 640);
    const height = 280;
    const box = { left: 44, right: 56, top: 16, bottom: 40 };
    const count = Math.max(data.main.points.length, ...data.others.map((line) => line.points.length));
    const highest = Math.max(1, ...data.main.points, ...data.others.flatMap((line) => line.points));
    const step = niceStep(highest);
    const top = Math.ceil(highest / step) * step;
    const x = (i: number) => (count < 2 ? (box.left + width - box.right) / 2 : box.left + (i * (width - box.left - box.right)) / (count - 1));
    const y = (value: number) => box.top + (1 - value / top) * (height - box.top - box.bottom);
    const path = (points: readonly number[]) => points.map((value, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(value).toFixed(1)}`).join('');

    const svg = s('svg', { width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label });
    for (let tick = 0; tick <= top; tick += step) {
      svg.append(s('line', { class: 'grid', x1: box.left, x2: width - box.right, y1: y(tick), y2: y(tick) }));
      svg.append(s('text', { class: 'tick', x: box.left - 8, y: y(tick) + 4, 'text-anchor': 'end' }, String(tick)));
    }
    for (let i = 0; i < count; i++) svg.append(s('text', { class: 'tick', x: x(i), y: height - 20, 'text-anchor': 'middle' }, String(i + 1)));
    svg.append(s('text', { class: 'tick', x: (box.left + width - box.right) / 2, y: height - 4, 'text-anchor': 'middle' }, 'Kaçıncı çözüm'));
    for (const line of data.others) svg.append(s('path', { class: 'other', d: path(line.points) }));
    svg.append(s('path', { class: 'main', d: path(data.main.points) }));
    data.main.points.forEach((value, i) => svg.append(s('circle', { class: 'dot', cx: x(i), cy: y(value), r: 5 })));
    const end = data.main.points.length - 1;
    for (const i of new Set([0, end])) {
      const value = data.main.points[i];
      if (value === undefined) continue;
      const last = i === end && end > 0;
      svg.append(s('text', { class: 'end', x: x(i) + (last ? 10 : -2), y: y(value) + (last ? 5 : -12), 'text-anchor': 'start' }, `${value.toFixed(1).replace('.', ',')} dk`));
    }

    const hair = s('line', { class: 'hair', y1: box.top, y2: height - box.bottom, x1: 0, x2: 0, visibility: 'hidden' });
    svg.append(hair);
    data.main.points.forEach((value, i) => {
      const band = count < 2 ? width : (width - box.left - box.right) / (count - 1);
      const zone = s('rect', { class: 'zone', x: x(i) - band / 2, y: 0, width: band, height: height - box.bottom, tabindex: 0, role: 'img', 'aria-label': `${i + 1}. çözüm: ${value.toFixed(1).replace('.', ',')} dakika. ${data.main.notes[i] ?? ''}` });
      const open = () => {
        hair.setAttribute('x1', String(x(i)));
        hair.setAttribute('x2', String(x(i)));
        hair.setAttribute('visibility', 'visible');
        const bounds = svg.getBoundingClientRect();
        showTooltip(new DOMRect(bounds.left + x(i), bounds.top + y(value) - 6, 0, 12), `${i + 1}. çözüm`, [
          { value: `${value.toFixed(1).replace('.', ',')} dk`, label: `${data.main.name} ${data.main.notes[i] ?? ''}`, series: 1 },
          ...data.others.flatMap((line) => (line.points[i] === undefined ? [] : [{ value: `${line.points[i]!.toFixed(1).replace('.', ',')} dk`, label: line.name }])),
        ]);
      };
      const close = () => {
        hair.setAttribute('visibility', 'hidden');
        hideTooltip();
      };
      zone.addEventListener('pointerenter', open);
      zone.addEventListener('focus', open);
      zone.addEventListener('pointerleave', close);
      zone.addEventListener('blur', close);
      svg.append(zone);
    });
    host.replaceChildren(svg);
  };
  let drawn = 0;
  new ResizeObserver(() => {
    if (Math.abs(host.clientWidth - drawn) < 2) return;
    drawn = host.clientWidth;
    draw();
  }).observe(host);
  return host;
}
