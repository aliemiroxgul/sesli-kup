import { CameraSource } from '../camera/camera';
import { SyntheticSource } from '../camera/synthetic';
import { SOLVED } from '../cube/facelets';
import { applyMoves } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { createSolverClient, type SolveResponse } from '../solver/client';
import { createPage } from './page';
import { createShell } from './shell';
import { applySettings, readSettings, type AppMode } from './settings';
import { runDemo } from './run-demo';
import { runLab } from './run-lab';
import { runLearn } from './run-learn';
import { runSolve } from './run-solve';
import { selectProfile } from '../profile/select';
import { rememberParticipant } from '../stats/recorder';

// Adres kipleri: (yok) sesli ana ekran · /analiz jüri ve eğitmen paneli · ?menu bütün kiplerin menüsü · ?coz kamerayla çöz · ?demo kamerasız demo · ?deney deney sayfası
// ?denek=KOD deney kaydını bu kodla açar (boş kod kapatır) · ?istatistik denek kaydı özeti ve dışa aktarım
// ?ogren öğren modu · ?dokulu dokulu küp profili · ?yapay kamera yerine yapay küp (kamerasız ve küpsüz deneme için; ?deney ile birlikte de olur)
// Çevrimdışı çalışma: derlenmiş sürümde service worker uygulamayı önbelleğe alır.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

const params = new URLSearchParams(window.location.search);
rememberParticipant(params);
const settings = readSettings();
applySettings(settings);
if (params.has('istatistik')) void import('./run-stats').then(({ runStats }) => runStats());
const mode: AppMode | undefined = params.has('sanal') ? 'sanal' : params.has('demo') ? 'demo' : params.has('deney') ? 'deney' : params.has('ogren') ? 'ogren' : params.has('coz') ? 'coz' : undefined;
// Analiz paneli ayrı sayfadır (analiz/index.html). Tek sayfaya yönlendiren sunucular ve
// `#/analiz` biçimindeki adresler buraya düşer.
const analysis = /\/analiz$/.test(window.location.pathname) || params.has('analiz') || /^#\/?analiz$/.test(window.location.hash);
if (analysis) window.location.replace('./analiz/');
else if (!params.has('istatistik') && !params.has('menu') && !mode) {
  void import('../assistant/run-assistant').then(({ runAssistant }) => runAssistant(params));
} else {
  // Eski kiplerin biçemi yalnızca onlarda yüklenir; ana ekranın kendi biçemi vardır.
  void Promise.all([import('./style.css'), import('./shell.css')]).then(() => {
    if (params.has('istatistik')) return;
    createShell(params, settings, mode);
    // The menu does not initialize the voice model, solver or camera.
    if (mode) startSession(mode);
  });
}

function startSession(mode: AppMode): void {
  if (mode === 'sanal') {
    void import('./run-virtual').then(({runVirtual}) => runVirtual(settings)).catch(() => {
      const root = document.querySelector<HTMLElement>('#virtual-root');
      if (root) {
        root.removeAttribute('aria-busy');
        root.innerHTML = '<p role="alert">3D küp yüklenemedi. Sayfayı yenileyerek yeniden deneyebilirsin.</p>';
      }
    });
    return;
  }
  const page = createPage(settings);
  const profileParams = new URLSearchParams(params);
  if (settings.profile === 'textured') profileParams.set('dokulu', '');
  const profile = selectProfile(profileParams);
  const worker = new Worker(new URL('../solver/solver.worker.ts', import.meta.url), { type: 'module' });
  const solver = createSolverClient((request) => worker.postMessage(request));
  worker.onmessage = (event: MessageEvent<SolveResponse>) => solver.receive(event.data);

  const synthetic = params.has('yapay') ? new SyntheticSource(applyMoves(SOLVED, randomScramble(20))) : undefined;
  const source = synthetic ?? new CameraSource();

  if (mode === 'demo') runDemo(page, solver);
  else if (mode === 'deney') runLab(page, source);
  else if (mode === 'ogren') runLearn(page, source, synthetic, solver, profile);
  else runSolve(page, solver, source, synthetic, profile);
}
