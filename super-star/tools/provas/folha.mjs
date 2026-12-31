// Junta os emblemas dos clubes em duas folhas para conferir a olho, com o tamanho real das tabelas ao lado.
import { readdirSync } from 'node:fs'; import sharp from 'sharp';
for (const liga of ['brasil', 'europa']) {
  const f = readdirSync('public/emblemas').filter((x) => x.startsWith(liga)).sort(), c = [];
  for (const [i, n] of f.entries()) { const x = 10 + (i % 6) * 255, y = 10 + Math.floor(i / 6) * 215; c.push({ input: await sharp(`public/emblemas/${n}`).resize(190).toBuffer(), left: x, top: y }, { input: await sharp(`public/emblemas/${n}`).resize(28).toBuffer(), left: x + 200, top: y + 150 }, { input: Buffer.from(`<svg width="60" height="22"><text y="17" font-size="17" fill="#fff" font-family="Arial">${n.slice(7, 10).toUpperCase()}</text></svg>`), left: x + 198, top: y + 10 }); }
  await sharp({ create: { width: 1540, height: Math.ceil(f.length / 6) * 215 + 10, channels: 3, background: '#1c4a35' } }).composite(c).png().toFile(`tools/.cache/ver/clubes-${liga}.png`); console.log(liga, f.length);
}
