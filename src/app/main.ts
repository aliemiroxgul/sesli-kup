import { CameraSource } from '../camera/camera';
import { SyntheticSource } from '../camera/synthetic';
import { SOLVED } from '../cube/facelets';
import { applyMoves } from '../cube/moves';
import { randomScramble } from '../cube/scramble';
import { createSolverClient, type SolveResponse } from '../solver/client';
import { createPage } from './page';
import { runDemo } from './run-demo';
import { runLab } from './run-lab';
import { runSolve } from './run-solve';
import './style.css';

// Adres kipleri: (yok) kamerayla çöz · ?demo kamerasız demo · ?deney deney sayfası
// ?yapay kamera yerine yapay küp (kamerasız ve küpsüz deneme için; ?deney ile birlikte de olur)
const params = new URLSearchParams(window.location.search);
const page = createPage();

const worker = new Worker(new URL('../solver/solver.worker.ts', import.meta.url), { type: 'module' });
const solver = createSolverClient((request) => worker.postMessage(request));
worker.onmessage = (event: MessageEvent<SolveResponse>) => solver.receive(event.data);

const synthetic = params.has('yapay') ? new SyntheticSource(applyMoves(SOLVED, randomScramble(20))) : undefined;
const source = synthetic ?? new CameraSource();

if (params.has('demo')) runDemo(page, solver);
else if (params.has('deney')) runLab(page, source);
else runSolve(page, solver, source, synthetic);
