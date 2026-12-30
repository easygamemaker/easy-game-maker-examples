/** O fantasma da melhor volta: o mesmo carro, só luz nas bordas. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RODAS, peca } from './carro3d.ts';
export class Fantasma3D {
  private readonly malha: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  constructor(cena: THREE.Object3D) {
    const limpa = (g: THREE.BufferGeometry): THREE.BufferGeometry => { const r = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(r.attributes)) if (k !== 'position' && k !== 'normal') r.deleteAttribute(k); return r; };
    const g = mergeGeometries([limpa(peca('chassi', 'longe')), limpa(peca('dianteira', 'longe')), ...RODAS.map(([x, y, z], i) => limpa(peca('pneu', 'longe')).scale(i < 2 ? 0.31 : 0.4, 1, 1).translate(x, y, z))])!;
    // Só soma luz e não mexe no alfa da imagem, que o acabamento usa para o borrão.
    this.malha = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { forca: { value: 1 } },
      vertexShader: 'varying vec3 n, v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 n, v; uniform float forca; void main() { float b = pow(1.0 - abs(dot(normalize(n), normalize(v))), 2.2); gl_FragColor = vec4(vec3(0.42, 0.86, 1.0) * (0.35 + 1.5 * b), (0.12 + 0.7 * b) * forca); }' }));
    this.malha.visible = false; this.malha.renderOrder = 3; cena.add(this.malha);
  }
  /** `d` é a distância até a câmera: bem perto ele quase some, para não tapar a pista. */
  por(o: { x: number; y: number; z: number; rumo: number } | null, d = 99): void { this.malha.visible = !!o; if (!o) return; this.malha.position.set(o.x, o.y, o.z); this.malha.rotation.y = o.rumo; this.malha.material.uniforms.forca!.value = Math.min(1, Math.max(0.12, (d - 3) / 9)); }
}
