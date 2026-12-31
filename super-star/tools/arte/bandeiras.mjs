// Bandeiras das 48 seleções, a partir do pacote livre flag-icons (licença MIT). node tools/arte/bandeiras.mjs
import { mkdirSync } from 'node:fs'; import sharp from 'sharp';
const PAIS = 'esp es fra fr arg ar ing gb-eng bra br por pt ale de hol nl bel be mar ma cro hr col co uru uy nor no sui ch jap jp sen sn eua us mex mx equ ec aut at tur tr sue se cor kr civ ci alg dz egi eg aus au pag py can ca ira ir esc gb-sct tch cz bos ba tun tn gan gh rdc cd pan pa uzb uz ars sa cat qa afs za irq iq jor jo cab cv nze nz hai ht cur cw'.split(' ');
mkdirSync('public/emblemas', { recursive: true });
for (let i = 0; i < PAIS.length; i += 2) await sharp(`node_modules/flag-icons/flags/4x3/${PAIS[i + 1]}.svg`, { density: 144 }).resize(256, 192).webp({ quality: 90 }).toFile(`public/emblemas/nacoes-${PAIS[i]}.webp`);
console.log(PAIS.length / 2, 'bandeiras');
