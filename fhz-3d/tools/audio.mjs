// Generates the sounds with ElevenLabs and writes trimmed, levelled mp3 files. Usage: node tools/audio.mjs [id,id]
// Needs ELEVENLABS_API_KEY in the environment and ffmpeg. Unchanged jobs come from the cache and cost nothing.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { RAW_DIR, ROOT, generate, readLedger, safeError } from './lib/eleven.mjs';

const OUT = join(ROOT, 'public', 'audio');
const FORMAT = 'mp3_44100_128';
const TRAILER = join(ROOT, 'art-src', 'trailer', 'audio');
const LOOP_FADE = 2.5;
/** `hit` is for the last blow of a stage, louder than everything else. */
const LOUDNESS = { sfx: -16, hit: -11, loop: -26, music: -20, voice: -15, film: -18 };

/** Short sounds with silence inside come out too low from the levelling: dB to add, with the peaks held. */
const BOOST = { botao: 7, folha: 4, estouro: 3, canhao: 2 };

/** id: [seconds, prompt] */
const SFX = {
  puxar: [0.9, 'Thick rubber band of a big slingshot being stretched slowly, creaky elastic tension rising, cartoon, dry, close'],
  soltar: [0.7, 'Giant slingshot released, snappy rubber twang and a fast air whoosh, cartoon, punchy'],
  pancada: [0.8, 'Cartoon heavy punch impact, big juicy fruit smashing into a face, deep thump and a wet squish, funny, starts immediately'],
  estouro: [1.0, 'Big juicy orange bursting apart, wet pop, pulp and juice splashing on grass, cartoon, starts immediately'],
  quique: [0.5, 'Rubbery fruit bouncing on grass, short soft boing thud, cartoon'],
  poder: [0.9, 'Angry little cartoon hero power up, quick rising magical whoosh with a small fierce growl, energetic'],
  zumbi_1: [1.2, 'Funny goofy cartoon zombie moan, dumb and hungry, one single voice, family film'],
  zumbi_2: [1.0, 'Silly young cartoon zombie groan with tongue out, one single voice, family film'],
  zumbi_ai: [0.9, 'Goofy cartoon zombie surprised yelp when hit, comic, one single voice'],
  derreter: [1.6, 'Cartoon slime character melting into a bubbling puddle, gooey, squishy, ending in one small bubble pop'],
  ataque: [1.4, 'Cartoon zombie smashing a metal slingshot, clang, springs and wood breaking, comic'],
  carregar: [0.5, 'Small fruit hopping on a leather pouch, cute pop, short'],
  golpe: [1.8, 'Epic anime style final blow stinger, reversed whoosh into one huge orchestral hit with brass and deep drum, dramatic comic, starts immediately', 'hit'],
  vitoria: [4.5, 'Joyful short victory fanfare of an animated family film, brass, accordion and hand claps, happy ending chord', 'hit'],
  derrota: [3.5, 'Comic short defeat jingle, sad wobbly trombone going down with a pizzicato ending, animated family film'],
  estrela: [0.7, 'Bright sparkling star award chime, one single bell note with glitter'],
  pronto: [0.6, 'Playful wooden percussion pickup, two quick knocks, game countdown'],
  ja: [0.8, 'Short cheerful start whistle with a cymbal splash, cartoon'],
  cuspe: [0.6, 'Cartoon character spitting three seeds very fast, pfft pfft pfft like a tiny machine gun, comic, dry, starts immediately'],
  explosao: [1.3, 'Big cartoon coconut bomb explosion, deep boom with a wooden crack and a splash of milk, funny, starts immediately', 'hit'],
  vento: [8, 'Strong steady wind rushing past in free fall high in the sky, smooth and airy, seamless loop, no voices', 'loop'],
  canhao: [1.2, 'Old circus cannon fires far below, comic deep boom with a hollow metal ring and a funny rising scream, starts immediately'],
  anel: [0.7, 'Passing through a magic ring of juice drops, quick bright sparkling swoosh going up, one happy chime'],
  folha: [0.9, 'Giant leaf opens like a parachute, quick rustle and one big soft whump of air, creaking vines, starts immediately'],
  botao: [2.2, 'Huge red button pressed, heavy mechanical click, a short silence, then a warm wide magical blast with shimmer', 'hit'],
  ui_ok: [0.5, 'Juicy soft bubble pop button click, short, dry'],
};
const MUSIC = {
  musica_titulo: [60, 'Instrumental, main title theme of a 3D animated family adventure comedy, 124 bpm in C major with a cheeky minor turn: playful pizzicato strings, twangy surf guitar melody, tuba bass, brass stabs, hand claps and a spooky theremin answering, heroic and funny, catchy hook, no vocals, steady level with no intro and no ending'],
  musica_italia: [75, 'Instrumental, fast comic battle theme with Italian flavour, tarantella feel at 132 bpm in A minor: accordion and mandolin trading a catchy melody, tambourine, upright bass, sneaky clarinet and small brass hits, mischievous zombie comedy of a 3D animated film, no vocals, steady level with no intro and no ending'],
  musica_rio: [70, 'Instrumental, fast comic battle theme with Brazilian flavour, samba and chorinho feel at 130 bpm in D minor: cavaquinho and flute trading a catchy melody, pandeiro, cuica laughing, surdo drum, small brass hits, mischievous zombie comedy of a 3D animated film, no vocals, steady level with no intro and no ending'],
  musica_franca: [70, 'Instrumental, fast comic battle theme with French flavour, gypsy jazz swing at 134 bpm in E minor: two acoustic guitars, violin and musette accordion trading a catchy melody, walking upright bass, brushes, sneaky clarinet, mischievous zombie comedy of a 3D animated film, no vocals, steady level with no intro and no ending'],
  musica_novayork: [70, 'Instrumental, fast comic battle theme with New York flavour, big band swing meets funk at 128 bpm in C minor: muted trumpets, baritone sax riff, slap bass, drum kit, spy guitar, night city mood, mischievous zombie comedy of a 3D animated film, no vocals, steady level with no intro and no ending'],
};
Object.assign(MUSIC, {
  musica_favela: [70, 'Instrumental, fast comic battle theme with Rio street party flavour, 130 bpm in G minor: light funk carioca beat made with hand percussion and surdo, cavaquinho riff, whistles, cuica laughing, tuba bass, small brass hits, mischievous zombie comedy of a 3D animated film, no vocals, steady level with no intro and no ending'],
  musica_saofrancisco: [70, 'Instrumental, fast comic battle theme with sunny Californian flavour, surf rock meets 60s psychedelic organ at 134 bpm in E minor: twangy guitar with spring reverb, combo organ, tambourine, driving drums, spooky theremin, mischievous zombie comedy of a 3D animated film, no vocals, steady level with no intro and no ending'],
  musica_fabrica: [80, 'Instrumental, epic final stage of a 3D animated family film, skydiving at 150 bpm in D minor: racing staccato strings, big taiko drums, heroic french horns with a catchy theme, tribal jungle percussion, a spooky theremin for the zombies, tense and fun, no vocals, steady level with no intro and no ending'],
});
/** Only for the trailer: they do not go to the game. */
const FILM = {
  trailer_festa: [32, 'Instrumental, warm joyful orchestral music of a 3D animated family film, 120 bpm in C major: hopeful strings and glockenspiel that open at once into a big happy celebration with brass, claps and piano, no vocals'],
  trailer_medo: [24, 'Instrumental, the same happy family film music going wrong: detuned music box and strings that slowly bend out of tune, low pulsing bass like a heartbeat, rising dissonant strings, ending in a sudden hit and silence, comic horror, no vocals'],
  filme_antidoto: [38, 'Instrumental, orchestral film cue of a 3D animated family adventure: first 14 seconds soft and hopeful with celesta and warm strings, then a determined march builds with snare drum and horns for an aeroplane taking off, growing bigger and more dangerous with low brass and drums until a huge heroic last chord, no vocals'],
  filme_final: [30, 'Instrumental, orchestral finale of a 3D animated family film: opens at once with one shining magical chord, then tender piano and strings full of relief for 10 seconds, then a joyful triumphant celebration with brass, choir like strings, claps and bells, big happy ending chord, no vocals'],
  trailer_caos: [36, 'Instrumental, epic comic action of a 3D animated zombie film, 140 bpm in D minor: driving taiko drums, staccato strings, brass stabs and a spooky theremin, growing tension until the end, no vocals'],
};
/** Lines of the narrator, word for word from the trailer of 2013. */
const NARRATOR = 'nPczCjzI2devNBz1zQrb';
const LINES = {
  fala_1: 'The people of the world have become so overpowerful... abusing with their greed, vanity, and gluttony.',
  fala_2: 'The people playing God... are causing their own destruction.',
  fala_3: 'And now... only the force of nature that they have also abused... can save them.',
};

const jobs = [
  ...Object.entries(SFX).map(([id, [seconds, text, kind = 'sfx']]) => ({
    id, kind, endpoint: '/v1/sound-generation', estimate: Math.ceil(seconds * 10),
    body: { text, duration_seconds: seconds, prompt_influence: 0.55, model_id: 'eleven_text_to_sound_v2', ...(kind === 'loop' ? { loop: true } : {}) },
  })),
  ...Object.entries(MUSIC).map(([id, [seconds, prompt]]) => ({
    id, kind: 'music', endpoint: '/v1/music', estimate: Math.ceil(seconds * 12.5),
    body: { prompt, music_length_ms: seconds * 1000, model_id: 'music_v2_5', force_instrumental: true },
  })),
  ...Object.entries(FILM).map(([id, [seconds, prompt]]) => ({
    id, kind: 'film', endpoint: '/v1/music', estimate: Math.ceil(seconds * 12.5),
    body: { prompt, music_length_ms: seconds * 1000, model_id: 'music_v2_5', force_instrumental: true },
  })),
  ...Object.entries(LINES).map(([id, text]) => ({
    id, kind: 'voice', endpoint: `/v1/text-to-speech/${NARRATOR}`, estimate: text.length,
    body: { text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.35, similarity_boost: 0.8, style: 0.45, speed: 0.88 } },
  })),
];

const ff = (...args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);

function finish({ id, kind }) {
  const from = join(RAW_DIR, `${id}.mp3`);
  const to = join(kind === 'film' || kind === 'voice' ? TRAILER : OUT, `${id}.mp3`);
  const level = `loudnorm=I=${LOUDNESS[kind]}:TP=-1.5:LRA=11,aresample=44100`;
  const rate = ['-b:a', kind === 'sfx' || kind === 'hit' ? '96k' : '112k'];
  if (kind !== 'music') {
    const trim = kind !== 'loop' ? 'silenceremove=start_periods=1:start_threshold=-46dB,' : '';
    const boost = BOOST[id] ? `,volume=${BOOST[id]}dB,alimiter=limit=0.8:level=0` : '';
    return ff('-i', from, '-af', `${trim}${level}${boost}`, ...rate, to);
  }
  // The end is folded over the beginning, so the loop has no seam.
  const total = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', from]));
  const body = total - LOOP_FADE;
  return ff('-i', from, '-filter_complex',
    `[0]atrim=0:${LOOP_FADE},asetpts=PTS-STARTPTS,afade=t=in:d=${LOOP_FADE}:curve=qsin[a];` +
    `[0]atrim=${body},asetpts=PTS-STARTPTS,afade=t=out:d=${LOOP_FADE}:curve=qsin[b];` +
    `[a][b]amix=inputs=2:normalize=0[head];[0]atrim=${LOOP_FADE}:${body},asetpts=PTS-STARTPTS[rest];` +
    `[head][rest]concat=n=2:v=0:a=1,${level}`, ...rate, to);
}

for (const dir of [OUT, TRAILER]) mkdirSync(dir, { recursive: true });
const only = process.argv[2]?.split(',');
let failed = 0;
for (const job of jobs.filter((j) => !only || only.includes(j.id))) {
  try {
    const r = await generate({ ...job, query: { output_format: FORMAT } });
    finish(job);
    console.log(r.cached ? 'cache' : 'new', job.id);
  } catch (error) {
    failed++;
    console.log('FAIL', job.id, safeError(error));
  }
}
console.log('credits (estimate):', readLedger().spentCredits);
process.exit(failed ? 1 : 0);
