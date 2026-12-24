import { FACES, SOLVED, type Face } from '../cube/facelets';
import { formatMoves, type Move } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { createSolverClient, type SolverClient, type SolveResponse } from '../solver/client';
import { createBrowserVoice } from '../speech/browser-voice';
import { waitForNarration } from '../speech/bounded';
import { CubeScene, CUBE_PALETTE } from '../ui/cube-scene';
import { icon } from './shell';
import type { AppSettings } from './settings';
import { VirtualCubeSession, type VirtualState } from './virtual-session';
import './virtual.css';

const FACE_NAMES: Record<Face,string> = { U:'Üst', R:'Sağ', F:'Ön', D:'Alt', L:'Sol', B:'Arka' };
function describeMove(move: Move): string {
  return `${FACE_NAMES[move.face]} yüzü ${move.turns === 2 ? 'yarım tur' : move.turns === 3 ? 'saat yönünün tersine bir çeyrek tur' : 'saat yönünde bir çeyrek tur'} çevir.`;
}

/** A camera-free sandbox; changing the view never changes the logical cube. */
export function runVirtual(settings: AppSettings): void {
  const root = document.querySelector<HTMLElement>('#virtual-root')!;
  root.innerHTML = `
    <section class="virtual-page" aria-labelledby="virtual-title">
      <div class="virtual-heading"><div><h1 id="virtual-title">Bir dokunuşla, yeni bir olasılık.</h1><p>Küpünü çevir, hamleleri keşfet. Gerçek küp veya kamera gerekmez.</p></div><span class="virtual-mode">${icon('cube')} Canlı 3D küp</span></div>
      <div class="virtual-layout">
        <div class="virtual-stage">
          <div class="virtual-stage-bar"><span id="cube-condition" class="cube-condition">${icon('check')} Çözülmüş küp</span><div class="stage-actions"><button id="shuffle-cube" type="button">${icon('shuffle')} Karıştır</button><button id="reset-cube" type="button" aria-label="Küpü başlangıca sıfırla" title="Küpü başlangıca sıfırla">${icon('reset')}</button></div></div>
          <div class="cube-viewport" id="cube-viewport" tabindex="0" role="img" aria-label="Etkileşimli 3D Rubik küpü. Sürükleyerek veya yön tuşlarıyla bakış açısını değiştir. Home tuşu başlangıç açısına döner."></div>
          <div class="cube-ground" aria-hidden="true"></div>
          <div id="stage-playback" class="stage-playback" hidden><span id="stage-progress"></span><div><button id="stage-next" type="button" aria-label="3D sahnede sıradaki hamle">${icon('step')} Adım</button><button id="stage-play" type="button" aria-label="3D sahnede oynat">${icon('play')} Oynat</button></div></div>
          <div class="virtual-stage-foot"><span>${icon('hand')} Sürükleyerek incele <span class="keyboard-hint">· Yön tuşları</span></span><button id="reset-view" type="button">${icon('reset')} Bakış açısını sıfırla</button></div>
        </div>
        <aside class="virtual-controls" aria-label="Sanal küp kontrolleri">
          <section class="manual-controls"><h2>Bir hamle dene.</h2><p>Çevirmek istediğin yüzü seç.</p><fieldset class="turn-direction"><legend class="sr-only">Hamle yönü</legend><label><input type="radio" name="turn-direction" value="1" checked><span>Saat yönü</span></label><label><input type="radio" name="turn-direction" value="3"><span>Ters yön</span></label></fieldset>
          <div class="face-controls">${FACES.map(face => `<button type="button" data-face="${face}" aria-label="${FACE_NAMES[face]} yüzü çevir"><span class="face-swatch" style="--face-color:${CUBE_PALETTE[face]}" aria-hidden="true"></span><span>${FACE_NAMES[face]}</span><kbd>${face}</kbd></button>`).join('')}</div><p class="face-frame-note">Yönler başlangıç açısına göredir. Ters hamle için Shift + harf tuşunu da kullanabilirsin.</p></section>
          <section class="virtual-solver"><h2>Birlikte çözelim.</h2><p>Çözümü bul, her hamleyi 3D izle.</p><button id="find-solution" class="button primary" type="button">${icon('cube')} Çözüm bul ${icon('arrow')}</button><div class="playback-controls"><button id="next-move" type="button">${icon('step')} Sıradaki hamle</button><button id="play-solution" type="button">${icon('play')} Oynat</button></div></section>
          <div class="virtual-current"><span id="virtual-move-label">İlk hamle senin.</span><p id="virtual-status" role="status" aria-live="polite"></p><span id="virtual-move-count">0 hamle yapıldı</span></div>
        </aside>
      </div>
      <section class="solution-route" aria-labelledby="solution-title"><div><h2 id="solution-title">Çözüm yolu</h2><span id="solution-count">Henüz bir çözüm hazırlanmadı</span></div><ol id="solution-moves" aria-label="Çözüm hamleleri"></ol><p id="solution-empty">Küpü karıştırdıktan sonra “Çözüm bul” ile hamlelerini burada görebilirsin.</p></section>
    </section>`;
  root.removeAttribute('aria-busy');
  const element = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const viewport = element<HTMLDivElement>('cube-viewport');
  const scene = new CubeScene(viewport, () => settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches);
  const shuffle = element<HTMLButtonElement>('shuffle-cube');
  const reset = element<HTMLButtonElement>('reset-cube');
  const find = element<HTMLButtonElement>('find-solution');
  const next = element<HTMLButtonElement>('next-move');
  const play = element<HTMLButtonElement>('play-solution');
  const stageNext = element<HTMLButtonElement>('stage-next');
  const stagePlay = element<HTMLButtonElement>('stage-play');
  const faceButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-face]')];
  const directions = [...root.querySelectorAll<HTMLInputElement>('[name="turn-direction"]')];
  const status = element('virtual-status');
  const movesList = element<HTMLOListElement>('solution-moves');
  let solutionKey = '';
  let speaker: ReturnType<typeof createBrowserVoice> | undefined;
  const unlock = () => {
    if (!settings.speech) return;
    speaker ??= createBrowserVoice();
    speaker.unlock();
  };
  let worker: Worker | undefined;
  let solver: SolverClient | undefined;
  const pending = new Set<(error: Error) => void>();
  const stopSolver = () => {
    worker?.terminate(); worker = undefined; solver = undefined;
    for (const reject of pending) reject(new Error('solver unavailable'));
    pending.clear();
  };
  const solve = (cube: string): Promise<Move[]> => {
    if (!solver) {
      worker = new Worker(new URL('../solver/solver.worker.ts',import.meta.url),{type:'module'});
      solver = createSolverClient(request => worker!.postMessage(request));
      const activeSolver = solver;
      worker.onmessage = (event: MessageEvent<SolveResponse>) => activeSolver.receive(event.data);
      worker.onerror = stopSolver;
    }
    return new Promise((resolve,reject) => {
      // Bound a stalled worker while allowing its first table generation.
      const timer = setTimeout(stopSolver,120_000);
      const fail = (error: Error) => { clearTimeout(timer); pending.delete(fail); reject(error); };
      pending.add(fail);
      solver!.solve(cube).then(moves => {
        clearTimeout(timer); pending.delete(fail); resolve(moves);
      },fail);
    });
  };

  const render = (state: VirtualState) => {
    const animating = state.phase === 'animating', solving = state.phase === 'solving';
    const hasNext = state.cursor < state.solution.length;
    if (!animating) scene.setCube(state.cube);
    shuffle.disabled = reset.disabled = animating;
    find.disabled = animating || solving || state.playing || state.cube === SOLVED;
    find.innerHTML = solving ? `${icon('loading','spinner')} Çözüm hazırlanıyor…` : `${icon('cube')} ${state.error ? 'Yeniden çözüm bul' : 'Çözüm bul'} ${icon('arrow')}`;
    faceButtons.forEach(button => { button.disabled = animating || solving || state.playing; });
    directions.forEach(input => { input.disabled = animating || solving || state.playing; });
    next.disabled = animating || solving || state.playing || !hasNext;
    play.disabled = solving || (!state.playing && (animating || !hasNext));
    play.innerHTML = `${icon(state.playing ? 'pause' : 'play')} ${state.playing ? 'Duraklat' : state.cursor > 0 && hasNext ? 'Devam et' : 'Oynat'}`;
    stageNext.disabled = next.disabled;
    stagePlay.disabled = play.disabled;
    stagePlay.innerHTML = play.innerHTML;
    stagePlay.setAttribute('aria-label',state.playing ? '3D sahnede duraklat' : '3D sahnede oynat');
    element('stage-playback').hidden = state.solution.length === 0;
    element('stage-progress').textContent = `${state.cursor} / ${state.solution.length} hamle`;
    if (status.textContent !== state.note) status.textContent = state.note;
    status.classList.toggle('has-error',state.error);
    element('virtual-move-label').textContent = state.lastMove ? `${formatMoves([state.lastMove])} · ${describeMove(state.lastMove)}` : 'İlk hamle senin.';
    element('virtual-move-count').textContent = `${state.moveCount} hamle yapıldı`;
    const condition = element('cube-condition');
    condition.innerHTML = `${icon(state.cube === SOLVED ? 'check' : 'cube')} ${state.cube === SOLVED ? 'Çözülmüş küp' : 'Karışık küp'}`;
    condition.classList.toggle('is-mixed',state.cube !== SOLVED);
    element('solution-count').textContent = state.solution.length ? `${state.cursor} / ${state.solution.length} hamle tamamlandı` : 'Henüz bir çözüm hazırlanmadı';
    element('solution-empty').hidden = state.solution.length > 0;
    const key = formatMoves(state.solution);
    if (key !== solutionKey) {
      solutionKey = key;
      movesList.replaceChildren(...state.solution.map((move,index) => {
        const item = document.createElement('li');
        item.textContent = formatMoves([move]);
        item.title = `${index+1}. hamle: ${describeMove(move)}`;
        return item;
      }));
    }
    [...movesList.children].forEach((item,index) => {
      item.classList.toggle('is-complete',index < state.cursor);
      item.classList.toggle('is-current',index === state.cursor);
      if (index === state.cursor) item.setAttribute('aria-current','step'); else item.removeAttribute('aria-current');
    });
  };
  const session = new VirtualCubeSession({
    solve,
    animate: async (move,before,after) => {
      const speech = settings.speech && speaker ? waitForNarration(speaker.say(describeMove(move)), () => { void speaker?.say(''); }) : undefined;
      await Promise.all([scene.turn(move,before,after),speech]);
    },
    changed: render,
  });
  render(session.state);
  shuffle.addEventListener('click',() => { session.shuffle(randomScramble(20)); });
  reset.addEventListener('click',() => session.reset());
  element('reset-view').addEventListener('click',() => scene.resetView());
  find.addEventListener('click',() => { void session.prepare(); });
  const showStage = () => {
    if (matchMedia('(max-width: 1000px)').matches) viewport.scrollIntoView({block:'center',behavior:'instant'});
  };
  next.addEventListener('click',() => { unlock(); showStage(); void session.next(); });
  play.addEventListener('click',() => { unlock(); showStage(); void session.togglePlay(); });
  stageNext.addEventListener('click',() => { unlock(); void session.next(); });
  stagePlay.addEventListener('click',() => { unlock(); void session.togglePlay(); });
  faceButtons.forEach(button => button.addEventListener('click',() => {
    unlock();
    const turns = root.querySelector<HTMLInputElement>('[name="turn-direction"]:checked')?.value === '3' ? 3 : 1;
    void session.turn({face:button.dataset.face as Face,turns});
  }));
  const events = new AbortController();
  window.addEventListener('keydown',event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement;
    if (target !== document.body && target !== viewport) return;
    const face = event.key.toUpperCase();
    if (!(FACES as readonly string[]).includes(face)) return;
    event.preventDefault(); unlock();
    void session.turn({face:face as Face,turns:event.shiftKey ? 3 : 1});
  },{signal:events.signal});
  document.addEventListener('visibilitychange',() => { if (document.hidden) session.pause(); },{signal:events.signal});
  window.addEventListener('blur',() => session.pause(),{signal:events.signal});
  window.addEventListener('pagehide',() => {
    session.dispose(); scene.dispose(); events.abort();
    stopSolver(); void speaker?.say('');
  },{once:true});
  window.addEventListener('pageshow',event => { if (event.persisted) location.reload(); },{once:true});
}
