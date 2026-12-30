// Monta store/ (capa, ícone e capturas do Play) e o ícone da aba. Antes: gerar.mjs cenas e as fotos de foto.mjs em tools/.cache/fotos/loja. Uso: node tools/loja.mjs
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import sharp from 'sharp';
const QUADRO = 'tools/.cache/ver/cena-abertura.png', FOTOS = 'tools/.cache/fotos/loja', LETRA = 'node_modules/@fontsource/saira-extra-condensed/files/saira-extra-condensed-latin-800-normal.woff2';
mkdirSync('store', { recursive: true });
const { width: L, height: A } = await sharp(QUADRO).metadata(), u = L / 1200, b64 = (f) => readFileSync(f).toString('base64');
const largo = Math.floor((A * 4) / 3), fundo = await sharp(QUADRO).extract({ left: Math.min(L - largo, Math.round(306 * u)), top: 0, width: largo, height: A }).resize(1600, 1200).jpeg({ quality: 95 }).toBuffer();
// O nome entra por cima, com a mesma letra das telas do jogo.
const n = await chromium.launch({ channel: 'chrome' }), p = await n.newPage({ viewport: { width: 1600, height: 1200 } });
await p.setContent(`<style>@font-face{font-family:S;src:url(data:font/woff2;base64,${b64(LETRA)})}body{margin:0;width:1600px;height:1200px;background:linear-gradient(#0a0d12cc,#0a0d1200 46%),url(data:image/jpeg;base64,${fundo.toString('base64')});color:#fff;font:800 290px/0.86 S}h1{position:absolute;left:84px;top:78px;margin:0;font:inherit}b{display:inline-block;margin-left:26px;padding:16px 20px 12px;font:800 104px/0.86 S;background:#f59b12;color:#14171c;vertical-align:34px}</style><h1>Formula Z<b>3D</b></h1>`);
await p.evaluate(() => document.fonts.ready); await sharp(await p.screenshot()).jpeg({ quality: 88 }).toFile('store/cover.jpg'); await n.close();
const icone = await sharp(QUADRO).extract({ left: Math.round(545 * u), top: Math.round(150 * u), width: Math.round(430 * u), height: Math.round(430 * u) }).png().toBuffer();
await sharp(icone).resize(512, 512).png().toFile('store/icon.png'); await sharp(icone).resize(64, 64).png().toFile('public/icone.png');
const CAPTURAS = ['a/f1', 'e/f2', 'b/f2', 'c/f2', 'd/f0', 'e/f3'];
await Promise.all(CAPTURAS.map((c, i) => sharp(`${FOTOS}/${c}.png`).jpeg({ quality: 88 }).toFile(`store/screenshot-${i + 1}.jpg`)));
