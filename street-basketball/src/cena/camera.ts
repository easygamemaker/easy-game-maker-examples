/** As duas câmeras do jogo e o close da enterrada. Hot path: mutates in place for per-frame speed. */
import { Vector3, type PerspectiveCamera } from 'three';
import { ARO_X, ARO_Y, LADO, giroCurto, limitar, suave, type Lado } from '../jogo/quadra.ts';

export type Modo = 'lateral' | 'atras';
export interface Foco { jogador: Vector3; bola: Vector3; ataque: Lado; retrato: boolean; /** Distância, ao longo da quadra, do atleta mais longe do centro da jogada. */ aberto: number }

export class Camera {
  modo: Modo;
  /** Rumo da câmera no chão, para os comandos. */
  olhar = Math.PI;
  private readonly pos = new Vector3(0, 5, 14);
  private readonly alvo = new Vector3(0, 1.2, 0);
  private rumo = Math.PI / 2;
  private recuo = 0;
  private readonly foco = new Vector3();
  private vencedor: Readonly<{ x: number; z: number }> | null = null;
  private close = 0; private closeLado: Lado = 1; private tremor = 0; private pronto = false;

  constructor(private readonly camera: PerspectiveCamera, modo: Modo) { this.modo = modo; }

  trocar(): Modo { this.modo = this.modo === 'lateral' ? 'atras' : 'lateral'; return this.modo; }
  /** `segundos`: até um pouco depois de a bola entrar. */
  enterrada(lado: Lado, segundos: number): void { this.close = segundos; this.closeLado = lado; }
  /** Fica de frente para quem comemora; nulo volta ao jogo. */
  festejar(a: Readonly<{ x: number; z: number }> | null): void { this.vencedor = a; }
  tremer(f: number): void { this.tremor = Math.max(this.tremor, f); }

  passar(dt: number, f: Foco): void {
    const quer = f.ataque > 0 ? Math.PI / 2 : -Math.PI / 2;
    let fov = 40, ritmo = 5;
    if (this.modo === 'lateral') {
      this.foco.x = limitar(f.bola.x * 0.65 + f.jogador.x * 0.35, -7.6, 7.6);
      const z = f.retrato ? 17 : 13.6;
      p.set(this.foco.x * 0.94, 5.1, z); q.set(this.foco.x, 1.45 + Math.max(0, f.bola.y - 2) * 0.3, -0.6 + f.jogador.z * 0.16);
      this.rumo += giroCurto(this.rumo, quer); fov = f.retrato ? 46 : 27 + 11 * suave((f.aberto - 3) / 6);
    } else {
      // Atrás do jogador, de frente para a cesta que está sendo atacada.
      const cesta = Math.atan2(ARO_X * f.ataque - f.jogador.x, -f.jogador.z), desvio = limitar(giroCurto(quer, cesta), -0.55, 0.55);
      const perto = limitar((Math.abs(ARO_X * f.ataque - f.jogador.x) - 1) / 5, 0, 1);
      this.rumo += giroCurto(this.rumo, quer + desvio * perto * 0.8) * Math.min(1, dt * 3.4);
      // Bola atrás do jogador: a câmera recua e sobe até as duas caberem.
      const atras = limitar((f.jogador.x - f.bola.x) * Math.sin(this.rumo) + (f.jogador.z - f.bola.z) * Math.cos(this.rumo) - 1, 0, 9);
      this.recuo += (atras - this.recuo) * Math.min(1, dt * 3);
      const longe = (f.retrato ? 6.6 : 5.4) + this.recuo;
      p.set(f.jogador.x - Math.sin(this.rumo) * longe, 3.05 + this.recuo * 0.24, f.jogador.z - Math.cos(this.rumo) * longe);
      p.x = limitar(p.x, -12.9, 12.9); p.z = limitar(p.z, -LADO - 1.6, LADO + 3);
      q.set(f.jogador.x + Math.sin(this.rumo) * 3.2, 1.55, f.jogador.z + Math.cos(this.rumo) * 3.2);
      q.lerp(f.bola, 0.12); fov = f.retrato ? 62 : 54; ritmo = 8;
    }
    if (this.close > 0) {
      this.close -= dt;
      const l = this.closeLado, k = suave(this.close / 0.5) * (this.modo === 'lateral' ? 0.55 : 1);
      if (this.modo === 'atras' || k > 0) { p.lerp(v.set(l * (ARO_X - 3), 2.1, 2.9), k * 0.85); q.lerp(v.set(l * (ARO_X - 0.3), ARO_Y - 0.55, 0), k * 0.85); }
      ritmo = this.modo === 'lateral' ? 3.6 : 6;
    }
    if (this.vencedor) {
      const { x, z } = this.vencedor;
      p.set(x + 0.9, 1.45, Math.min(z + 4.4, LADO + 3));
      // O resultado ocupa a metade de baixo no retrato e a esquerda na paisagem: o vencedor fica na parte livre.
      if (f.retrato) { q.set(x + 0.1, 0.1, z); fov = 54; } else { q.set(x - 1.15, 1.2, z); fov = 38; } ritmo = 2.4;
    }
    const k = this.pronto ? 1 - Math.exp(-dt * ritmo) : 1; this.pronto = true;
    this.pos.lerp(p, k); this.alvo.lerp(q, k);
    this.tremor *= Math.exp(-dt * 7);
    const t = performance.now() / 1000;
    this.camera.position.set(this.pos.x + Math.sin(t * 61) * this.tremor * 0.06, this.pos.y + Math.sin(t * 73) * this.tremor * 0.08, this.pos.z);
    this.camera.lookAt(this.alvo);
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * k; this.camera.updateProjectionMatrix(); }
    this.olhar = this.modo === 'lateral' ? Math.PI : this.rumo;
  }

  /** Verdadeiro quando a tabela fica entre a câmera e o jogador. */
  tapada(lado: Lado, jogador: Vector3): boolean {
    const x = (ARO_X + 0.4) * lado, a = this.camera.position, d = jogador.x - a.x;
    // Câmera atrás da tabela, olhando para a quadra: poste e tabela sempre atrapalham.
    if (a.x * lado > ARO_X - 0.6 && Math.abs(a.z) < 5.5) return true;
    const u = (x - a.x) / (Math.abs(d) < 1e-3 ? 1e-3 : d);
    if (u <= 0.02 || u >= 0.98) return false;
    const y = a.y + (1.2 - a.y) * u, z = a.z + (jogador.z - a.z) * u;
    return Math.abs(z) < 1.3 && y > 1.6 && y < 4.4;
  }
}
const p = new Vector3(), q = new Vector3(), v = new Vector3();
