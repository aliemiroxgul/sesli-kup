// Ses paketi: uygulamanın sabit cümlelerini Ahenk Cep'le önceden seslendirir (public/voice/).
// Telefonda model yalnızca paketteki olmayan cümleleri üretir. Cümle listesi src/speech/phrase-list.ts'ten gelir;
// metin değişince bu betik yeniden çalıştırılır, var olan dosyalar atlanır, kullanılmayanlar silinir.
//
//   npm run voice            (ffmpeg gerekir: MP3'e çevirmek için)
//
// Telefondaki model aynı tohumla (0) aynı konuşmacıyı üretir; hız için 12 adım kullandığından
// canlı cümleler paketteki 16 adımlık cümlelerden çok az farklı duyulabilir.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const MODEL = join(ROOT, 'public/models/ahenk-cep');
const OUT = join(ROOT, 'public/voice');
const INDEX = join(OUT, 'index.json');

export const fileName = (text) => `${createHash('sha1').update(text).digest('hex').slice(0, 12)}.mp3`;

function wav(audio, sampleRate) {
  const buf = Buffer.alloc(44 + audio.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + audio.length * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(audio.length * 2, 40);
  for (let i = 0; i < audio.length; i++) {
    buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(audio[i] * 32767))), 44 + i * 2);
  }
  return buf;
}

function toMp3(input, output) {
  return new Promise((resolve, reject) => {
    // Konuşma için 24 kHz tek kanal 32 kbit/s yeterli; paket küçük kalır.
    const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-i', input, '-ac', '1', '-ar', '24000', '-b:a', '32k', output]);
    ff.on('error', reject);
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}`))));
  });
}

/** İşçi: kendisine verilen cümleleri seslendirir. */
async function work(texts) {
  const ort = await import('onnxruntime-web');
  const { CepEngine } = await import(pathToFileURL(join(ROOT, 'src/speech/ahenk/engine.js')).href);
  const { prepare } = await import(pathToFileURL(join(ROOT, 'src/speech/ahenk/front-native.js')).href);
  const manifest = JSON.parse(readFileSync(join(MODEL, 'ahenk-cep.json'), 'utf8'));
  ort.env.wasm.numThreads = 1;
  const sessions = {};
  for (const graph of ['text', 'cond', 'step', 'decoder']) {
    sessions[graph] = await ort.InferenceSession.create(readFileSync(join(MODEL, manifest.files[graph].f16.file)));
  }
  const engine = new CepEngine(ort, sessions, manifest, (text, speed) => prepare(text, speed, manifest.vocab));
  const temp = join(tmpdir(), `sesli-kup-${process.pid}.wav`);
  for (const text of texts) {
    const { audio, sampleRate } = await engine.say(text, { seed: 0 });
    writeFileSync(temp, wav(audio, sampleRate));
    await toMp3(temp, join(OUT, fileName(text)));
    process.stdout.write('.');
  }
  rmSync(temp, { force: true });
}

async function main() {
  const { runnerImport } = await import('vite');
  const { module } = await runnerImport('./src/speech/phrase-list.ts');
  const texts = module.allPhrases();
  mkdirSync(OUT, { recursive: true });

  const missing = texts.filter((text) => !existsSync(join(OUT, fileName(text))));
  console.log(`${texts.length} cümle, ${missing.length} tanesi üretilecek.`);

  const workers = Math.max(1, Math.min(missing.length, cpus().length - 2));
  const slices = Array.from({ length: workers }, (_, w) => missing.filter((_, i) => i % workers === w));
  await Promise.all(
    slices.map(
      (slice) =>
        new Promise((resolve, reject) => {
          const child = spawn(process.execPath, [import.meta.filename, '--work'], { stdio: ['pipe', 'inherit', 'inherit'] });
          child.stdin.end(JSON.stringify(slice));
          child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`işçi ${code} ile bitti`))));
        }),
    ),
  );

  const index = Object.fromEntries(texts.map((text) => [text, fileName(text)]));
  const used = new Set(Object.values(index));
  for (const file of readdirSync(OUT)) {
    if (file.endsWith('.mp3') && !used.has(file)) rmSync(join(OUT, file));
  }
  writeFileSync(INDEX, `${JSON.stringify(index)}\n`);
  console.log(`\nHazır: ${texts.length} cümle, ${INDEX}`);
}

if (process.argv.includes('--work')) {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => (input += chunk));
  process.stdin.on('end', () => work(JSON.parse(input)).catch((error) => {
    console.error(error);
    process.exit(1);
  }));
} else {
  await main();
}
