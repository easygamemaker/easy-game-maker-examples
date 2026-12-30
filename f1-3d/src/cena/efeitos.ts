/** Faíscas em risco que quicam na pista, clarão no asfalto, fumaça de pneu e poeira. Hot path: mutates in place for per-frame speed. */
import * as THREE from 'three';

const N = 420, F = 360;
export class Efeitos {
  private readonly p = new Float32Array(N * 3); private readonly v = new Float32Array(N * 3); private readonly vida = new Float32Array(N); private readonly chao = new Float32Array(N); private prox = 0; private readonly riscos: THREE.LineSegments; private readonly pos: Float32Array; private readonly cor: Float32Array;
  private readonly brilho: THREE.Mesh; private calor = 0; private vivas = 0;
  private readonly fum: THREE.Points; private readonly fp = new Float32Array(F * 3); private readonly fv = new Float32Array(F * 3); private readonly fa = new Float32Array(F * 4); private fprox = 0; private fvivas = 0; /** Quadros em que tudo é desenhado, mesmo vazio: a placa se prepara antes da corrida, e não na largada. */ private aquece = 8;
  constructor(cena: THREE.Object3D) {
    // Cada faísca é uma tira de dois triângulos virada para a câmera pelo vértice.
    this.pos = new Float32Array(N * 6); this.cor = new Float32Array(N * 6); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.cor, 3).setUsage(THREE.DynamicDrawUsage));
    this.riscos = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.brilho = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 7).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { f: { value: 0 } }, vertexShader: 'varying vec2 u; void main() { u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 u; uniform float f; void main() { float d = max(0.0, 1.0 - length(u)); gl_FragColor = vec4(vec3(1.0, 0.2, 0.035) * d * d * f, 1.0); }' }));
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(this.fp, 3)); q.setAttribute('dado', new THREE.BufferAttribute(this.fa, 4));
    this.fum = new THREE.Points(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { alto: { value: 720 } }, vertexShader: 'attribute vec4 dado; varying vec4 d; uniform float alto; void main() { d = dado; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(420.0, dado.x * alto * projectionMatrix[1][1] * 0.5 / max(0.4, -p.z)); }', fragmentShader: 'varying vec4 d; void main() { vec2 u = gl_PointCoord * 2.0 - 1.0; float r = dot(u, u); if (r > 1.0) discard; float a = (1.0 - r); gl_FragColor = vec4(mix(vec3(0.62, 0.6, 0.58), vec3(0.3, 0.23, 0.13), d.z) * (1.0 - 0.45 * d.w), a * a * d.y); }' }));
    for (const o of [this.riscos, this.brilho, this.fum]) { o.frustumCulled = false; cena.add(o); }
    this.brilho.renderOrder = 2; this.riscos.renderOrder = 4; this.fum.renderOrder = 3;
  }
  /** Assoalho no chão: `n` faíscas saem para trás do ponto dado. */
  faiscas(n: number, x: number, y: number, z: number, vx: number, vz: number, meu: boolean): void {
    if (meu) this.calor = Math.min(1.4, this.calor + n * 0.07);
    for (let k = 0; k < n; k++) {
      const i = this.prox; this.prox = (i + 1) % N; const f = 0.35 + Math.random() * 0.4, e = Math.random() - 0.5; this.p[i * 3] = x + e * 0.5; this.p[i * 3 + 1] = y + 0.04; this.p[i * 3 + 2] = z + (Math.random() - 0.5) * 0.4;
      this.v[i * 3] = vx * f + (Math.random() - 0.5) * 7; this.v[i * 3 + 1] = 0.6 + Math.random() ** 2 * 5.5; this.v[i * 3 + 2] = vz * f + (Math.random() - 0.5) * 7; this.vida[i] = 0.25 + Math.random() * 0.65; this.chao[i] = y + 0.02;
    }
  }
  fumaca(x: number, y: number, z: number, vx: number, vz: number, forca: number, terra: boolean): void {
    const i = this.fprox; this.fprox = (i + 1) % F; this.fp.set([x + (Math.random() - 0.5) * 0.3, y + 0.15, z + (Math.random() - 0.5) * 0.3], i * 3); this.fv.set([vx * 0.25 + (Math.random() - 0.5) * 1.6, 0.6 + Math.random(), vz * 0.25 + (Math.random() - 0.5) * 1.6], i * 3); this.fa.set([0.7, 0.34 * forca, terra ? 1 : 0, 0], i * 4);
  }
  /** Água que o pneu levanta: sobe, abre e fica para trás. `luz` de 0 (dia) a 1 (noite). */
  borrifo(x: number, y: number, z: number, vx: number, vz: number, forca: number, luz: number): void {
    const i = this.fprox; this.fprox = (i + 1) % F; this.fp.set([x + (Math.random() - 0.5) * 0.5, y + 0.25, z + (Math.random() - 0.5) * 0.5], i * 3); this.fv.set([vx * 0.52 + (Math.random() - 0.5) * 3, 1.2 + Math.random() * 2.2, vz * 0.52 + (Math.random() - 0.5) * 3], i * 3); this.fa.set([0.75, 0.42 * forca, 0, luz], i * 4);
  }
  passar(dt: number, x: number, y: number, z: number, rumo: number, alto: number): void {
    const aquece = this.aquece > 0; if (aquece) this.aquece--; let vivas = 0; const { p, v, pos, cor } = this;
    for (let i = 0; i < N; i++) {
      const a = i * 3, b = i * 6; if (this.vida[i]! <= 0) { if (cor[b]) for (let k = 0; k < 6; k++) cor[b + k] = 0; continue; } vivas++; this.vida[i]! -= dt; v[a + 1]! -= 9.8 * dt;
      p[a]! += v[a]! * dt; p[a + 1]! += v[a + 1]! * dt; p[a + 2]! += v[a + 2]! * dt; if (p[a + 1]! < this.chao[i]!) { p[a + 1] = this.chao[i]!; v[a + 1] = Math.abs(v[a + 1]!) * 0.45; v[a]! *= 0.86; v[a + 2]! *= 0.86; }
      const t = 0.017, q = Math.max(0, Math.min(1, this.vida[i]! * 3.2)); pos[b] = p[a]!; pos[b + 1] = p[a + 1]!; pos[b + 2] = p[a + 2]!; pos[b + 3] = p[a]! - v[a]! * t; pos[b + 4] = p[a + 1]! - v[a + 1]! * t; pos[b + 5] = p[a + 2]! - v[a + 2]! * t;
      cor[b] = 16 * q; cor[b + 1] = 8.5 * q * (0.35 + 0.65 * q); cor[b + 2] = 2.6 * q * q; cor[b + 3] = 5 * q; cor[b + 4] = 1.5 * q; cor[b + 5] = 0.25 * q;
    }
    if (vivas || this.vivas) { this.riscos.geometry.getAttribute('position').needsUpdate = true; this.riscos.geometry.getAttribute('color').needsUpdate = true; } this.riscos.visible = aquece || vivas > 0; this.vivas = vivas;
    this.calor *= Math.exp(-dt * 7); const m = this.brilho.material as THREE.ShaderMaterial; m.uniforms.f!.value = this.calor * 1.1; this.brilho.visible = aquece || this.calor > 0.02; this.brilho.position.set(x - Math.sin(rumo) * 4.2, y + 0.03, z - Math.cos(rumo) * 4.2); this.brilho.rotation.y = rumo;
    let fv = 0; for (let i = 0; i < F; i++) { const a = i * 3, d = i * 4; if (this.fa[d + 1]! <= 0.004) { this.fa[d + 1] = 0; continue; } fv++; this.fa[d]! += dt * 2.6; this.fa[d + 1]! *= Math.exp(-dt * 2.4); for (let k = 0; k < 3; k++) { this.fp[a + k]! += this.fv[a + k]! * dt; this.fv[a + k]! *= Math.exp(-dt * 1.8); } }
    if (fv || this.fvivas) { this.fum.geometry.getAttribute('position').needsUpdate = true; this.fum.geometry.getAttribute('dado').needsUpdate = true; } this.fum.visible = aquece || fv > 0; this.fvivas = fv; (this.fum.material as THREE.ShaderMaterial).uniforms.alto!.value = alto;
  }
}
