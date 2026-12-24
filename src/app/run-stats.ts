import './stats.css';
import { clearEvents, currentParticipant, loadEvents } from '../stats/recorder';
import {
  eventsToCsv,
  LESSON_COLUMNS,
  lessonRow,
  SOLVE_COLUMNS,
  solveRow,
  summarize,
  toCsv,
} from '../stats/summary';

// İstatistik sayfası (?istatistik): bu cihazda tutulan denek kaydının özeti ve dışa aktarımı.
// Deneyi yürüten kişi içindir; ekran okuyucuyla da kullanılabilir.

function escape(text: string): string {
  return text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char] as string);
}

function table(caption: string, columns: readonly string[], rows: readonly string[][]): string {
  if (rows.length === 0) return `<p>${escape(caption)}: henüz kayıt yok.</p>`;
  const head = columns.map((column) => `<th scope="col">${escape(column)}</th>`).join('');
  const body = rows
    .map((row) => `<tr>${row.map((cell, index) => (index === 0 ? `<th scope="row">${escape(cell)}</th>` : `<td>${escape(cell)}</td>`)).join('')}</tr>`)
    .join('');
  return `<div class="stats-scroll" tabindex="0" role="region" aria-label="${escape(caption)}"><table><caption>${escape(caption)}</caption><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function download(name: string, type: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function runStats(): void {
  const render = () => {
    const events = loadEvents();
    const participant = currentParticipant();
    const { lessons, solves } = summarize(events);
    const stamp = new Date().toISOString().slice(0, 10);
    document.title = 'Denek istatistikleri · Sesli Küp';
    document.body.innerHTML = `
      <main id="main" class="stats-page">
        <h1>Denek istatistikleri</h1>
        <p role="status">${participant ? `Kayıt açık. Denek kodu: <strong>${escape(participant)}</strong>.` : 'Kayıt kapalı. Deneği başlatmak için uygulamayı <code>?denek=KOD</code> adresiyle aç.'} Bu cihazda ${events.length} olay var.</p>
        <form class="stats-form">
          <label for="denek-kodu">Denek kodu</label>
          <input id="denek-kodu" name="denek" autocomplete="off" maxlength="32" value="${escape(participant ?? '')}" placeholder="D01">
          <button type="submit">Kaydı bu kodla aç</button>
          <button type="button" data-action="stop">Kaydı kapat</button>
        </form>
        <p class="stats-actions">
          <button type="button" data-action="json">Ham veriyi indir (JSON)</button>
          <button type="button" data-action="csv">Ham veriyi indir (CSV)</button>
          <button type="button" data-action="summary">Özeti indir (CSV)</button>
          <button type="button" data-action="clear">Bu cihazdaki kaydı sil</button>
        </p>
        <h2>Öğren modu</h2>
        ${table('Ders başına özet', LESSON_COLUMNS, lessons.map(lessonRow))}
        <h2>Çöz modu</h2>
        ${table('Çözüm özeti', SOLVE_COLUMNS, solves.map(solveRow))}
        <p><a href="./">Ana menüye dön</a></p>
      </main>`;

    const form = document.querySelector<HTMLFormElement>('.stats-form');
    form?.addEventListener('submit', (event) => {
      event.preventDefault();
      const code = new FormData(form).get('denek')?.toString().trim() ?? '';
      window.location.search = `?istatistik&denek=${encodeURIComponent(code)}`;
    });
    const act = (name: string, action: () => void) =>
      document.querySelector(`[data-action="${name}"]`)?.addEventListener('click', action);
    act('stop', () => (window.location.search = '?istatistik&denek='));
    act('json', () => download(`denek-kaydi-${stamp}.json`, 'application/json', JSON.stringify(events, null, 1)));
    act('csv', () => download(`denek-kaydi-${stamp}.csv`, 'text/csv;charset=utf-8', `\uFEFF${eventsToCsv(events)}`));
    act('summary', () =>
      download(
        `denek-ozeti-${stamp}.csv`,
        'text/csv;charset=utf-8',
        `\uFEFF${toCsv(LESSON_COLUMNS, lessons.map(lessonRow))}\n${toCsv(SOLVE_COLUMNS, solves.map(solveRow))}`,
      ),
    );
    act('clear', () => {
      if (!window.confirm(`Bu cihazdaki ${events.length} olay silinecek. Önce indirdiğinden emin ol. Silinsin mi?`)) return;
      clearEvents();
      render();
    });
  };
  render();
}
