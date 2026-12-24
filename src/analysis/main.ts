import './analysis.css';
import {
  commandCounts,
  moveSteps,
  people,
  recognition,
  scanSteps,
  solveAttempts,
  type Accuracy,
  type Person,
  type StepStat,
} from '../stats/analysis';
import { clearDemo, loadDemo, saveDemo } from '../stats/demo-data';
import { loadEvents } from '../stats/recorder';
import type { StatEvent } from '../stats/summary';
import { bars, curve, h, legend, table, tableView } from './charts';
import { change, changeText, clock, commandName, percentText, reportCsv, seconds, type Source } from './report';

const DAY = 86_400_000;

const view = {
  source: (loadEvents().length === 0 && loadDemo().length > 0 ? 'demo' : 'gercek') as Source,
  person: '',
  days: 0,
  anonymous: false,
};
let message = '';

const average = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const comma = (value: number) => value.toFixed(1).replace('.', ',');

function card(title: string, note: string, ...content: Node[]): HTMLElement {
  return h('section', { class: 'card' }, h('h2', {}, title), h('p', { class: 'note' }, note), ...content);
}

const empty = (text: string) => h('p', { class: 'empty' }, text);

function tile(label: string, value: string, note: string): HTMLElement {
  return h('div', { class: 'tile' }, h('dt', {}, label), h('dd', {}, h('span', { class: 'figure' }, value), h('span', { class: 'note' }, note)));
}

function tiles(events: readonly StatEvent[], persons: readonly Person[]): HTMLElement {
  const total = (pick: (p: Person) => number) => persons.reduce((sum, p) => sum + pick(p), 0);
  const attempts = total((p) => p.attempts);
  const learners = persons.filter((p) => p.completed >= 2);
  // Kişilerin değişim oranlarının ortalaması: çok çözen kişi sonucu tek başına belirlemesin.
  const changes = learners.map((p) => change(p.firstMs, p.lastMs, p.completed) ?? 0);
  const seen = recognition(events);
  const ofCells = (a: Accuracy, what: string) => (a.total === 0 ? 'Henüz ölçüm yok' : `${a.total} ${what}`);
  return h(
    'dl',
    { class: 'tiles' },
    tile('Toplam oturum', String(total((p) => p.sessions)), `${persons.length} kişi`),
    tile('Tamamlanan küp', String(total((p) => p.completed)), `${attempts} denemeden`),
    tile('İlkten son çözüme', changes.length ? changeText(average(changes)) : '—', changes.length ? `En az iki kez çözen ${learners.length} kişinin ortalaması` : 'En az iki çözüm gerekir'),
    tile('Yüzey tanıma', percentText(seen.scan.ratio), ofCells(seen.scan, 'kare okundu')),
    tile('Kalibrasyon doğruluğu', percentText(seen.calibration.ratio), ofCells(seen.calibration, 'ayrılmış okuma')),
  );
}

function comparison(persons: readonly Person[], name: (n: string) => string): HTMLElement {
  const note = 'Her kişinin ilk ve son tamamladığı çözümün süresi. Duraklatmalar süreye katılmaz.';
  const solved = persons.filter((p) => p.firstMs !== null);
  const details = table(
    'Kişi karşılaştırması',
    ['Kişi', 'Oturum', 'Tamamlanan / deneme', 'İlk', 'Son', 'En iyi', 'Ortalama', 'Değişim', 'Yanlış hamle', 'İpucu'],
    persons.map((p) => [
      name(p.participant), String(p.sessions), `${p.completed} / ${p.attempts}`, clock(p.firstMs), clock(p.lastMs), clock(p.bestMs),
      clock(p.averageMs), changeText(change(p.firstMs, p.lastMs, p.completed)), String(p.wrong), String(p.hints),
    ]),
  );
  if (solved.length === 0) return card('Kişi karşılaştırması', note, empty('Henüz tamamlanan çözüm yok.'), details);
  const names = ['Son çözüm', 'İlk çözüm'];
  return card(
    'Kişi karşılaştırması',
    note,
    legend(names),
    bars('Kişilere göre son ve ilk çözüm süresi', solved.map((p) => ({
      label: name(p.participant),
      values: [p.lastMs, p.completed > 1 ? p.firstMs : null],
      texts: [`${clock(p.lastMs)} dk`, p.completed > 1 ? `${clock(p.firstMs)} dk` : 'tek çözüm'],
    })), names),
    details,
  );
}

function progress(events: readonly StatEvent[], persons: readonly Person[], name: (n: string) => string): HTMLElement {
  const attempts = solveAttempts(events).filter((attempt) => attempt.completed);
  const lines = persons
    .map((p) => ({ name: name(p.participant), points: attempts.filter((a) => a.participant === p.participant).map((a) => a.durationMs / 60_000) }))
    .filter((line) => line.points.length > 0);
  const title = 'Öğrenme ilerlemesi';
  if (lines.length === 0) return card(title, 'Tamamlanan her çözümün süresi, sırasıyla.', empty('Henüz tamamlanan çözüm yok.'));
  if (lines.length === 1) {
    const only = lines[0]!;
    return card(
      title,
      `${only.name}: tamamlanan her çözümün süresi (dakika). Aşağı inen çizgi hızlanmayı gösterir.`,
      curve(`${only.name} için çözüm süreleri`, { main: { ...only, notes: [] }, others: [] }),
      tableView(title, ['Çözüm', 'Süre (dk)'], only.points.map((value, i) => [`${i + 1}.`, comma(value)])),
    );
  }
  const longest = Math.max(...lines.map((line) => line.points.length));
  const steps = Array.from({ length: longest }, (_, i) => lines.flatMap((line) => line.points[i] ?? []));
  const people = steps.map((values) => `(${values.length} kişi)`);
  return card(
    title,
    'Kalın çizgi, o sıradaki çözümü tamamlayanların ortalaması (dakika); ince çizgiler tek tek kişiler. Sağa doğru kişi sayısı azalabilir.',
    curve('Çözüm sırasına göre ortalama süre', { main: { name: 'ortalama', points: steps.map(average), notes: people }, others: lines }),
    tableView(title, ['Çözüm', 'Ortalama (dk)', ...lines.map((line) => line.name)], steps.map((values, i) => [
      `${i + 1}. ${people[i]}`, comma(average(values)), ...lines.map((line) => (line.points[i] === undefined ? '—' : comma(line.points[i]!))),
    ])),
  );
}

function difficulty(title: string, note: string, trouble: string, steps: readonly StepStat[]): HTMLElement {
  if (steps.every((step) => step.count === 0)) return card(title, note, empty('Henüz ölçüm yok.'));
  const slowest = steps.reduce((a, b) => ((b.averageMs ?? 0) > (a.averageMs ?? 0) ? b : a));
  return card(
    title,
    `${note} En uzun süren: ${slowest.label.toLocaleLowerCase('tr')}.`,
    h('div', { class: 'pair' },
      h('div', {}, h('h3', {}, 'Ortalama süre'), bars(`${title}: ortalama süre`, steps.map((step) => ({ label: step.label, values: [step.averageMs], texts: [seconds(step.averageMs)] })), ['Ortalama süre'])),
      h('div', {}, h('h3', {}, trouble), bars(`${title}: ${trouble}`, steps.map((step) => ({ label: step.label, values: [step.troubles], texts: [String(step.troubles)] })), [trouble], { firstSeries: 2 })),
    ),
    tableView(title, ['Adım', 'Kaç kez', 'Ortalama süre', trouble], steps.map((step) => [step.label, String(step.count), seconds(step.averageMs), String(step.troubles)])),
  );
}

function accuracyCard(events: readonly StatEvent[]): HTMLElement {
  const seen = recognition(events);
  const title = 'Dokunsal yüzey tanıma ve kalibrasyon';
  const note = 'Her kare, renk ve doku ölçümüyle tek başına tanınır; sonuç, geçerli küpün gerektirdiği yüzeyle karşılaştırılır. Kalibrasyon, imzaya katılmayan okumalarla ölçülür.';
  if (seen.scan.total === 0 && seen.calibration.total === 0) return card(title, note, empty('Henüz ölçüm yok.'));
  const rows: [string, Accuracy][] = [
    ['Çözümde kare tanıma', seen.scan],
    ['Kalibrasyon', seen.calibration],
    ['İlk taramada okunan küp', seen.firstTry],
  ];
  const surfaces = [...seen.surfaces].sort((a, b) => a.ratio - b.ratio);
  const accuracyBars = (label: string, items: readonly { label: string; ratio: number | null }[]) =>
    bars(label, items.map((item) => ({ label: item.label, values: [item.ratio], texts: [percentText(item.ratio)] })), ['Doğruluk'], { max: 1 });
  return card(
    title,
    note,
    h('div', { class: 'pair' },
      h('div', {}, h('h3', {}, 'Genel'), accuracyBars('Genel doğruluk', rows.map(([label, value]) => ({ label, ratio: value.ratio })))),
      h('div', {}, h('h3', {}, 'Yüzeye göre'), surfaces.length ? accuracyBars('Yüzeye göre doğruluk', surfaces.map((x) => ({ label: x.name, ratio: x.ratio }))) : empty('Henüz ölçüm yok.')),
    ),
    tableView(title, ['Ölçüm', 'Doğru', 'Toplam', 'Doğruluk'], [
      ...rows.map(([label, value]) => [label, String(value.ok), String(value.total), percentText(value.ratio)]),
      ...surfaces.map((x) => [x.name, String(x.ok), String(x.total), percentText(x.ratio)]),
    ]),
  );
}

function commandsCard(events: readonly StatEvent[]): HTMLElement {
  const counts = commandCounts(events);
  const title = 'Sesli komut ve ipucu kullanımı';
  if (counts.length === 0) return card(title, 'Hangi komutun kaç kez verildiği.', empty('Henüz komut kaydı yok.'));
  const spoken = counts.reduce((sum, c) => sum + c.voice, 0);
  const total = counts.reduce((sum, c) => sum + c.voice + c.touch, 0);
  const names = ['Sesle', 'Dokunarak'];
  return card(
    title,
    `${total} komutun ${percentText(spoken / total)} kadarı sesle verildi.`,
    legend(names),
    bars(title, counts.map((c) => ({ label: commandName(c.command), values: [c.voice, c.touch], texts: [String(c.voice + c.touch)] })), names, { stacked: true }),
    tableView(title, ['Komut', ...names], counts.map((c) => [commandName(c.command), String(c.voice), String(c.touch)])),
  );
}

function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = h('a', { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function button(text: string, action: () => void, kind = ''): HTMLButtonElement {
  const element = h('button', { type: 'button', class: kind }, text);
  element.addEventListener('click', action);
  return element;
}

function select(label: string, value: string, options: readonly (readonly [string, string])[], change: (value: string) => void): HTMLElement {
  const input = h('select', {}, ...options.map(([id, text]) => h('option', { value: id }, text)));
  input.value = value;
  input.addEventListener('change', () => {
    change(input.value);
    render(label);
  });
  return h('label', { class: 'filter' }, label, input);
}

/** `focus`: yeniden çizimden sonra odağın döneceği süzgecin adı. */
function render(focus?: string): void {
  const demo = view.source === 'demo';
  const all = demo ? loadDemo() : loadEvents();
  const from = view.days ? Date.now() - view.days * DAY : 0;
  const inPeriod = all.filter((event) => event.time >= from);
  const everyone = [...new Set(all.map((event) => event.participant))].sort((a, b) => a.localeCompare(b, 'tr'));
  if (!everyone.includes(view.person)) view.person = '';
  const events = view.person ? inPeriod.filter((event) => event.participant === view.person) : inPeriod;
  const name = (participant: string) => (view.anonymous ? `Kişi ${everyone.indexOf(participant) + 1}` : participant);
  const persons = people(events);
  const stamp = new Date().toLocaleDateString('sv-SE');

  const anonymous = h('input', { type: 'checkbox' });
  anonymous.checked = view.anonymous;
  anonymous.addEventListener('change', () => {
    view.anonymous = anonymous.checked;
    render('İsimleri gizle');
  });

  const header = h(
    'header',
    { class: 'page-header' },
    h('div', {}, h('h1', {}, 'Öğrenme analizi'), h('p', { class: 'note' }, `Sesli Küp · Eğitmen ve jüri raporu · ${new Date().toLocaleDateString('tr-TR', { dateStyle: 'long' })}`)),
    h('div', { class: 'actions' },
      button('Raporu indir (CSV)', () => download(`sesli-kup-raporu${demo ? '-DEMO' : ''}-${stamp}.csv`, reportCsv(events, view.source, name)), 'primary'),
      button('Yazdır / PDF', () => window.print()),
      demo
        ? button('Demo verisini kaldır', () => {
            clearDemo();
            view.source = 'gercek';
            message = 'Demo verisi kaldırıldı.';
            render();
          })
        : button('Jüri Demo Verisi Yükle', () => {
            try {
              saveDemo();
              view.source = 'demo';
              message = 'Demo verisi yüklendi.';
            } catch {
              message = 'Tarayıcı deposu dolu ya da kapalı; demo verisi yüklenemedi.';
            }
            render();
          }),
    ),
  );
  const filters = h(
    'div',
    { class: 'filters', role: 'group', 'aria-label': 'Süzgeçler' },
    select('Dönem', String(view.days), [['0', 'Tüm zamanlar'], ['7', 'Son 7 gün'], ['30', 'Son 30 gün']], (value) => (view.days = Number(value))),
    select('Kişi', view.person, [['', 'Herkes'], ...everyone.map((id) => [id, name(id)] as const)], (value) => (view.person = value)),
    ...(loadDemo().length > 0
      ? [select('Veri', view.source, [['gercek', 'Gerçek kayıtlar'], ['demo', 'Demo verisi']], (value) => (view.source = value as Source))]
      : []),
    h('label', { class: 'filter check' }, anonymous, 'İsimleri gizle'),
  );

  const content = events.length === 0
    ? [h('section', { class: 'card blank' }, h('h2', {}, 'Henüz kayıt yok'), h('p', {}, 'Bir kullanıcı ana ekranda hesabına girip küp çözdüğünde ölçümler burada görünür. Panelin dolu halini görmek için demo verisini yükleyebilirsiniz.'))]
    : [
        tiles(events, persons),
        comparison(persons, name),
        progress(events, persons, name),
        difficulty('Taramada zorlanılan yüzeyler', 'Yüzeyin kameraya gösterilip okunmasına kadar geçen süre ve gereken sesli yönlendirme sayısı.', 'Yönlendirme sayısı', scanSteps(events)),
        difficulty('Zorlanılan hamleler', 'İstenen hamlenin söylenmesinden yapılmasına kadar geçen süre ve o hamlede yapılan yanlışlar.', 'Yanlış hamle', moveSteps(events).filter((step) => step.count > 0)),
        accuracyCard(events),
        commandsCard(events),
      ];

  document.body.replaceChildren(
    h('main', { class: 'page', id: 'main' },
      header,
      ...(demo ? [h('p', { class: 'demo-banner', role: 'note' }, h('strong', {}, 'DEMO VERİSİ.'), ' Bu sayfadaki sayılar örnek amaçlı üretildi; gerçek kullanıcı ölçümü değildir.')] : []),
      filters,
      h('p', { class: 'sr-only', role: 'status' }, message),
      ...content,
      h('footer', {},
        h('p', {}, 'Kayıtlar yalnızca bu cihazın bu tarayıcısında durur. Tarayıcı verileri silinirse kayıtlar da silinir.'),
        h('nav', { 'aria-label': 'Diğer sayfalar' },
          h('a', { href: '../' }, 'Sesli ana ekran'), h('a', { href: '../?menu' }, 'Öğren modu ve sanal küp'), h('a', { href: '../?istatistik' }, 'Ham olay kayıtları')),
      ),
    ),
  );
  message = '';
  if (focus) {
    const control = [...document.querySelectorAll<HTMLElement>('.filter')].find((label) => label.textContent?.startsWith(focus));
    control?.querySelector<HTMLElement>('select, input')?.focus();
  }
}

render();
