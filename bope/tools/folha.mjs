// Junta imagens numa folha para olhar de uma vez: node tools/folha.mjs saida.jpg colunas largura img...
import sharp from 'sharp';
const [saida, col, larg, ...imgs] = process.argv.slice(2);
const w = Number(larg), c = Number(col), h = saida.includes('quadrada') ? w : Math.round((w * 9) / 16);
const p = await Promise.all(imgs.map((i) => sharp(i).flatten({ background: '#888' }).resize(w, h, { fit: 'inside' }).toBuffer()));
await sharp({ create: { width: w * c, height: h * Math.ceil(imgs.length / c), channels: 3, background: '#222' } }).composite(p.map((input, i) => ({ input, left: (i % c) * w, top: Math.floor(i / c) * h }))).jpeg({ quality: 85 }).toFile(saida);
