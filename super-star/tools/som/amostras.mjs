/** Amostras para a página de escuta: vozes, torcida e efeitos. node tools/som/amostras.mjs [--preco] [grupo] */
import { generate, readLedger, safeError, subscription } from './eleven.mjs';
const LIMPO = 'No music, no commentator, no intelligible words.', SECO = 'Dry close recording, single event, no voices, no music, no reverb tail.';
const LANCE = '[excited] Lá vem o camisa nove, passou pelo primeiro, abriu espaço, vai bater!', GOL = '[shouting] Goooooooool! É do Rio Rubro-Negro! No ângulo, sem chance para o goleiro!', ANALISE = '[calm] Ele viu a barreira saltar e bateu por fora. Falta muito bem cobrada, não dava para o goleiro chegar.';
export const NARRADORES = { a: ['Voz A', 'bIHbv24MWmeRgasZH58o'], b: ['Voz B', 'TX3LPaxmHKxFdv7VOQHJ'], c: ['Voz C', 'pNInz6obpgDQGcFmaJgB'], d: ['Voz D', 'nPczCjzI2devNBz1zQrb'], e: ['Voz E', 'iP95p4xoKVk53GoZ742B'], f: ['Voz F', 'SOYHLrjzK2X1ezoPC6cr'] };
export const COMENTARISTAS = { a: ['Voz 1', 'JBFqnCBsd6RMkjVDRZzb'], b: ['Voz 2', 'pqHfZKP75CvOlQylNhV4'], c: ['Voz 3', 'cjVigY5qzO86Huf0OWal'] };
/** nome: [título, segundos, repete, descrições] */
export const SONS = {
  ambiente: ['Torcida durante o jogo', 12, true, [`Large Brazilian football stadium crowd during open play, dense continuous murmur with distant drums and scattered shouts, wide stereo. ${LIMPO}`, `Huge packed football stadium ambience, steady roar of sixty thousand people, no drums, occasional distant whistles from fans. ${LIMPO}`]],
  batuque: ['Batuque da arquibancada', 10, true, [`Brazilian football supporters drumming section in the stands, samba surdo and snare groove with crowd clapping along, steady tempo. ${LIMPO}`, `Football ultras in the stands chanting wordless oh-oh-oh melody together with big bass drum and claps, steady tempo. ${LIMPO}`]],
  gol: ['Explosão do gol', 6, false, [`Football stadium crowd suddenly exploding in joy at a goal, instant massive roar, screaming and jumping, slowly settling. ${LIMPO}`, `Sixty thousand football fans erupting at a last minute goal, deafening roar with air horns and drums. ${LIMPO}`]],
  uuh: ['Quase gol', 2.5, false, [`Football stadium crowd reacting to a near miss, huge collective disappointed "ooooh" falling in pitch. ${LIMPO}`, `Large football crowd gasping then groaning together as the ball hits the post. ${LIMPO}`]],
  vaia: ['Vaia', 4, false, [`Football stadium crowd booing and whistling loudly at the referee. ${LIMPO}`]],
  chuva: ['Chuva no gramado', 6, true, ['Steady rain falling on a grass football pitch in an open stadium, dense soft patter, no thunder, no voices, no music, constant loudness, seamless loop.']],
  chute: ['Chute forte', 0.6, false, [`Powerful football kick, boot striking a leather soccer ball, deep punchy thump. ${SECO}`, `Hard soccer shot, tight leather slap with low thud. ${SECO}`, `Football struck cleanly with the laces, sharp crack and body. ${SECO}`]],
  passe: ['Passe', 0.5, false, [`Soft short soccer pass, inside of the boot tapping a leather ball on grass. ${SECO}`, `Light football touch, small dull tap on leather. ${SECO}`]],
  trave: ['Bola na trave', 1.2, false, ['Soccer ball hitting a hollow aluminium goalpost hard, ringing metallic clang. No voices, no music.', 'Football smashing the crossbar, dull metal bong with short ring and net rattle. No voices, no music.']],
  rede: ['Bola na rede', 0.9, false, ['Soccer ball hitting the back of a goal net, nylon swish and ripple. No voices, no music.', 'Football bulging the goal net, taut cords snapping with soft rustle. No voices, no music.']],
  luva: ['Defesa', 0.6, false, [`Goalkeeper gloves slapping a fast soccer ball away, latex smack. ${SECO}`, `Goalkeeper catching a hard shot with both gloves, firm muffled thud. ${SECO}`]],
  apito: ['Apito da falta', 0.8, false, ['Football referee pealess whistle, one short sharp blast outdoors in a stadium. No voices, no music, no crowd.', 'Classic pea referee whistle, one short trilled blast outdoors. No voices, no music, no crowd.']],
  apitofim: ['Apito final', 3, false, ['Football referee whistle at full time: two short blasts then one long blast, outdoors. No voices, no music, no crowd.']],
};
export const FALAS = [...Object.entries(NARRADORES).flatMap(([k, [, voz]]) => [{ id: `narra-${k}-lance`, voz, texto: LANCE, estavel: 0.5 }, { id: `narra-${k}-gol`, voz, texto: GOL, estavel: 0 }]), ...Object.entries(COMENTARISTAS).map(([k, [, voz]]) => ({ id: `comenta-${k}`, voz, texto: ANALISE, estavel: 0.5 }))];
export const EFEITOS = Object.entries(SONS).flatMap(([n, [, seg, loop, l]]) => l.map((text, i) => ({ id: `som-${n}-${i + 1}`, text, seg, loop })));
if (import.meta.url === `file://${process.argv[1]}`) {
  const pedidos = [...FALAS.map((f) => ({ id: f.id, endpoint: `/v1/text-to-speech/${f.voz}`, body: { text: f.texto, model_id: 'eleven_v3', language_code: 'pt', voice_settings: { stability: f.estavel } }, estimate: f.texto.length })), ...EFEITOS.map((e) => ({ id: e.id, endpoint: '/v1/sound-generation', body: { text: e.text, duration_seconds: e.seg, prompt_influence: 0.55, loop: e.loop, model_id: 'eleven_text_to_sound_v2' }, estimate: Math.ceil(e.seg * 40) }))].filter((p) => !process.argv[2] || process.argv[2].startsWith('--') || p.id.startsWith(process.argv[2]));
  console.log(pedidos.length, 'pedidos,', pedidos.reduce((s, p) => s + p.estimate, 0), 'créditos'); if (process.argv.includes('--preco')) process.exit();
  for (let i = 0; i < pedidos.length; i += 4) await Promise.all(pedidos.slice(i, i + 4).map(async (p) => { try { const r = await generate({ ...p, query: { output_format: 'mp3_44100_128' } }); console.log(p.id, r.cached ? 'cache' : r.credits); } catch (e) { console.log('FALHOU', p.id, safeError(e)); } }));
  const s = await subscription(); console.log('estimado', readLedger().spentCredits, 'livres agora', s.limit - s.used);
}
