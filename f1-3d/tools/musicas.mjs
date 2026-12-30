// Músicas do jogo, sem voz. Uso: node tools/musicas.mjs [nome...]
import { generate, readLedger, safeError, subscription } from './lib/eleven.mjs';
const FIM = 'Instrumental only, no vocals, no voice, constant tempo, full mix from the first second, no long intro, no fade out, ends on the same groove it started with so that it can loop. Original composition.';
const PEDIDOS = {
  menu: `Confident sleek music for the main menu of a modern motor racing video game: 112 BPM, deep analog synth bass, muted electric guitar plucks, crisp drums, wide warm pads, anticipation without tension. ${FIM}`,
  corrida: `Driving music for a daytime car race in a video game: 140 BPM, energetic electronic rock, pulsing synth bass, tight live drums, short distorted guitar riffs, little melody so it does not distract. ${FIM}`,
  noite: `Driving music for a night city race in a video game: 128 BPM, dark synthwave, rolling arpeggiated bass, punchy electronic drums, neon mood, little melody so it does not distract. ${FIM}`,
  podio: `Triumphant victory music for a racing podium in a video game: 124 BPM, bright brass and strings with modern drums and samba percussion, joyful and proud. ${FIM}`,
};
const s = await subscription(); console.log('livres', s.limit - s.used); const nomes = process.argv.slice(2);
for (const [n, prompt] of Object.entries(PEDIDOS).filter(([n]) => !nomes.length || nomes.includes(n))) try { const r = await generate({ id: `musica-${n}`, endpoint: '/v1/music', body: { prompt, music_length_ms: 60000, model_id: 'music_v1' }, query: { output_format: 'mp3_44100_128' }, estimate: 900 }); console.log(n, r.cached ? 'cache' : r.credits); } catch (e) { console.log('FALHOU', n, safeError(e)); }
console.log('estimado até agora', readLedger().spentCredits);
