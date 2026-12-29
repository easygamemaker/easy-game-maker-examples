/** Devolve à placa de vídeo a memória do que saiu de cena. */
import * as THREE from 'three';

function soltar(m: THREE.Material): void {
  // As fotos dos materiais próprios ficam nos uniformes, que o three não enxerga ao descartar o material.
  const uniformes = Object.values((m as THREE.ShaderMaterial).uniforms ?? m.userData.uniformes ?? {}).map((u) => (u as THREE.IUniform).value as unknown);
  for (const v of [...Object.values(m), ...uniformes]) if (v instanceof THREE.Texture) v.dispose();
  m.dispose();
}

export function desmontar(grupo: THREE.Object3D): void {
  grupo.removeFromParent();
  grupo.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    if (o instanceof THREE.InstancedMesh) o.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material as THREE.Material]) soltar(m);
  });
}
