// Uso: node tools/arte/gerar.mjs <etapa...>. Etapas: fichas modelos esqueletos torcida grama horizontes quadro video. SO=nome limita os corpos.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { transformMesh } from '@gltf-transform/functions';
import { CACHE, gastos, gerar } from './fal.mjs';
import { recortar } from './ficha.mjs';
import { abertura, anoitecer, atletas, grama, horizontes, torcida1, torcida2, videoAbertura } from './pedidos.mjs';

const VER = join(CACHE, 'ver'); mkdirSync(VER, { recursive: true });
const so = process.env.SO?.split(','), cada = (fn) => Promise.all(Object.keys(atletas).filter((k) => !so || so.includes(k)).map(fn));
const guardar = (r, nome) => { copyFileSync(r.arquivos[0], join(VER, `${nome}.png`)); return r.arquivos[0]; };
const imagem = async (nome, prompt, aspect_ratio) => guardar(await gerar({ nome, modelo: 'fal-ai/nano-banana-pro', custo: 0.15, entrada: { prompt, aspect_ratio, resolution: '2K', output_format: 'png' } }), nome);
const editar = async (nome, prompt, aspect_ratio, de) => guardar(await gerar({ nome, modelo: 'fal-ai/nano-banana-pro/edit', custo: 0.15, entrada: { prompt, aspect_ratio, resolution: '2K', output_format: 'png' }, arquivos: { image_urls: [de] } }), nome);
const ficha = (n) => imagem(`ficha-${n}`, atletas[n].texto, '16:9');
/** Frente, lado e costas entram juntas, na ordem que o Tripo pede. */
const modelo = async (n) => gerar({
  nome: `modelo-${n}`, modelo: 'tripo3d/h3.1/multiview-to-3d', custo: 0.4,
  entrada: { pbr: true, texture: true, texture_quality: 'detailed', geometry_quality: 'standard', face_limit: 24000, model_seed: atletas[n].semente ?? 7, texture_seed: atletas[n].semente ?? 7 },
  arquivos: { image_urls: await recortar(await ficha(n), VER, n, atletas[n].espelhar) },
});
/** O Tripo entrega o corpo olhando para +x e o esqueleto do Meshy supõe +z: sem girar antes, a malha rasga. */
async function deFrente(origem, nome) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read(origem);
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) transformMesh(n.getMesh(), [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1]);
  const destino = join(VER, `${nome}-de-frente.glb`); await io.write(destino, doc); return destino;
}
const esqueleto = async (n) => { const m = await modelo(n); return gerar({ nome: `corpo-${n}`, modelo: 'fal-ai/meshy/rigging', custo: 0.2, entrada: { height_meters: atletas[n].altura, include_fingers: true }, arquivos: { model_url: await deFrente(m.arquivos.find((a) => a.endsWith('.glb')), n) } }); };
const quadro = async () => editar('cena-abertura', abertura, '16:9', await ficha('amadou'));
const video = async () => { const f = join(VER, 'abertura-inicio.jpg'); await sharp(await quadro()).resize(1920, 1080).jpeg({ quality: 92 }).toFile(f); const r = await gerar({ nome: 'video-abertura', modelo: 'alibaba/happy-wan/image-to-video', custo: 1, entrada: { prompt: videoAbertura, resolution: '1080p', duration: 5, audio: false }, arquivos: { start_image_url: f } }); copyFileSync(r.arquivos.find((a) => a.endsWith('.mp4')), join(VER, 'abertura.mp4')); };
const ETAPAS = { quadro, video, fichas: () => cada(ficha), modelos: () => cada(modelo), esqueletos: () => cada(esqueleto), horizontes: () => Promise.all(Object.keys(horizontes).map(async (n) => editar(`${n}-noite`, anoitecer, '21:9', await imagem(`${n}-dia`, horizontes[n], '21:9')))), grama: () => imagem('grama', grama, '1:1'), torcida: async () => editar('torcida2', torcida2, '21:9', await imagem('torcida1', torcida1, '21:9')) };
const pedidas = process.argv.slice(2);
if (!pedidas.length || pedidas.some((e) => !ETAPAS[e])) { console.error(`etapas: ${Object.keys(ETAPAS).join(' ')}`); process.exit(1); }
const fim = await Promise.allSettled(pedidas.map((e) => ETAPAS[e]()));
for (const f of fim) if (f.status === 'rejected') console.error('FALHOU', f.reason.message);
console.log(`gasto total US$ ${gastos().totalUsd.toFixed(2)}`); process.exitCode = fim.some((f) => f.status === 'rejected') ? 1 : 0;
