// Uso: node tools/gerar.mjs <etapa...>. Etapas: conceito-faca faca chefe efeitos texturas conceitos cena mapas modelos animar sons video loja
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { transformMesh } from '@gltf-transform/functions';
import sharp from 'sharp';
import { CACHE, gastos, gerar } from './fal.mjs';
import { cena, conceitos, efeitos, horizonte, loja, sons, texturas } from './pedidos.mjs';

const IMAGEM = 'fal-ai/nano-banana-pro';
const VER = join(CACHE, 'ver');
mkdirSync(VER, { recursive: true });

const imagem = async (nome, prompt, aspect_ratio) => {
  const r = await gerar({ nome, modelo: IMAGEM, custo: 0.15, entrada: { prompt, aspect_ratio, resolution: '2K', output_format: 'png' } });
  copyFileSync(r.arquivos[0], join(VER, `${nome}.png`));
  return r.arquivos[0];
};
const todos = (objeto, fn) => Promise.all(Object.entries(objeto).map(([k, v]) => fn(k, v)));
const textura = (n) => imagem(`tex-${n}`, texturas[n], '1:1');
const conceito = (n) => imagem(`ref-${n}`, conceitos[n].texto, conceitos[n].proporcao);
const glb = (r, trecho = '') => r.arquivos.find((a) => a.endsWith('.glb') && a.includes(trecho));

async function mapas(nome) {
  const cor = join(VER, `cor-${nome}.png`);
  await sharp(await textura(nome)).resize(1024, 1024).png().toFile(cor);
  const r = await gerar({ nome: `mapas-${nome}`, modelo: 'fal-ai/patina', custo: 0.05, entrada: { maps: ['normal', 'roughness', 'height'], output_format: 'png', seed: 7 }, arquivos: { image_url: cor } });
  return r.arquivos;
}

const FACES = { fuzil: 40000, faca: 20000, inimigo: 16000, alemao: 24000, arma: 6000 };
export async function modelo(nome) {
  const fino = nome === 'fuzil';
  return gerar({
    nome: `modelo-${nome}`, modelo: 'tripo3d/h3.1/image-to-3d', custo: fino ? 0.6 : 0.3,
    entrada: { pbr: true, texture: true, texture_quality: fino ? 'detailed' : 'standard', geometry_quality: fino ? 'detailed' : 'standard', face_limit: FACES[nome], model_seed: 7, texture_seed: 7 },
    arquivos: { image_url: await conceito(nome) },
  });
}

/** 690 anda atirando, 654 corre com fuzil, 177 leva tiro, 183 cai para trás, 184 cai para a frente. */
const ANIMACOES = [690, 654, 177, 183, 184];
/** O Tripo entrega o corpo olhando para +x e o esqueleto do Meshy supõe +z: sem girar antes, a malha rasga. */
async function deFrente(origem, nome) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(origem);
  const giro = [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1];
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) transformMesh(n.getMesh(), giro);
  const destino = join(VER, `${nome}-de-frente.glb`);
  await io.write(destino, doc);
  return destino;
}

const animado = async (nome, saida, altura) =>
  gerar({ nome: saida, modelo: 'fal-ai/meshy/rigging/multi-animation', custo: 0.2 + 0.12 * ANIMACOES.length, entrada: { height_meters: altura, animation_action_ids: ANIMACOES }, arquivos: { model_url: await deFrente(glb(await modelo(nome)), nome) } });
const som = (n, [text, duration_seconds]) =>
  gerar({ nome: `som-${n}`, modelo: 'fal-ai/elevenlabs/sound-effects/v3', custo: Math.ceil(duration_seconds * 0.2) / 100, entrada: { text, duration_seconds, prompt_influence: 0.6, loop: n === 'ambiente', output_format: 'mp3_44100_128' } });

const ETAPAS = {
  'conceito-faca': () => conceito('faca'),
  faca: () => Promise.all([modelo('faca'), ...['golpe', 'corte', 'lamina', 'saque', 'pouso'].map((n) => som(n, sons[n]))]),
  'conceito-chefe': () => conceito('alemao'),
  texturas: () => todos(texturas, textura),
  conceitos: () => todos(conceitos, conceito),
  cena: () => Promise.all([imagem('cena', cena, '16:9'), imagem('horizonte', horizonte, '21:9')]),
  mapas: () => todos(texturas, mapas),
  modelos: () => todos(conceitos, modelo),
  animar: () => animado('inimigo', 'corpo-animado', 1.78),
  chefe: async () => {
    await animado('alemao', 'alemao-animado', 1.96);
    await som('grito', sons.grito);
  },
  sons: () => todos(sons, som),
  efeitos: () =>
    Promise.all([
      gerar({ nome: 'fx-explosao', modelo: 'bytedance/seedance-2.5/text-to-video', custo: 0.89, entrada: { prompt: efeitos.explosao, resolution: '480p', duration: '4', aspect_ratio: '1:1', generate_audio: false, bitrate_mode: 'high' } }),
      imagem('fx-clarao', efeitos.clarao, '1:1'),
      imagem('fx-fumaca', efeitos.fumaca, '1:1'),
    ]),
  loja: () => todos(loja, (n, { texto, proporcao }) => imagem(`loja-${n}`, texto, proporcao)),
  video: async () =>
    gerar({ nome: 'video-abertura', modelo: 'alibaba/happy-wan/image-to-video', custo: 0.5, entrada: { prompt: 'Slow steady camera push forward up the alley. Mist drifts gently, cables sway a little, dust glows in the low sun. Nobody appears. Realistic, no cuts.', resolution: '720p', duration: 5, audio: false }, arquivos: { start_image_url: await imagem('cena', cena, '16:9') } }),
};

const pedidas = process.argv.slice(2);
if (!pedidas.length || pedidas.some((e) => !ETAPAS[e])) {
  console.error(`etapas: ${Object.keys(ETAPAS).join(' ')}`);
  process.exit(1);
}
const fim = await Promise.allSettled(pedidas.map((e) => ETAPAS[e]()));
for (const f of fim) if (f.status === 'rejected') console.error('FALHOU', f.reason.message);
console.log(`gasto total US$ ${gastos().totalUsd.toFixed(2)}`);
process.exitCode = fim.some((f) => f.status === 'rejected') ? 1 : 0;
