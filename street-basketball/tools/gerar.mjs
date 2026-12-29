// Uso: node tools/gerar.mjs <etapa...>. Etapas: fichas modelos esqueletos
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { transformMesh } from '@gltf-transform/functions';
import { CACHE, gastos, gerar } from './fal.mjs';
import { recortar } from './ficha.mjs';
import sharp from 'sharp';
import { atletas, cartazes, cenas, icone, musicas, paineis, plateia2, sons, tenis, texturas, videos } from './pedidos.mjs';

const VER = join(CACHE, 'ver');
mkdirSync(VER, { recursive: true });
const so = process.env.SO?.split(',');
const cada = (objeto, fn) => Promise.all(Object.entries(objeto).filter(([k]) => !so || so.includes(k)).map(([k, v]) => fn(k, v)));

export const imagem = async (nome, prompt, aspect_ratio) => {
  const r = await gerar({ nome, modelo: 'fal-ai/nano-banana-pro', custo: 0.15, entrada: { prompt, aspect_ratio, resolution: '2K', output_format: 'png' } });
  copyFileSync(r.arquivos[0], join(VER, `${nome}.png`));
  return r.arquivos[0];
};
const ficha = async (n) => {
  const de = await imagem(`ficha-${n}`, atletas[n].texto, '16:9');
  if (!tenis[n]) return de;
  const r = await gerar({ nome: `tenis-${n}`, modelo: 'fal-ai/nano-banana-pro/edit', custo: 0.15, entrada: { prompt: tenis[n], aspect_ratio: '16:9', resolution: '2K', output_format: 'png' }, arquivos: { image_urls: [de] } });
  copyFileSync(r.arquivos[0], join(VER, `ficha-${n}.png`));
  return r.arquivos[0];
};
/** Frente, lado e costas entram juntas, na ordem que o Tripo pede. */
const modelo = async (n) => gerar({
  nome: `modelo-${n}`, modelo: 'tripo3d/h3.1/multiview-to-3d', custo: 0.4,
  entrada: { pbr: true, texture: true, texture_quality: 'detailed', geometry_quality: 'standard', face_limit: 24000, model_seed: 7, texture_seed: 7 },
  arquivos: { image_urls: await recortar(await ficha(n), VER, n) },
});

/** O Tripo entrega o corpo olhando para +x e o esqueleto do Meshy supõe +z: sem girar antes, a malha rasga. */
async function deFrente(origem, nome) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(origem);
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) transformMesh(n.getMesh(), [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1]);
  const destino = join(VER, `${nome}-de-frente.glb`);
  await io.write(destino, doc);
  return destino;
}
const esqueleto = async (n) => {
  const m = await modelo(n);
  return gerar({ nome: `corpo-${n}`, modelo: 'fal-ai/meshy/rigging', custo: 0.2, entrada: { height_meters: atletas[n].altura, include_fingers: true }, arquivos: { model_url: await deFrente(m.arquivos.find((a) => a.endsWith('.glb')), n) } });
};

// Gestos sem captura de basquete: comemorar (59, 403), cair (187) e levantar (344).
const gestos = async () => {
  const m = await modelo('duda');
  return gerar({ nome: 'gestos', modelo: 'fal-ai/meshy/rigging/multi-animation', custo: 0.2 + 0.12 * 4, entrada: { height_meters: atletas.duda.altura, animation_action_ids: [59, 403, 187, 344] }, arquivos: { model_url: await deFrente(m.arquivos.find((a) => a.endsWith('.glb')), 'duda') } });
};

const textura = async (n) => {
  const cor = join(VER, `cor-${n}.png`);
  await sharp(await imagem(`tex-${n}`, texturas[n], '1:1')).resize(1024, 1024).png().toFile(cor);
  return gerar({ nome: `mapas-${n}`, modelo: 'fal-ai/patina', custo: 0.05, entrada: { maps: ['normal', 'roughness', 'height'], output_format: 'png', seed: 7 }, arquivos: { image_url: cor } });
};
const painel = async (n) => {
  const de = await imagem(n, paineis[n].texto, paineis[n].proporcao);
  if (n !== 'plateia1') return de;
  // A mesma gente comemorando: a segunda foto parte da primeira.
  const r = await gerar({ nome: 'plateia2', modelo: 'fal-ai/nano-banana-pro/edit', custo: 0.15, entrada: { prompt: plateia2, aspect_ratio: '21:9', resolution: '2K', output_format: 'png' }, arquivos: { image_urls: [de] } });
  copyFileSync(r.arquivos[0], join(VER, 'plateia2.png'));
};

const som = (n, [text, duration_seconds]) => gerar({ nome: `som-${n}`, modelo: 'fal-ai/elevenlabs/sound-effects/v3', custo: Math.ceil(duration_seconds * 0.2) / 100, entrada: { text, duration_seconds, prompt_influence: 0.6, loop: n === 'murmurio', output_format: 'mp3_44100_128' } });

const musica = (n, prompt) => gerar({ nome: `musica-${n}`, modelo: 'fal-ai/elevenlabs/music', custo: 0.6, entrada: { prompt, music_length_ms: 60000, force_instrumental: true, output_format: 'mp3_44100_128' } });

/** Imagem que parte das fichas dos atletas, para o rosto e o uniforme serem os mesmos do jogo. */
const comFichas = async (nome, { de, texto }, proporcao) => {
  if (!de.length) return imagem(nome, texto, proporcao);
  const r = await gerar({ nome, modelo: 'fal-ai/nano-banana-pro/edit', custo: 0.15, entrada: { prompt: texto, aspect_ratio: proporcao, resolution: '2K', output_format: 'png' }, arquivos: { image_urls: await Promise.all(de.map(ficha)) } });
  copyFileSync(r.arquivos[0], join(VER, `${nome}.png`));
  return r.arquivos[0];
};
const cena = (n) => comFichas(`cena-${n}`, cenas[n], '16:9');
const video = async (n) => gerar({ nome: `video-${n}`, modelo: 'alibaba/happy-wan/image-to-video', custo: 0.5, entrada: { prompt: videos[n], resolution: '720p', duration: 5, audio: false }, arquivos: { start_image_url: await cena({ abertura: 'capa', taca: 'taca' }[n]) } });

const ETAPAS = { artes: () => Promise.all([cada(cartazes, (n, c) => comFichas(`cartaz-${n}`, c, '4:5')), cada(cenas, cena), so ? null : imagem('icone', icone, '1:1')]), videos: () => cada(videos, video), musicas: () => cada(musicas, musica), sons: () => cada(sons, som), quadra: () => Promise.all([cada(texturas, textura), cada(paineis, painel)]), gestos, fichas: () => cada(atletas, ficha), modelos: () => cada(atletas, modelo), esqueletos: () => cada(atletas, esqueleto) };
const pedidas = process.argv.slice(2);
if (!pedidas.length || pedidas.some((e) => !ETAPAS[e])) { console.error(`etapas: ${Object.keys(ETAPAS).join(' ')}`); process.exit(1); }
const fim = await Promise.allSettled(pedidas.map((e) => ETAPAS[e]()));
for (const f of fim) if (f.status === 'rejected') console.error('FALHOU', f.reason.message);
console.log(`gasto total US$ ${gastos().totalUsd.toFixed(2)}`);
process.exitCode = fim.some((f) => f.status === 'rejected') ? 1 : 0;
