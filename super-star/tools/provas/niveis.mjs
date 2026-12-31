/** Três níveis de detalhe de um corpo, num arquivo só. node tools/provas/niveis.mjs <corpo.glb> <saida.glb> */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, simplifyPrimitive, weldPrimitive } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
const ALVOS = [12000, 4000, 1200];
const [ent, sai] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(ent); await doc.transform(dequantize());
const r = doc.getRoot(), no = r.listNodes().find((n) => n.getMesh() && n.getSkin()), prim = no.getMesh().listPrimitives()[0];
const tris = (p) => p.getIndices().getCount() / 3, base = tris(prim); weldPrimitive(prim, {});
const saida = [];
ALVOS.forEach((alvo, k) => {
  const p = prim.clone(); simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: Math.min(1, alvo / base), error: k === 2 ? 1 : 0.05, lockBorder: false });
  // Costuras da textura travam a redução comum: o nível mais distante usa a redução que as ignora.
  if (tris(p) > alvo * 1.15) {
    const pos = Float32Array.from(p.getAttribute('POSITION').getArray()), idx = Uint32Array.from(p.getIndices().getArray());
    const [novo] = MeshoptSimplifier.simplifySloppy(idx, pos, 3, null, alvo * 3, 1);
    p.setIndices(doc.createAccessor().setType('SCALAR').setArray(novo).setBuffer(r.listBuffers()[0]));
  }
  const n = doc.createNode(`nivel${k}`).setMesh(doc.createMesh(`nivel${k}`).addPrimitive(p)).setSkin(no.getSkin()); r.listScenes()[0].addChild(n); saida.push(tris(p));
});
no.setMesh(null).setSkin(null);
await io.write(sai, doc); console.log(ent.split('/').pop(), base, '->', saida.join(' / '));
