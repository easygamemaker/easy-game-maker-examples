// Uso: node tools/gerar.mjs <etapa...>. Etapas: texturas mapas folhas torcida cartazes ficha mecanico esqueleto
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { transformMesh } from '@gltf-transform/functions';
import sharp from 'sharp';
import { CACHE, gastos, gerar } from './fal.mjs';
import { recortar } from './ficha.mjs';
import { abertura, cartazes, fileiras, folhas, lugares, mecanico, podios, texturas, torcida, videos } from './pedidos.mjs';
const VER = join(CACHE, 'ver'); mkdirSync(VER, { recursive: true });
const imagem = async (nome, prompt, aspect_ratio = '1:1') => { const r = await gerar({ nome, modelo: 'fal-ai/nano-banana-pro', custo: 0.15, entrada: { prompt, aspect_ratio, resolution: '2K', output_format: 'png' } }); copyFileSync(r.arquivos[0], join(VER, `${nome}.png`)); return r.arquivos[0]; };
const mapas = async (n) => { const cor = join(VER, `cor-${n}.png`); await sharp(await imagem(n, texturas[n])).resize(1024, 1024).png().toFile(cor);
  const r = await gerar({ nome: `mapas-${n}`, modelo: 'fal-ai/patina', custo: 0.05, entrada: { maps: ['normal', 'roughness'], output_format: 'png', seed: 7 }, arquivos: { image_url: cor } }); console.log(r.arquivos.join('\n')); };
// Frente, lado e costas entram juntas no Tripo; o Meshy supõe o corpo olhando para +z, e o Tripo entrega para +x.
const modelo = async () => gerar({ nome: 'modelo-mecanico', modelo: 'tripo3d/h3.1/multiview-to-3d', custo: 0.6, entrada: { pbr: true, texture: true, texture_quality: 'detailed', geometry_quality: 'detailed', face_limit: 60000, model_seed: 7, texture_seed: 7 }, arquivos: { image_urls: await recortar(await imagem('ficha-mecanico', mecanico, '16:9'), VER, 'mecanico') } });
const esqueleto = async () => {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), doc = await io.read((await modelo()).arquivos.find((a) => a.endsWith('.glb')));
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) transformMesh(n.getMesh(), [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1]);
  const de = join(VER, 'mecanico-de-frente.glb'); await io.write(de, doc);
  return gerar({ nome: 'corpo-mecanico', modelo: 'fal-ai/meshy/rigging', custo: 0.2, entrada: { height_meters: 1.8, include_fingers: false }, arquivos: { model_url: de } });
};
const cena = async (nome, prompt, foto) => { const r = await gerar({ nome, modelo: 'fal-ai/nano-banana-pro/edit', custo: 0.15, entrada: { prompt, aspect_ratio: '16:9', resolution: '2K', output_format: 'png' }, arquivos: { image_urls: [foto] } }); copyFileSync(r.arquivos[0], join(VER, `${nome}.png`)); return r.arquivos[0]; };
const quadroDaAbertura = () => cena('cena-abertura', abertura, 'art-src/carro-referencia.png');
const quadroDoPodio = (n) => cena(`cena-podio-${n}`, podios[n], join(VER, `cartaz-${n}.png`));
const video = async (nome, quadro, prompt) => { const f = join(VER, `${nome}-inicio.jpg`); await sharp(quadro).resize(1920, 1080).jpeg({ quality: 92 }).toFile(f); const r = await gerar({ nome, modelo: 'alibaba/happy-wan/image-to-video', custo: 1, entrada: { prompt, resolution: '1080p', duration: 5, audio: false }, arquivos: { start_image_url: f } }); copyFileSync(r.arquivos.find((a) => a.endsWith('.mp4')), join(VER, `${nome}.mp4`)); };
const ETAPAS = {
  lugares: () => Promise.all(Object.entries(lugares).map(([n, [t, a]]) => imagem(n, t, a))),
  cenas: () => Promise.all([quadroDaAbertura(), ...Object.keys(podios).map(quadroDoPodio)]),
  videos: async () => Promise.all([video('video-abertura', await quadroDaAbertura(), videos.abertura), ...Object.keys(podios).map(async (n) => video(`video-podio-${n}`, await quadroDoPodio(n), videos.podio))]),
  ficha: () => imagem('ficha-mecanico', mecanico, '16:9'), mecanico: modelo, esqueleto, texturas: () => Promise.all(Object.entries(texturas).map(([n, t]) => imagem(n, t))), mapas: () => Promise.all(Object.keys(texturas).map(mapas)), folhas: () => imagem('folhas', folhas), torcida: () => imagem('torcida', torcida),
  fileiras: () => imagem('fileiras', fileiras),
  cartazes: () => Promise.all(Object.entries(cartazes).map(async ([n, t]) => { const f = await imagem(`cartaz-${n}`, t, '4:5'); mkdirSync('public/arte', { recursive: true }); await sharp(f).resize(800, 1000).webp({ quality: 82 }).toFile(`public/arte/equipe-${n}.webp`); })) };
const r = await Promise.allSettled(process.argv.slice(2).map((e) => ETAPAS[e]())); for (const x of r) if (x.status === 'rejected') console.log('FALHOU', x.reason.message);
console.log(`gasto total US$ ${gastos().totalUsd.toFixed(2)}`);
