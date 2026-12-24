// Denek raporu: istatistik sayfasından (?istatistik) indirilen JSON dosyalarını birleştirir ve
// denek ve ders başına özet çıkarır. Özet hesabı uygulamadakiyle aynıdır (src/stats/summary.ts).
//
//   npm run rapor -- denek-kaydi-2026-12-21.json [başka dosyalar veya klasörler…]
//
// Çıktı `rapor/` klasörüne yazılır (git'e girmez):
//   rapor.md          okunur özet: her denek için dersler, karar, öğrenme eğrisi
//   ders-ozeti.csv    denek × ders tablosu (Excel/LibreOffice)
//   coz-ozeti.csv     Çöz modu tablosu
//   olaylar.csv       birleştirilmiş ham olaylar

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  eventsToCsv,
  LESSON_COLUMNS,
  LESSON_TITLES,
  LEVEL_NAMES,
  lessonRow,
  minutes,
  percent,
  SOLVE_COLUMNS,
  solveRow,
  summarize,
  toCsv,
} from '../src/stats/summary.ts';

const OUT = 'rapor';
const BOM = '\uFEFF';

/** Verilen dosya ve klasörlerdeki bütün .json dosyaları. */
function inputFiles(args) {
  return args.flatMap((path) => {
    if (!existsSync(path)) {
      console.error(`Bulunamadı: ${path}`);
      process.exitCode = 1;
      return [];
    }
    if (statSync(path).isDirectory()) {
      return readdirSync(path).filter((name) => name.endsWith('.json')).map((name) => join(path, name));
    }
    return [path];
  });
}

/** Dosyaları okur; aynı olay iki dosyada varsa (iki kez indirilmiş kayıt) bir kez sayılır. */
function readEvents(files) {
  const seen = new Set();
  const events = [];
  for (const file of files) {
    let list;
    try {
      list = JSON.parse(readFileSync(file, 'utf8'));
    } catch (error) {
      console.error(`Okunamadı (${file}): ${error.message}`);
      process.exitCode = 1;
      continue;
    }
    if (!Array.isArray(list)) {
      console.error(`Denek kaydı değil: ${file}`);
      process.exitCode = 1;
      continue;
    }
    for (const event of list) {
      const key = `${event.time}|${event.participant}|${event.session}|${event.type}|${event.move ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      events.push(event);
    }
  }
  return events.sort((a, b) => a.time - b.time);
}

function mdTable(columns, rows) {
  const line = (cells) => `| ${cells.map((cell) => String(cell).replace(/\|/g, '\\|')).join(' | ')} |`;
  return [line(columns), line(columns.map(() => '---')), ...rows.map(line)].join('\n');
}

/** Öğrenme eğrisi cümlesi: ilk ve son denemenin doğruluğu ve süresi. */
function curve(stats) {
  if (stats.attempts < 2) return 'tek deneme';
  const parts = [];
  if (stats.firstAccuracy !== null && stats.lastAccuracy !== null) {
    const diff = Math.round((stats.lastAccuracy - stats.firstAccuracy) * 100);
    parts.push(`doğruluk ${percent(stats.firstAccuracy)} → ${percent(stats.lastAccuracy)} (${diff >= 0 ? '+' : ''}${diff} puan)`);
  }
  parts.push(`süre ${minutes(stats.firstDurationMs)} → ${minutes(stats.lastDurationMs)}`);
  return parts.join(', ');
}

function markdown(events, summary) {
  const participants = [...new Set(events.map((event) => event.participant))].sort();
  const first = events[0] ? new Date(events[0].time).toLocaleString('tr-TR') : '—';
  const last = events.at(-1) ? new Date(events.at(-1).time).toLocaleString('tr-TR') : '—';
  const lines = [
    '# Denek raporu',
    '',
    `Olay sayısı: ${events.length} · Denek sayısı: ${participants.length} · Kayıt aralığı: ${first} – ${last}`,
    '',
    'Karar kuralı (ders başına): **öğrendi** = dersi "kendin yap" düzeyinde geçti; **zorlandı** = bitirmedi ve',
    '"birlikte yapalım" önerildi ya da denetimden 3 kez kaldı; **kısmen** = bitirmedi ama "ipucuyla yap" düzeyine',
    'çıktı; **bitiremedi** = "birlikte yap" düzeyinde kaldı. Doğruluk = doğru / (doğru + yanlış) hamle; köprü',
    '("kalanını birlikte bitirelim") hamleleri sayılmaz.',
    '',
  ];
  for (const participant of participants) {
    const lessons = summary.lessons.filter((stats) => stats.participant === participant);
    const solves = summary.solves.filter((stats) => stats.participant === participant);
    const cubes = [...new Set(events.filter((event) => event.participant === participant).map((event) => event.cube))];
    lines.push(`## Denek ${participant}`, '', `Küp: ${cubes.join(', ')}`, '');
    if (lessons.length > 0) {
      const learned = lessons.filter((stats) => stats.verdict === 'öğrendi').length;
      lines.push(`Öğrendiği ders: ${learned} / ${lessons.length} denenen ders.`, '');
      lines.push(
        mdTable(
          ['Ders', 'Karar', 'En yüksek düzey', 'Deneme', 'Süre', 'Doğruluk', 'İpucu', 'Tekrar', 'Denetim kaldı', 'Öğrenme eğrisi'],
          lessons.map((stats) => [
            `${stats.lesson} ${LESSON_TITLES[stats.lesson] ?? ''}`.trim(),
            stats.verdict,
            LEVEL_NAMES[stats.maxLevel],
            stats.attempts,
            minutes(stats.durationMs),
            `${percent(stats.accuracy)} (${stats.correct}/${stats.correct + stats.wrong})`,
            stats.hints,
            stats.repeats,
            stats.auditFail,
            curve(stats),
          ]),
        ),
        '',
      );
    }
    for (const stats of solves) {
      lines.push(
        `Çöz modu: ${stats.attempts} deneme, ${stats.completed} tamamlandı, ${minutes(stats.durationMs)}, doğruluk ${percent(stats.accuracy)} ` +
          `(${stats.correct} doğru, ${stats.wrong} yanlış), ${stats.hints} ipucu, ${stats.repeats} tekrar, ${stats.rescans} tarama tekrarı.`,
        '',
      );
    }
  }
  return lines.join('\n');
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Kullanım: npm run rapor -- denek-kaydi.json [başka dosyalar veya klasörler…]');
  process.exit(1);
}
const events = readEvents(inputFiles(args));
const summary = summarize(events);
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'rapor.md'), markdown(events, summary));
writeFileSync(join(OUT, 'ders-ozeti.csv'), BOM + toCsv(LESSON_COLUMNS, summary.lessons.map(lessonRow)));
writeFileSync(join(OUT, 'coz-ozeti.csv'), BOM + toCsv(SOLVE_COLUMNS, summary.solves.map(solveRow)));
writeFileSync(join(OUT, 'olaylar.csv'), BOM + eventsToCsv(events));
console.log(`${events.length} olay, ${summary.lessons.length} ders özeti, ${summary.solves.length} çözüm özeti → ${OUT}/`);
