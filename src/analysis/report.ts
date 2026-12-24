import { COMMAND_NAMES, type Command } from '../assistant/commands';
import {
  commandCounts,
  moveSteps,
  people,
  recognition,
  scanSteps,
  solveAttempts,
  type Accuracy,
  type StepStat,
} from '../stats/analysis';
import type { StatEvent } from '../stats/summary';

export type Source = 'gercek' | 'demo';

export const commandName = (command: string): string => COMMAND_NAMES[command as Command] ?? command;

/** Süreyi yazar: "4:12" (dakika:saniye). */
export function clock(ms: number | null): string {
  if (ms === null) return '—';
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function percentText(ratio: number | null): string {
  return ratio === null ? '—' : `%${Math.round(ratio * 100)}`;
}

export function seconds(ms: number | null): string {
  return ms === null ? '—' : `${(ms / 1000).toFixed(1).replace('.', ',')} sn`;
}

/** İlk çözümden son çözüme değişim oranı (−0,4: yüzde kırk kısaldı); iki çözüm yoksa null. */
export function change(firstMs: number | null, lastMs: number | null, completed: number): number | null {
  return completed < 2 || !firstMs || lastMs === null ? null : lastMs / firstMs - 1;
}

export function changeText(ratio: number | null): string {
  if (ratio === null) return '—';
  const percent = Math.round(Math.abs(ratio) * 100);
  return percent === 0 ? 'değişmedi' : `%${percent} ${ratio < 0 ? 'kısaldı' : 'uzadı'}`;
}

function cell(value: string | number): string {
  let text = String(value);
  // Hesap tablosu, = + - @ ile başlayan adı formül sanmasın.
  if (typeof value === 'string' && /^[=+\-@\t]/.test(text)) text = `'${text}`;
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const minutesCell = (ms: number | null) => (ms === null ? '' : (ms / 60_000).toFixed(2).replace('.', ','));
const secondsCell = (ms: number | null) => (ms === null ? '' : (ms / 1000).toFixed(1).replace('.', ','));
const percentCell = (ratio: number | null) => (ratio === null ? '' : (ratio * 100).toFixed(1).replace('.', ','));

/**
 * Raporun CSV'si. Türkçe Excel sütunları noktalı virgülle ayırır, ondalığı virgülle yazar.
 * Her satır verinin türünü taşır: demo satırları kopyalansa da demo olduğu görünür.
 */
export function reportCsv(events: readonly StatEvent[], source: Source, rename: (name: string) => string = (n) => n): string {
  const kind = source === 'demo' ? 'DEMO' : 'GERÇEK';
  const lines: string[] = [];
  const section = (title: string, header: string[], rows: (string | number)[][]) => {
    lines.push(cell(title), ['Veri türü', ...header].map(cell).join(';'));
    for (const row of rows) lines.push([kind, ...row].map(cell).join(';'));
    lines.push('');
  };
  if (source === 'demo') lines.push('DEMO VERİSİ: Bu rapor örnek amaçlı üretilmiş verilerden oluşur; gerçek kullanıcı ölçümü değildir.', '');

  section(
    'Kişiler',
    ['Kişi', 'Oturum', 'Deneme', 'Tamamlanan küp', 'İlk çözüm (dk)', 'Son çözüm (dk)', 'En iyi (dk)', 'Ortalama (dk)', 'Değişim (%)', 'Yanlış hamle', 'İpucu'],
    people(events).map((p) => [
      rename(p.participant), p.sessions, p.attempts, p.completed, minutesCell(p.firstMs), minutesCell(p.lastMs),
      minutesCell(p.bestMs), minutesCell(p.averageMs), percentCell(change(p.firstMs, p.lastMs, p.completed)), p.wrong, p.hints,
    ]),
  );
  section(
    'Denemeler',
    ['Kişi', 'Tarih', 'Süre (dk)', 'Tamamlandı', 'Doğru hamle', 'Yanlış hamle', 'İpucu', 'Tekrar', 'Yeniden tarama'],
    solveAttempts(events).map((a) => [
      rename(a.participant), new Date(a.start).toLocaleString('tr-TR'), minutesCell(a.durationMs), a.completed ? 'evet' : 'hayır',
      a.correct, a.wrong, a.hints, a.repeats, a.rescans,
    ]),
  );
  const steps = (rows: StepStat[]) => rows.map((s) => [s.label, s.count, secondsCell(s.averageMs), s.troubles]);
  section('Tarama adımları', ['Adım', 'Kaç kez', 'Ortalama süre (sn)', 'Yönlendirme'], steps(scanSteps(events)));
  section('Hamleler', ['Katman', 'Kaç kez', 'Ortalama süre (sn)', 'Yanlış hamle'], steps(moveSteps(events)));
  const seen = recognition(events);
  const accuracy = (label: string, value: Accuracy) => [label, value.ok, value.total, percentCell(value.ratio)];
  section('Yüzey tanıma', ['Ölçüm', 'Doğru', 'Toplam', 'Doğruluk (%)'], [
    accuracy('Çözümde kare tanıma', seen.scan),
    accuracy('Yüzey tanıtma (ayrılmış okumalar)', seen.calibration),
    accuracy('İlk taramada okunan küp', seen.firstTry),
    ...seen.surfaces.map((s) => accuracy(s.name, s)),
  ]);
  section('Komutlar', ['Komut', 'Sesle', 'Dokunarak'], commandCounts(events).map((c) => [commandName(c.command), c.voice, c.touch]));
  return `\uFEFF${lines.join('\r\n')}`;
}
