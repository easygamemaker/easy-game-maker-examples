/** Quatro câmeras: TV, perto, atrás do jogador e nos olhos dele. Hot path: mutates in place for per-frame speed. */
import { Vector3, type PerspectiveCamera } from 'three';
import { CAMPO, giroCurto, limitar } from '../jogo/campo.ts';

export const MODOS = ['tv', 'perto', 'atras', 'olhos'] as const;
export type Modo = (typeof MODOS)[number];
export const NOME_CAMERA: Readonly<Record<Modo, string>> = { tv: 'Transmissão', perto: 'Perto', atras: 'Atrás do jogador', olhos: 'Primeira pessoa' };
export interface Foco {
  bola: Readonly<Vector3>; vx: number; vz: number; jogador: Readonly<{ x: number; z: number; rumo: number }>; ataque: 1 | -1;
  /** Só na câmera dos olhos: onde fica a cabeça. */
  olhos: Readonly<Vector3> | null; /** Falta direta ou pênalti: de onde se bate, para que gol, e segundos desde a batida (negativo antes dela). */ cobranca: Readonly<{ x: number; z: number; gol: number; penalti: boolean; desde: number; lado: number }> | null; retrato: boolean; /** Vendo o gol de novo: o lado do campo em que a câmera fica. */ replay: Readonly<{ gol: number; lado: number }> | null; /** Quem comemora, ou o árbitro com o cartão. */ festa: Readonly<{ x: number; z: number; rumo: number }> | null;
}

export class Camera {
  /** Rumo da câmera no chão: para cima no comando é para a frente dela. */
  olhar = Math.PI;
  private readonly pos = new Vector3(0, 18, 50); private readonly alvo = new Vector3(); private rumo = Math.PI / 2; private solta = true; private tremor = 0; private t = 0;
  constructor(private readonly camera: PerspectiveCamera, public modo: Modo) {}
  trocar(): Modo { this.modo = MODOS[(MODOS.indexOf(this.modo) + 1) % MODOS.length]!; this.solta = true; return this.modo; }
  cortar(): void { this.solta = true; }
  tremer(f: number): void { this.tremor = Math.max(this.tremor, f); }

  passar(dt: number, f: Foco): void {
    const { bola: b, jogador: j } = f; let fov = 26, ritmo = 3.2, ritmoAlvo = 4.2; this.t += dt;
    if (f.replay) { const { gol, lado } = f.replay; p.set(gol * 45, 2.3, lado * 15); q.set(limitar(b.x * gol, 26, 53) * gol, 0.5 + b.y * 0.5, b.z * 0.85); fov = f.retrato ? 44 : 23; ritmo = 40; ritmoAlvo = 7; }
    else if (f.festa) { const { x, z, rumo } = f.festa; p.set(x + Math.sin(rumo) * 6.5, 1.7, z + Math.cos(rumo) * 6.5); q.set(x, 1.15, z); fov = 36; ritmo = 2.6; ritmoAlvo = 6; }
    else if (f.cobranca) {
      // Atrás da bola e baixa: o gol, a barreira e o goleiro cabem no quadro. Depois da batida, avança junto.
      const c = f.cobranca, r = Math.atan2(c.gol * CAMPO.meioX - c.x, -c.z), sx = Math.sin(r), sz = Math.cos(r), foi = Math.max(0, c.desde), anda = Math.min(1, foi / 1.1) * (c.penalti ? 1.6 : 4), d = (c.penalti ? 12 : 10) - anda, longe = c.penalti ? 9 : 14;
      p.set(c.x - sx * d, c.penalti ? 4.2 : 3, c.z - sz * d); q.set(c.x + sx * longe, c.penalti ? -0.65 : -0.75, c.z + sz * longe + c.lado); fov = f.retrato ? (c.penalti ? 52 : 50) : c.penalti ? 26 : 28; ritmo = 5; ritmoAlvo = 5; this.rumo = r;
    }
    else if (this.modo === 'tv' || this.modo === 'perto') {
      const perto = this.modo === 'perto', x = limitar(b.x * 0.94 + limitar(f.vx * 0.55, -7, 7) + f.ataque * 2.5, -44, 44), z = limitar(b.z * 0.72 + limitar(f.vz * 0.2, -3, 3), -23, 20);
      p.set(x * 0.9, perto ? 11.5 : 19, z * (perto ? 0.9 : 0.45) + (perto ? 25 : 48)); q.set(x, 0.4 + b.y * 0.12, z); fov = f.retrato ? 46 : perto ? 31 : 22.5;
    } else {
      const base = f.ataque > 0 ? Math.PI / 2 : -Math.PI / 2, gol = Math.atan2(CAMPO.meioX * f.ataque - j.x, -j.z), quer = base + limitar(giroCurto(base, gol), -0.7, 0.7) * 0.6;
      if (this.modo === 'olhos' && f.olhos) {
        // O olhar segue a bola quando ela está longe do pé, e a frente do corpo quando está perto.
        const longe = Math.hypot(b.x - j.x, b.z - j.z), para = longe > 2.2 ? Math.atan2(b.x - j.x, b.z - j.z) : j.rumo; this.rumo += giroCurto(this.rumo, para) * Math.min(1, dt * 5);
        p.copy(f.olhos); p.x += Math.sin(this.rumo) * 0.16; p.z += Math.cos(this.rumo) * 0.16; q.set(p.x + Math.sin(this.rumo) * 6, p.y - (longe < 2.2 ? 1.5 : 0.7), p.z + Math.cos(this.rumo) * 6); fov = 74; ritmo = 40; ritmoAlvo = 14;
      } else { this.rumo += giroCurto(this.rumo, quer) * Math.min(1, dt * 2.6); const d = f.retrato ? 9.5 : 7.6; p.set(j.x - Math.sin(this.rumo) * d, 3.7, j.z - Math.cos(this.rumo) * d); q.set(j.x + Math.sin(this.rumo) * 5, 1.1, j.z + Math.cos(this.rumo) * 5); q.lerp(b, 0.18); fov = f.retrato ? 62 : 52; ritmo = 7; ritmoAlvo = 7; }
    }
    const k = this.solta ? 1 : 1 - Math.exp(-dt * ritmo), ka = this.solta ? 1 : 1 - Math.exp(-dt * ritmoAlvo); if (this.solta && this.modo === 'atras' && !f.cobranca) this.rumo = f.ataque > 0 ? Math.PI / 2 : -Math.PI / 2;
    this.pos.lerp(p, k); this.alvo.lerp(q, ka); this.tremor *= Math.exp(-dt * 6);
    this.camera.position.copy(this.pos); this.camera.position.y += Math.sin(this.t * 67) * this.tremor * 0.12; this.camera.lookAt(this.alvo);
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * k; this.camera.updateProjectionMatrix(); }
    this.olhar = f.cobranca ? this.rumo : this.modo === 'tv' || this.modo === 'perto' ? Math.PI : this.rumo; this.solta = false;
  }
}
const p = new Vector3(), q = new Vector3();
