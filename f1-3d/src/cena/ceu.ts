/** Nuvens altas e a serra ao longe: duas peças que andam com a câmera. */
import * as THREE from 'three';
import { CLIMA } from './clima3d.ts';
export class Longe {
  private readonly grupo = new THREE.Group(); private readonly nuvens: THREE.ShaderMaterial; private readonly morros: { m: THREE.MeshBasicMaterial; c: THREE.Color }[] = []; private readonly cinza: THREE.Color;
  constructor(cena: THREE.Object3D, serra: readonly string[] | null, nuvem: string, forca: number, ceu: readonly [alto: string, meio: string, baixo: string], sol: THREE.Vector3, noite = false, /** Metros que a serra afunda: só os picos passam do horizonte. */ afunda = 0, /** Sem placa de vídeo: nuvens com menos contas por ponto. */ leve = false) {
    this.cinza = new THREE.Color(noite ? '#171a21' : '#87919a'); this.nuvens = new THREE.ShaderMaterial({ depthWrite: false, side: THREE.BackSide, uniforms: { alto: { value: new THREE.Color(ceu[0]) }, meio: { value: new THREE.Color(ceu[1]) }, baixo: { value: new THREE.Color(ceu[2]) }, sol: { value: sol.clone().normalize() }, cor: { value: new THREE.Color(nuvem) }, forca: { value: forca }, tempo: { value: 0 }, cinza: { value: new THREE.Color(noite ? '#171a21' : '#8b949c') }, uNuvem: CLIMA.uNuvem, uChuva: CLIMA.uChuva },
      vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 d; uniform vec3 cor, alto, meio, baixo, sol, cinza; uniform float forca, tempo, uNuvem, uChuva;
        float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        float fb(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < ${leve ? 2 : 5}; i++) { s += a * n(p); p = mat2(1.7, 1.1, -1.1, 1.7) * p; a *= 0.5; } return s; }
        void main() { vec3 v = normalize(d); vec3 c = mix(baixo, meio, smoothstep(-0.01, 0.16, v.y)); c = mix(c, alto, smoothstep(0.1, 0.62, v.y)); float brilho = max(0.0, dot(v, sol)); c += cor * (0.22 * pow(brilho, 6.0) + 0.5 * pow(brilho, 60.0));
          vec2 p = v.xz / (max(v.y, 0.0) + 0.09); vec2 q = p * vec2(0.55, 1.5) + tempo; ${leve ? 'q += 0.3;' : 'q += 0.7 * vec2(fb(p * 0.9), fb(p * 0.9 + 7.0));'}
          float a = smoothstep(0.47, 0.86, fb(q)) * smoothstep(0.015, 0.14, v.y); c = mix(c, cor * (0.9 + 0.5 * pow(brilho, 4.0)), a * forca);
          // Teto fechado: cinza com barrigas escuras, que desce com a chuva.
          if (uNuvem > 0.001) { float b = fb(q * 0.8 + 3.0) * 0.6 + a * 0.4; vec3 t = cinza * mix(1.22, 0.5 - 0.12 * uChuva, smoothstep(0.25, 0.75, b)); t = mix(cinza * 1.12, t, smoothstep(0.0, 0.2 + 0.2 * uChuva, v.y)); c = mix(c, t, uNuvem); }
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const c = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.6), this.nuvens); c.renderOrder = -9; this.grupo.add(c);
    serra?.forEach((cor, k) => {
      const N = 220, p: number[] = [], ix: number[] = [], r = 2500 - k * 260, f = (a: number): number => { let s = 0; for (const [q, w] of [[3, 1], [7, 0.55], [13, 0.4], [29, 0.16], [61, 0.07]] as const) s += Math.sin(a * q + k * 2.1 + q) * w; return s; };
      for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, y = 150 - afunda - k * 35 + f(a) * (62 - k * 14); p.push(Math.cos(a) * r, -60, Math.sin(a) * r, Math.cos(a) * r, y, Math.sin(a) * r); if (i) { const q = i * 2; ix.push(q - 2, q - 1, q, q, q - 1, q + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const m = new THREE.MeshBasicMaterial({ color: cor, side: THREE.DoubleSide, fog: false, depthWrite: false }); this.morros.push({ m, c: m.color.clone() }); const o = new THREE.Mesh(g, m); o.renderOrder = -8 + k; this.grupo.add(o);
    });
    this.grupo.traverse((o) => { o.frustumCulled = false; }); cena.add(this.grupo);
  }
  passar(dt: number, c: THREE.Vector3): void { this.grupo.position.set(c.x, 0, c.z); this.nuvens.uniforms.tempo!.value += dt * 0.004; const k = Math.min(1, CLIMA.uNuvem.value * 0.75 + CLIMA.uChuva.value * 0.5); for (const { m, c: cor } of this.morros) m.color.copy(cor).lerp(this.cinza, k); }
  soltar(): void { this.grupo.removeFromParent(); this.grupo.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); }
}
