// Generates the sounds with ElevenLabs and writes trimmed, levelled mp3 files. Usage: node tools/audio.mjs [id,id]
// Needs ELEVENLABS_API_KEY in the environment and ffmpeg. Unchanged jobs come from the cache and cost nothing.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { RAW_DIR, ROOT, generate, readLedger, safeError } from './lib/eleven.mjs';

const OUT = join(ROOT, 'public', 'audio');
const FORMAT = 'mp3_44100_128';
const LOOP_FADE = 2.5;
/** `hit` is for the last blow of a stage, louder than everything else. */
const LOUDNESS = { sfx: -16, hit: -11, loop: -26, music: -20 };

/** id: [seconds, prompt] */
const SFX = {
  slash_1: [0.5, 'Very fast katana swing, thin sharp air whoosh, dry, close, no impact, video game'],
  slash_2: [0.5, 'Fast sword slash through the air, slightly lower whoosh with a steel shimmer, dry, no impact, video game'],
  kill_1: [0.9, 'Katana cutting through a body, sharp steel slice then a wet heavy impact with a deep bass thump, stylised action game'],
  kill_2: [0.9, 'Brutal single sword hit, crisp blade slice, punchy low impact and a short metallic ring, stylised action game'],
  blocked: [0.7, 'Sword striking a thick steel riot shield, heavy metallic clang with a short ring'],
  deflect: [0.8, 'Bullet deflected by a katana, bright sharp metallic ping with a ricochet whine'],
  shot: [0.8, 'Single revolver gunshot in a rainy alley, punchy, short echo'],
  glass: [0.8, 'Hanging lamp bulb shattering, small glass pieces falling, electric fizz'],
  door: [0.6, 'Old wooden door opening quickly with a latch click'],
  kick: [0.8, 'Wooden door kicked open violently, splintering crash'],
  suspicious: [0.5, 'Short low tense string pluck, curious stealth game cue, one note'],
  alert: [0.9, 'Stealth game detection sting, sudden sharp taiko hit with dissonant strings, short'],
  death: [1.2, 'Heavy blow to the body and a deep sub bass drop, muffled, dramatic, short'],
  rewind: [1.2, 'Video cassette tape rewinding very fast, high pitched whirr with static, ending abruptly'],
  pickup: [0.7, 'Paper scroll picked up with a soft magical koto shimmer'],
  throw: [0.5, 'Small throwing dart flicked by hand, thin quick whistle'],
  hook: [0.7, 'Grappling hook rope fired and pulled tight, quick zip and metal clink'],
  jump: [0.5, 'Light cloth swoosh of a ninja jumping, very soft'],
  land: [0.5, 'Soft landing of light feet on wet roof tiles, short'],
  step_1: [0.5, 'Single light footstep on wet concrete, soft shoe, short'],
  step_2: [0.5, 'Single quick footstep on wet roof tile, soft, short'],
  roll: [0.6, 'Quick body roll on the ground, cloth and gravel, short'],
  swing: [0.5, 'Heavy wooden baton swing, thick air whoosh'],
  bomb: [0.8, 'Small firecracker popping three times quickly'],
  hide: [0.5, 'Cloth rustle, slipping behind wooden crates'],
  switch: [0.6, 'Heavy electric lever switch clunk and power humming down'],
  focus: [1.0, 'Time slowing down, deep reversed whoosh into a low hum, cinematic'],
  win: [1.5, 'Single deep temple bell with a soft shakuhachi breath, calm victory'],
  stick: [0.5, 'Throwing knife thunks into a wooden board, loud close sharp impact, short'],
  ui_move: [0.5, 'Tiny soft wooden tick, menu cursor move, dry, very short'],
  ui_ok: [0.6, 'Short blade unsheathing click with a soft low taiko tap, menu confirm'],
  vanish: [0.9, 'Ninja smoke bomb disappearing, soft muffled burst and a fast airy whoosh, short'],
  draw: [0.6, 'Long katana drawn very fast from its scabbard, sharp menacing steel ring'],
  wound: [1.2, 'Heavy decisive katana hit, steel slice, deep taiko boom and a long low resonance, cinematic boss hit'],
  finale_blow: [3, 'Cinematic final sword blow that ends a duel: instant razor sharp katana slice, colossal taiko drum and sub bass impact at the same moment, then sudden near silence with a long dark ringing steel resonance, starts immediately with no build up', 'hit'],
  finale_back: [1.6, 'Single huge deep cinematic drum hit with a sub bass drop and a low air whoosh, time returning to normal speed, starts immediately, no melody', 'hit'],
  finale_fall: [0.9, 'Heavy body falling on hard ground, one deep dull thud with cloth and a little dust, close, starts immediately'],
  summit: [14, 'Strong night wind on top of a skyscraper, flapping cloth banner, distant thunder far away, no rain, no voices, no music, seamless', 'loop'],
  rain: [14, 'Steady heavy night rain on metal roofs, distant city, no thunder, seamless ambience', 'loop'],
  market: [14, 'Empty night street market ambience, soft drizzle on canvas awnings, wooden signs creaking, a distant pot bubbling, no voices, no music, seamless', 'loop'],
  subway: [14, 'Empty underground metro station at night, low ventilation hum, distant train rumble in a tunnel, slow water drips with echo, no voices, no music, seamless', 'loop'],
  tower: [14, 'High office tower at night, low air conditioning hum, muffled rain and wind against big windows, faint electronic buzz, no voices, no music, seamless', 'loop'],
};
const MUSIC = {
  music_stealth: [60, 'Instrumental, dark minimal stealth theme at 84 bpm in D minor: deep sub bass pulse, sparse muted koto plucks, low taiko hits, breathy shakuhachi phrases, rain soaked night city mood, tense and quiet, no vocals, steady level with no intro and no ending'],
  music_title: [48, 'Instrumental, cinematic title theme at 72 bpm in D minor for a ninja game: lonely shakuhachi melody over deep sub bass and slow koto, distant taiko, dark synth pads, rain soaked neon night, melancholic and determined, no vocals, steady level'],
  music_market: [60, 'Instrumental, sneaky stealth theme at 92 bpm in A minor for a closed night market: plucked shamisen riff with lots of space, wooden percussion and small drums, upright sub bass, breathy bamboo flute answers, playful but tense, no vocals, steady level with no intro and no ending'],
  music_market_alarm: [48, 'Instrumental, fast action theme at 160 bpm in A minor, aggressive shamisen riff over distorted bass and big taiko drums with electronic breakbeat, urgent chase, no vocals, steady level with no intro and no ending'],
  music_subway: [60, 'Instrumental, cold underground stealth theme at 80 bpm in C minor: slow pulsing analog bass, metallic echoing percussion like distant rails, thin glassy synth pad, sparse koto harmonics, claustrophobic and quiet, no vocals, steady level with no intro and no ending'],
  music_subway_alarm: [48, 'Instrumental, driving industrial electro action theme at 150 bpm in C minor, hammering metallic drums, gritty bass sequence, short koto stabs, relentless train-like rhythm, no vocals, steady level with no intro and no ending'],
  music_tower: [60, 'Instrumental, high-tech infiltration theme at 88 bpm in E minor: precise muted synth arpeggio, deep clean sub bass, ticking percussion, distant shakuhachi, elegant cold tension, no vocals, steady level with no intro and no ending'],
  music_tower_alarm: [48, 'Instrumental, final assault synthwave theme at 172 bpm in E minor, soaring lead synth, aggressive arpeggio bass, hard drums with taiko rolls, heroic and desperate, no vocals, steady level with no intro and no ending'],
  music_boss: [60, 'Instrumental, solemn stalking theme at 76 bpm in D minor on top of a tower before a final duel: very low taiko heartbeat, lonely shakuhachi, bowed low strings, long silences, wind, quiet and full of dread, no vocals, steady level with no intro and no ending'],
  music_boss_alarm: [60, 'Instrumental, epic final duel theme at 156 bpm in D minor: thundering taiko ensemble, furious shamisen riff, distorted synth bass, dramatic strings, relentless sword fight between master and pupil, no vocals, steady level with no intro and no ending'],
  music_ending: [60, 'Instrumental, warm ending theme at 70 bpm in F major with a touch of melancholy: gentle koto melody, shakuhachi, soft strings and light bells, sunrise after the rain, peace and hope, no vocals, steady level'],
  music_alarm: [48, 'Instrumental, fast retro synthwave action theme at 168 bpm in D minor, driving distorted bass arpeggio, punchy drums with taiko accents, koto riff, urgent sword fight energy, no vocals, steady level with no intro and no ending'],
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
];

const ff = (...args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args]);

function finish({ id, kind }) {
  const from = join(RAW_DIR, `${id}.mp3`);
  const to = join(OUT, `${id}.mp3`);
  const level = `loudnorm=I=${LOUDNESS[kind]}:TP=-1.5:LRA=11,aresample=44100`;
  const rate = ['-b:a', kind === 'sfx' || kind === 'hit' ? '96k' : '112k'];
  if (kind !== 'music') {
    const trim = kind !== 'loop' ? 'silenceremove=start_periods=1:start_threshold=-46dB,' : '';
    return ff('-i', from, '-af', `${trim}${level}`, ...rate, to);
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

mkdirSync(OUT, { recursive: true });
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
