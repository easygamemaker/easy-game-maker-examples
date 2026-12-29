// Monta store/ (capa, ícone e capturas do Play). Antes: gerar.mjs artes e capturas.mjs das três quadras e a foto da escolha das duplas (escolha.jpg).
import { existsSync, mkdirSync } from 'node:fs';
import sharp from 'sharp';
const [VER, FOTOS] = ['tools/.cache/ver', 'tools/.cache/fotos/loja'];
mkdirSync('store', { recursive: true });
const { width: w, height: h } = await sharp(`${VER}/cena-capa.png`).metadata(), larg = Math.round((h * 4) / 3);
await sharp(`${VER}/cena-capa.png`).extract({ left: w - larg, top: 0, width: larg, height: h }).resize(1600, 1200).jpeg({ quality: 88 }).toFile('store/cover.jpg');
const lado = (await sharp(`${VER}/icone.png`).metadata()).width, borda = Math.round(lado * 0.1);
await sharp(`${VER}/icone.png`).extract({ left: borda, top: borda, width: lado - 2 * borda, height: lado - 2 * borda }).resize(512, 512).png().toFile('store/icon.png');
const CAPTURAS = ['morro-lateral-2', 'orla-atras-1', 'viaduto-lateral-1', 'morro-lateral-3', 'orla-atras-3', 'escolha'];
for (const [i, n] of CAPTURAS.entries()) { const de = `${FOTOS}/${n}.jpg`; if (!existsSync(de)) { console.log('falta', n); continue; } await sharp(de).jpeg({ quality: 88 }).toFile(`store/screenshot-${i + 1}.jpg`); }
