import './assistant.css';
import { AccountStore } from '../account/accounts';
import { watch } from '../app/watch';
import { CameraSource } from '../camera/camera';
import { SyntheticSource } from '../camera/synthetic';
import { SOLVED } from '../cube/facelets';
import { applyMoves } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { voice } from '../guide/phrases.voice';
import { texturedCube } from '../profile/textured';
import { createSolverClient, type SolveResponse } from '../solver/client';
import { createBrowserVoice } from '../speech/browser-voice';
import { browserRecognition, Listener } from '../speech/listener';
import type { SpeechRate } from '../speech/speaker';
import { Tones } from '../speech/tones';
import { WebVoice } from '../speech/web-voice';
import { createLogger, loadEvents, newSession, setParticipant } from '../stats/recorder';
import { memoryStorage } from '../testing/memory-storage';
import { createTapRecognizer } from '../ui/gestures';
import { Assistant, type AssistantState } from './assistant';
import { openCamera } from './media';

const SYNTHETIC_DELAY_MS = 1500;

const HEADINGS: Record<AssistantState, string> = {
  off: 'Başla',
  name: 'Giriş',
  last: 'Giriş',
  near: 'Giriş',
  create: 'Giriş',
  home: 'Hazır',
  calibrate: 'Yüzey tanıtma',
  solve: 'Çözüm',
};

const LABELS: Record<AssistantState, string> = {
  off: 'Sesli Küp. Başlamak için dokunun.',
  name: 'Adınızı söyleyin. Soruyu yeniden duymak için dokunun.',
  last: 'Evet deyin ya da adınızı söyleyin. Soruyu yeniden duymak için dokunun.',
  near: 'Evet ya da hayır deyin. Soruyu yeniden duymak için dokunun.',
  create: 'Evet ya da hayır deyin. Soruyu yeniden duymak için dokunun.',
  home: 'Küpü çözmeye başlamak için dokunun ya da başla deyin.',
  calibrate: 'Görünen yüzeyi kaydetmek için dokunun ya da tamam deyin.',
  solve: 'Son yönergeyi yeniden duymak için dokunun ya da tekrar et deyin.',
};

const MARKUP = `
  <a class="report-link" href="./analiz/">Eğitmen / Jüri Raporu</a>
  <main class="assistant" id="assistant" data-state="off">
    <h1 class="sr-only">Sesli Küp</h1>
    <button id="surface" type="button" aria-describedby="caption">
      <canvas id="view" width="480" height="640" aria-hidden="true"></canvas>
      <span class="center" aria-hidden="true"><span class="pulse"></span><span id="heading"></span><span id="activity"></span></span>
    </button>
    <p id="caption" role="status" aria-live="off"></p>
    <form id="login" class="login" hidden aria-label="Hesaba giriş">
      <label for="login-name">Adınız ve soyadınız</label>
      <input id="login-name" name="name" autocomplete="name" maxlength="32" required>
      <button type="submit">Gir</button>
      <div id="login-accounts" role="group" aria-label="Kayıtlı hesaplar"></div>
    </form>
  </main>`;

/** Sesle yönetilen ana ekran: tarayıcının sesi, mikrofonu ve kamerasını asistana bağlar. */
export function runAssistant(params: URLSearchParams): void {
  document.body.innerHTML = MARKUP;
  const element = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector) as T;
  const root = element('#assistant');
  const surface = element<HTMLButtonElement>('#surface');
  const caption = element('#caption');
  const view = element<HTMLCanvasElement>('#view');
  const form = element<HTMLFormElement>('#login');
  document.title = 'Sesli Küp';
  caption.textContent = voice.idle;

  // --- Ses ---
  let rate: SpeechRate = 'normal';
  const synth = 'speechSynthesis' in window ? window.speechSynthesis : undefined;
  const speaker = new WebVoice(
    synth,
    (text) => new SpeechSynthesisUtterance(text),
    () => createBrowserVoice(() => rate),
  );
  let soundBlocked = false;
  speaker.onBlocked = () => {
    soundBlocked = true;
    // Uygulama konuşamıyor: yazıyı ekran okuyucu okusun.
    caption.setAttribute('aria-live', 'assertive');
    caption.textContent = voice.soundBlocked;
  };
  const tones = new Tones(() => new AudioContext());

  const activity = (name: 'speaking' | 'listening' | 'idle') => {
    root.dataset.activity = name;
    element('#activity').textContent = { speaking: 'Konuşuyorum', listening: 'Dinliyorum', idle: '' }[name];
  };

  const listener = new Listener({
    create: browserRecognition,
    heard: (texts) => void assistant.hear(texts),
    problem: (problem) => void assistant.cannotListen(problem),
    state: (listening) => {
      if (root.dataset.activity !== 'speaking') activity(listening ? 'listening' : 'idle');
    },
  });

  // --- Kamera ---
  const synthetic = params.has('yapay') ? new SyntheticSource(applyMoves(SOLVED, randomScramble(12))) : undefined;
  // Yapay kamerayla yapılan denemeler gerçek kayıtlara karışmaz; sayfa kapanınca silinir.
  const records = synthetic && memoryStorage();
  const camera = new CameraSource();
  let opening: ReturnType<typeof openCamera> | undefined;
  let asked = false;
  let watching = false;
  let cameraOpen = false;
  const open = () => {
    if (synthetic ? cameraOpen : camera.live) return Promise.resolve(undefined);
    opening ??= (synthetic ? Promise.resolve(undefined) : openCamera(camera, !asked)).then((problem) => {
      opening = undefined;
      asked = true;
      cameraOpen = !problem;
      if (cameraOpen && !watching) {
        watching = true;
        const source = synthetic ?? camera;
        // Kapalıyken yapay kamera da görüntü vermez.
        watch(
          {
            start: () => source.start(),
            stop: () => source.stop(),
            get facesUser() {
              return synthetic ? true : camera.facesUser;
            },
            grab: () => (cameraOpen ? source.grab() : null),
            ...(synthetic ? {} : { drawPreview: (canvas: HTMLCanvasElement) => camera.drawPreview(canvas) }),
          },
          view,
          (reading) => assistant.frame(reading),
          texturedCube.vision,
        );
      }
      return problem;
    });
    return opening;
  };
  const close = () => {
    cameraOpen = false;
    camera.stop();
    view.getContext('2d')?.clearRect(0, 0, view.width, view.height);
  };

  // --- Çözücü ---
  const worker = new Worker(new URL('../solver/solver.worker.ts', import.meta.url), { type: 'module' });
  const solver = createSolverClient((request) => worker.postMessage(request));
  worker.onmessage = (event: MessageEvent<SolveResponse>) => solver.receive(event.data);

  const accounts = new AccountStore(records);
  const assistant = new Assistant({
    say: async (text) => {
      if (!soundBlocked) caption.textContent = text;
      // Konuşurken mikrofon kapanır; asistan kendi sözünü komut sanmaz.
      listener.hold();
      activity('speaking');
      try {
        await speaker.say(text);
      } finally {
        if (root.dataset.activity === 'speaking') activity('idle');
        listener.release();
      }
    },
    setRate: (next) => {
      rate = next;
      speaker.rate = next;
    },
    openCamera: open,
    closeCamera: close,
    switchCamera: async () => {
      camera.facing = camera.facing === 'environment' ? 'user' : 'environment';
      close();
      const problem = await open();
      return problem ?? (camera.facing === 'user' ? 'front' : 'back');
    },
    solve: (facelets) => solver.solve(facelets),
    ding: () => tones.ding(),
    tone: (score) => tones.align(score),
    now: () => performance.now(),
    hearing: () => listener.hearing,
    accounts,
    openLog: ({ name }) => {
      setParticipant(name, records);
      const shared = { cube: 'dokulu', session: newSession(), participant: name, storage: records };
      const ignore = () => {};
      return {
        assistant: createLogger({ ...shared, mode: 'assistant' }) ?? ignore,
        solve: createLogger({ ...shared, mode: 'solve' }) ?? ignore,
      };
    },
    closeLog: () => setParticipant(undefined, records),
    events: () => loadEvents(records),
    captured: (faces) => {
      if (synthetic) setTimeout(() => synthetic.follow(faces), SYNTHETIC_DELAY_MS);
    },
    changed: (state, paused, account) => {
      root.dataset.state = state;
      root.dataset.paused = String(paused);
      element('#heading').textContent = paused ? 'Duraklatıldı' : HEADINGS[state];
      surface.setAttribute('aria-label', paused ? 'Duraklatıldı. Sürdürmek için dokunun ya da devam et deyin.' : LABELS[state]);
      if (account) form.hidden = true;
    },
    typeName: () => {
      const buttons = accounts.list().map(({ name }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = name;
        button.addEventListener('click', () => {
          wake();
          void assistant.loginAs(name);
        });
        return button;
      });
      element('#login-accounts').replaceChildren(...buttons);
      form.hidden = false;
      element('#login-name').focus();
    },
  });
  element('#heading').textContent = HEADINGS.off;
  surface.setAttribute('aria-label', LABELS.off);

  // --- Dokunuş ---
  /** Tarayıcılar sesi, mikrofonu ve ekran kilidini ancak bir dokunuş içinde açar. */
  let awake = false;
  const wake = () => {
    if (!awake || soundBlocked) {
      awake = true;
      speaker.unlock();
      tones.unlock();
    }
    if (soundBlocked) {
      soundBlocked = false;
      caption.setAttribute('aria-live', 'off');
    }
    listener.start();
    void keepScreenOn();
  };

  const taps = createTapRecognizer({
    onTap: () => void assistant.tap(),
    onDoubleTap: () => void assistant.doubleTap(),
    onLongPress: () => void assistant.longPress(),
  });
  let starting = false;
  surface.addEventListener('pointerdown', () => {
    starting = assistant.state === 'off';
    if (!starting) taps.down();
  });
  surface.addEventListener('pointerup', () => {
    if (!starting) taps.up();
  });
  surface.addEventListener('pointercancel', () => taps.cancel());
  surface.addEventListener('contextmenu', (event) => event.preventDefault());
  surface.addEventListener('click', (event) => {
    wake();
    // detail 0: klavye ya da ekran okuyucu; önünde basma olayı yoktur.
    if (assistant.state === 'off' || event.detail === 0) void assistant.tap();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    wake();
    void assistant.loginAs(new FormData(form).get('name')?.toString() ?? '');
  });

  // --- Ekran açık kalsın, geri dönülünce kamera ve mikrofon sürsün ---
  const keepScreenOn = async () => {
    try {
      await navigator.wakeLock?.request('screen');
    } catch {
      // Pil tasarrufunda izin verilmez; uygulama yine çalışır.
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      listener.stop();
      return;
    }
    if (!awake) return;
    listener.start();
    if (assistant.state === 'off') return;
    void keepScreenOn();
    void open();
  });

  // Mikrofon izni önceden verildiyse ilk "başla" da sesle söylenebilir.
  void navigator.permissions
    ?.query({ name: 'microphone' as PermissionName })
    .then((permission) => {
      if (permission.state === 'granted') listener.start();
    })
    .catch(() => {});
}
