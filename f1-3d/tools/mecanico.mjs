// Junta malha, ossos e texturas do mecânico em public/modelos/mecanico.glb. Uso: node tools/mecanico.mjs && node tools/separar.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { CACHE, RAIZ } from './fal.mjs';
const pasta = join(CACHE, readdirSync(CACHE).find((d) => d.startsWith('corpo-mecanico-'))), bruto = join(pasta, readdirSync(pasta).find((f) => f.includes('rigged_character_glb'))), meio = join(CACHE, 'mecanico.json');
const blender = process.env.BLENDER ?? 'blender'; console.log(execFileSync(blender, ['-b', '--factory-startup', '-P', join(RAIZ, 'arte/mecanico.py'), '--', bruto, meio], { encoding: 'utf8', maxBuffer: 1e8 }).split('\n').filter((l) => /^(mao|perto|longe|Traceback|\w*Error)/.test(l)).join('\n'));
const d = JSON.parse(readFileSync(meio, 'utf8')), io = new NodeIO().registerExtensions(ALL_EXTENSIONS), de = (await io.read(bruto)).getRoot(), m = de.listMaterials()[0], doc = new Document(), b = doc.createBuffer(), cena = doc.createScene(); doc.createExtension(EXTTextureWebP).setRequired(true);
// Cor quase sem matiz, porque o jogo tinge o macacão; o vermelho do interior do visor some junto.
const cor = await sharp(m.getBaseColorTexture().getImage()).resize(1024, 1024).modulate({ saturation: 0.1 }).webp({ quality: 86 }).toBuffer(), normal = await sharp(m.getNormalTexture().getImage()).resize(1024, 1024).removeAlpha().webp({ quality: 84 }).toBuffer();
const mat = doc.createMaterial('mecanico').setBaseColorTexture(doc.createTexture('cor').setImage(cor).setMimeType('image/webp')).setNormalTexture(doc.createTexture('normal').setImage(normal).setMimeType('image/webp'));
const lista = (n, tipo, v) => doc.createAccessor(n).setType(tipo).setArray(v).setBuffer(b);
for (const l of d.niveis) { const p = doc.createPrimitive().setMaterial(mat).setIndices(lista('i', 'SCALAR', new Uint16Array(l.idx))).setAttribute('POSITION', lista('p', 'VEC3', new Float32Array(l.pos))).setAttribute('NORMAL', lista('n', 'VEC3', new Float32Array(l.nor))).setAttribute('TEXCOORD_0', lista('u', 'VEC2', new Float32Array(l.uv))).setAttribute('_OSSOS', lista('o', 'VEC4', new Uint8Array(l.ossos))).setAttribute('_PESOS', lista('w', 'VEC4', new Float32Array(l.pesos))); cena.addChild(doc.createNode(l.nome).setMesh(doc.createMesh(l.nome).addPrimitive(p))); }
cena.setExtras({ repouso: d.repouso.map((v) => v.map((x) => +x.toFixed(5))) }); const para = join(RAIZ, 'public/modelos/mecanico.glb'); await io.write(para, doc); console.log(para, (readFileSync(para).length / 1e6).toFixed(2), 'MB'); console.log(JSON.stringify(d.repouso.map((v) => v.map((x) => +x.toFixed(3)))));
