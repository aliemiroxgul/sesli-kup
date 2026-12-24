import { FACES, SOLVED, type Face, type Facelets } from '../cube/facelets';
import { STICKERS, type Move } from '../cube/moves';
import { cubieSlots, rotationForMove, type CubieSlot } from './cube-geometry';

export const CUBE_PALETTE: Record<Face, string> = {
  U: '#f0e5cc', R: '#e76c32', F: '#247fda', D: '#e8c339', L: '#d84236', B: '#53a15b',
};
const FACE_TRANSFORMS: Record<Face, string> = {
  U: 'rotateX(90deg)', D: 'rotateX(-90deg)', R: 'rotateY(90deg)',
  L: 'rotateY(-90deg)', F: 'rotateY(0deg)', B: 'rotateY(180deg)',
};

/** Fixed logical slots are repainted after each exact physical layer rotation. */
export class CubeScene {
  private readonly rig = document.createElement('div');
  private readonly cubies: { slot: CubieSlot; element: HTMLDivElement }[] = [];
  private readonly stickers = new Map<number, HTMLSpanElement>();
  private readonly events = new AbortController();
  private animation?: Animation;
  private active = false;
  private disposed = false;
  private pitch = -25;
  private yaw = -35;
  private drag?: { id: number; x: number; y: number };

  constructor(private readonly host: HTMLElement, private readonly reducedMotion: () => boolean) {
    this.rig.className = 'cube-rig';
    this.rig.setAttribute('aria-hidden','true');
    for (const slot of cubieSlots()) {
      const element = document.createElement('div');
      element.className = 'cubie';
      const [x,y,z] = slot.position;
      element.style.transform = `translate3d(calc(var(--cube-pitch) * ${x}), calc(var(--cube-pitch) * ${-y}), calc(var(--cube-pitch) * ${z}))`;
      for (const face of FACES) {
        const side = document.createElement('div');
        side.className = `cubie-face cubie-face-${face}`;
        side.style.transform = `${FACE_TRANSFORMS[face]} translateZ(calc(var(--cube-unit) / 2))`;
        const sticker = slot.stickers.find(item => item.face === face);
        if (sticker) {
          const tile = document.createElement('span');
          tile.className = 'cubie-sticker';
          tile.dataset.sticker = String(sticker.index);
          side.append(tile);
          this.stickers.set(sticker.index,tile);
        }
        element.append(side);
      }
      this.cubies.push({slot,element});
      this.rig.append(element);
    }
    host.append(this.rig);
    this.orient();
    this.setCube(SOLVED);
    const {signal} = this.events;
    host.addEventListener('pointerdown', event => {
      if (event.button !== 0 || this.drag) return;
      this.drag = { id:event.pointerId, x:event.clientX, y:event.clientY };
      host.setPointerCapture(event.pointerId);
      host.classList.add('is-dragging');
    }, {signal});
    host.addEventListener('pointermove', event => {
      if (!this.drag || event.pointerId !== this.drag.id) return;
      this.yaw += (event.clientX-this.drag.x)*.45;
      this.pitch = Math.max(-78, Math.min(78, this.pitch-(event.clientY-this.drag.y)*.4));
      this.drag = {id:event.pointerId,x:event.clientX,y:event.clientY};
      this.orient();
    }, {signal});
    const endDrag = () => { this.drag = undefined; host.classList.remove('is-dragging'); };
    host.addEventListener('pointerup',endDrag,{signal});
    host.addEventListener('pointercancel',endDrag,{signal});
    host.addEventListener('lostpointercapture',endDrag,{signal});
    host.addEventListener('keydown',event => {
      if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(event.key)) return;
      event.preventDefault();
      if (event.key === 'Home') this.resetView();
      else {
        if (event.key === 'ArrowLeft') this.yaw -= 15;
        if (event.key === 'ArrowRight') this.yaw += 15;
        if (event.key === 'ArrowUp') this.pitch = Math.max(-78,this.pitch-15);
        if (event.key === 'ArrowDown') this.pitch = Math.min(78,this.pitch+15);
        this.orient();
      }
    },{signal});
  }

  setCube(cube: Facelets): void {
    if (this.active || this.disposed) return;
    this.stickers.forEach((element,index) => {
      element.style.setProperty('--sticker-color',CUBE_PALETTE[cube[index] as Face] ?? '#777');
    });
    this.host.dataset.cube = cube;
  }

  async turn(move: Move, before: Facelets, after: Facelets): Promise<void> {
    if (this.disposed || this.active) throw new Error('scene unavailable');
    this.setCube(before);
    if (this.reducedMotion()) { this.setCube(after); return; }
    this.active = true;
    const layer = document.createElement('div');
    layer.className = 'cube-layer';
    const normal = STICKERS[FACES.indexOf(move.face)*9]!.normal;
    const selected = this.cubies.filter(({slot}) => slot.position.reduce((sum,n,i) => sum+n*normal[i]!,0) === 1);
    this.rig.append(layer);
    selected.forEach(({element}) => layer.append(element));
    const rotation = rotationForMove(move);
    try {
      this.animation = layer.animate([
        {transform:`rotate${rotation.axis.toUpperCase()}(0deg)`},
        {transform:`rotate${rotation.axis.toUpperCase()}(${rotation.degrees}deg)`},
      ], {duration: move.turns === 2 ? 650 : 500, easing:'cubic-bezier(.25,.65,.25,1)',fill:'forwards'});
      await this.animation.finished;
    } finally {
      selected.forEach(({element}) => this.rig.append(element));
      this.animation?.cancel();
      this.animation = undefined;
      layer.remove();
      this.active = false;
    }
    this.setCube(after);
  }

  resetView(): void { this.pitch = -25; this.yaw = -35; this.orient(); }
  dispose(): void { this.disposed = true; this.animation?.cancel(); this.events.abort(); }
  private orient(): void {
    this.yaw = ((this.yaw+180)%360+360)%360-180;
    this.rig.style.transform = `rotateX(${this.pitch}deg) rotateY(${this.yaw}deg)`;
  }
}
