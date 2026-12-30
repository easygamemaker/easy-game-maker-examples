// Tira as texturas de dentro do modelo do mecânico: o Play bloqueia imagens embutidas em modelos (elas viram endereços blob:). Uso: node tools/separar.mjs
import { writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const alvo = 'public/modelos/mecanico.glb', io = new NodeIO().registerExtensions(ALL_EXTENSIONS), d = await io.read(alvo), m = d.getRoot().listMeshes().find((x) => x.getName() === 'perto' || x.listPrimitives()[0].getMaterial())?.listPrimitives()[0].getMaterial();
const pares = [['cor', m.getBaseColorTexture()], ['normal', m.getNormalTexture()]];
for (const [n, t] of pares) { if (!t) throw new Error(`sem a textura ${n}: o modelo já foi separado?`); const ext = t.getMimeType().split('/')[1]; writeFileSync(`public/modelos/mecanico-${n}.${ext}`, t.getImage()); console.log(n, t.getMimeType(), t.getSize(), t.getImage().length); }
for (const t of d.getRoot().listTextures()) t.dispose();
for (const e of d.getRoot().listExtensionsUsed()) { console.log('extensão', e.extensionName); if (/webp/i.test(e.extensionName)) e.dispose(); }
await io.write(alvo, d);
