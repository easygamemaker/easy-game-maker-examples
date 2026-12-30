// Sons do ElevenLabs. Uso: node tools/sons.mjs [nomes]. Grava os originais em art-src/audio-raw.
import { generate, readLedger, safeError, subscription } from './lib/eleven.mjs';
const FIXO = 'Perfectly constant pitch and constant loudness from start to end, no gear changes, no acceleration, no doppler, no reverb, no crowd, no voices, no music, seamless loop.';
const MOTOR = 'Onboard recording right behind the engine of an open-wheel single-seater racing car with a naturally aspirated V10 engine';
const PEDIDOS = {
  'motor-baixo': [`${MOTOR} holding a steady low engine speed around 5000 rpm under light load, throaty mechanical growl. ${FIXO}`, 5, true],
  'motor-medio': [`${MOTOR} holding a steady medium engine speed around 10000 rpm at full throttle, hard metallic howl. ${FIXO}`, 5, true],
  'motor-alto': [`${MOTOR} holding a steady very high engine speed around 17000 rpm at full throttle, screaming piercing wail. ${FIXO}`, 5, true],
  'motor-solto': [`${MOTOR} at steady high engine speed with the throttle closed, coasting, thin hollow overrun sound with small crackles. ${FIXO}`, 5, true],
  marcha: ['Single instant upshift of a racing car with a sequential gearbox: one short sharp exhaust crack and mechanical clunk. No voices, no music.', 0.6, false],
  reduz: ['Single downshift throttle blip of a V10 racing car: one short fierce rev bark with exhaust pops. No voices, no music.', 0.8, false],
  pneu: [`Racing slick tyres sliding on dry asphalt, continuous rubber screech and scrub, no engine. ${FIXO}`, 4, true],
  vento: [`Strong wind rushing past an open cockpit helmet at 300 kilometres per hour, low buffeting roar, no engine. ${FIXO}`, 5, true],
  zebra: [`Racing car tyres running over the ridged kerb of a race track, fast regular deep rattle, no engine. ${FIXO}`, 3, true],
  terra: [`Racing car tyres sliding over grass and gravel, stones hitting the floor, no engine. ${FIXO}`, 4, true],
  raspa: ['Metal skid plate of a racing car scraping the asphalt at very high speed, short harsh grinding burst with sparks, no engine, no voices.', 0.8, false],
  batida: ['Racing car hitting a barrier: one heavy crunch of carbon fibre and metal with a few pieces falling. No voices, no music.', 1.4, false],
  publico: [`Large excited crowd in an outdoor grandstand at a race track, distant cheering and air horns, no engines, no words, no music. Seamless loop.`, 8, true],
  solta: ['Pit stop pneumatic wheel gun loosening one racing wheel nut: single very fast high pitched air impact burst, zzzip, close microphone. No voices, no engine, no music.', 0.6, false],
  aperta: ['Pit stop pneumatic wheel gun tightening one racing wheel nut: rising whirr that ends in rapid hard metallic ratchet hammering, close microphone. No voices, no engine, no music.', 0.7, false],
  macaco: ['Racing pit stop quick lift jack: lever slammed down, one heavy metal clank and the car lifting. No voices, no engine, no music.', 0.6, false],
  desce: ['Racing car dropped from a quick lift jack to the ground: one heavy thud of four rubber tyres with a metal rattle. No voices, no engine, no music.', 0.6, false],
  engata: ['Refuelling nozzle locking on a racing car: one hard metal coupling clunk with a short air hiss. No voices, no engine, no music.', 0.6, false],
  chuva: ['Steady heavy rain falling on asphalt and on a racing car carbon fibre bodywork, dense constant patter, no thunder, no wind gusts, no engine. '+FIXO, 6, true],
  molhado: ['Racing car tyres running fast through standing water on wet asphalt, continuous dense spray hiss, no engine. '+FIXO, 4, true],
  trovao: ['One distant thunder clap rolling over hills, deep, slow decay. No rain, no voices, no music.', 4, false],
  gasolina: [`High flow refuelling hose pumping fuel, dense pressurised liquid rushing through a thick hose, no engine. ${FIXO}`, 3, true],
};
const nomes = process.argv.slice(2); const antes = await subscription(); console.log('plano', antes.tier, 'livres', antes.limit - antes.used);
const lista = Object.entries(PEDIDOS).filter(([n]) => !nomes.length || nomes.includes(n));
for (let i = 0; i < lista.length; i += 3) await Promise.all(lista.slice(i, i + 3).map(async ([id, [text, seg, loop]]) => {
  try { const r = await generate({ id, endpoint: '/v1/sound-generation', body: { text, duration_seconds: seg, prompt_influence: 0.6, loop, model_id: 'eleven_text_to_sound_v2' }, query: { output_format: 'mp3_44100_128' }, estimate: Math.ceil(seg * 40) }); console.log(id, r.cached ? 'cache' : `${r.credits} créditos`); } catch (e) { console.log('FALHOU', id, safeError(e)); } }));
console.log('estimado até agora', readLedger().spentCredits);
