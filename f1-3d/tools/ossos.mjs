// Lista malha, ossos e texturas de um GLB. Uso: node tools/ossos.mjs <arquivo.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const r = (await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(process.argv[2])).getRoot();
for (const m of r.listMeshes()) for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION'); console.log('triângulos', p.getIndices()?.getCount() / 3, p.listSemantics().join(' '), a.getMin([]).map((v) => v.toFixed(2)), a.getMax([]).map((v) => v.toFixed(2))); }
for (const s of r.listSkins()) for (const j of s.listJoints()) console.log(j.getName(), j.getWorldTranslation().map((v) => v.toFixed(3)).join(' '), '<', j.getParentNode()?.getName?.());
for (const t of r.listTextures()) console.log(t.getName(), t.getSize(), t.getMimeType());
