// Films characters moving on the spot, to cut real walk cycles from. Usage: node tools/motion.mjs [--dry] <guards|sprint|sneak...>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { copyTo, MODEL_VIDEO, ROOT, runJob, sha256File, uploadReference } from './fal.mjs';
import { cutPieces } from './lib/pieces.mjs';

const STYLE = 'Hand drawn 2D cel animation with clean ink outlines and flat colours, exactly the drawing style of the first frame. Locked camera, orthographic side view, no zoom, no cuts. Pure flat white background the whole time, no floor, no shadow, no dust, no text.';
const LOOP = 'moves IN PLACE as on an invisible treadmill: the body stays at the same spot of the frame and never turns. Smooth, even, perfectly repeating cycle, left and right legs clearly alternating, feet passing each other, heel to toe contact, small natural rise and fall of the hips, arms and shoulders in opposition to the legs.';
/** sheet and piece of every character in a clip, in order from left to right, with its height in the 720 px frame. */
const CLIPS = {
  guards: {
    cast: [['lookout-walk', 0, 400], ['brute-walk', 0, 430], ['shooter-walk', 0, 400], ['shield-walk', 0, 410]],
    prompt: `Four separate men in a row, all facing right, keep far apart and never touch. Each one ${LOOP} All four walk at a calm patrol pace, about one full stride (two steps) per second. The old man in the yellow raincoat holds his lantern forward at a constant height; the bald brute swings heavy arms; the man in the purple jacket keeps his revolver low; the riot guard keeps his shield upright in front. ${STYLE}`,
  },
  sprint: {
    cast: [['akemi-dash', 0, 400]],
    prompt: `A ninja woman sprinting very fast and low to the right. She ${LOOP} Torso stays leaning far forward, both arms stay trailing back behind her, long powerful strides with a short moment when both feet are in the air, about two full strides per second. The red scarf waves behind her. ${STYLE}`,
  },
  sneak: {
    cast: [['akemi-creep', 0, 400]],
    prompt: `A ninja woman sneaking to the right with deeply bent knees and a low crouched back, one hand forward and one hand near the sword. She ${LOOP} Slow silent careful steps on the balls of the feet, each foot lifted and placed softly far in front of the other, about one full stride (two steps) per second. The red scarf hangs and sways softly. ${STYLE}`,
  },
};

const MASTER = 'The same old master with grey hair in a tail, short beard, long black coat with crimson lining over a grey suit, and a long katana.';
const FIXED = 'He faces RIGHT the whole time and his feet never leave this part of the floor. Keep his face, clothes and proportions identical in every frame.';
/** The clips of the master go from one drawing to another. `STAND` is how tall he is standing, in the 720 px frame. */
const STAND = 400;
const FIGHT = 'boss-fight';
const ARTS = 'boss-arts';
Object.assign(CLIPS, {
  'boss-walk': { from: ['boss-walk', 0], prompt: `${MASTER} He ${LOOP} He walks slowly and proudly, straight back, one hand resting on the handle of the sheathed sword, coat swaying behind him, about one full stride (two steps) per second. ${STYLE}` },
  'boss-iai': { from: [FIGHT, 1], to: [FIGHT, 3], prompt: `${MASTER} ${FIXED} He holds the coiled sword-drawing stance for half a second, then explodes into ONE extremely fast horizontal cut: the katana flies out of the scabbard and the body lunges low with the arm and the long blade fully extended to the right. He holds the full extension a moment, coat snapping forward, then sinks slowly onto one knee with the blade low, breathing hard. No slash arc, no light trail. ${STYLE}` },
  'boss-throw': { from: [ARTS, 0], to: [ARTS, 2], prompt: `${MASTER} ${FIXED} From the guard he lowers the sword, pulls one arm far back over the shoulder with three small throwing blades between the fingers, holds it for a moment, and whips the arm forward in one very fast throw, body following, coat swinging. He ends with the empty hand stretched forward. The thrown blades vanish at once and are not drawn in flight. ${STYLE}` },
  'boss-vanish': { from: [ARTS, 0], to: [ARTS, 5], prompt: `${MASTER} ${FIXED} He lowers the sword into the scabbard in one quick movement, crouches a little and brings one hand up in front of his face making a sign with two fingers, while his long coat swirls and wraps around him. No smoke, no light. ${STYLE}` },
  'boss-fall': { from: [ARTS, 3], to: [ARTS, 7], prompt: `${MASTER} ${FIXED} He is struck by an invisible blow: his body jolts backwards, head thrown back, he staggers one step, his knees give way, he sinks heavily, drives the katana into the floor to hold himself up and ends on his knees with his head down, completely defeated. No blood. ${STYLE}` },
});

/** The last blow of a stage, in slow motion: how each one goes on after the contact. `share` keeps both drawings at one scale. */
const SLOW = 'Extreme slow motion, one single continuous movement without pauses, every frame different from the one before.';
Object.assign(CLIPS, {
  'lookout-fall': { cast: [['lookout-fight', 4, 330]], end: [['lookout-fight', 6, null, 'flop']], prompt: `The same old man in a yellow raincoat and cap, struck in the chest by an invisible blow. ${SLOW} His feet leave the ground, his body arches backwards, arms and coat trailing, he floats backwards until he is lying in the air, then drops on an invisible floor with his small lantern beside him and his arms settle. He stays in this part of the frame. No blood, no weapon. ${STYLE}` },
  'brute-fall': { cast: [['brute-fight', 5, 340]], end: [['brute-fight', 8, null, 'flop']], prompt: `The same huge bald brute, struck in the chest by an invisible blow. ${SLOW} His heavy body is lifted off the ground, arches backwards with arms trailing, floats until he is lying in the air, then drops heavily on his back on an invisible floor and his arms settle. He stays in this part of the frame. No blood. ${STYLE}` },
  'shooter-fall': { cast: [['shooter-fight', 4, 330]], end: [['shooter-fight', 7, null, 'flop']], prompt: `The same man in a purple jacket, struck in the chest by an invisible blow. ${SLOW} His feet leave the ground, his body arches backwards, arms and jacket trailing, he floats backwards until he is lying in the air, then drops on an invisible floor and his arms settle. He stays in this part of the frame. No blood. ${STYLE}` },
  'shield-fall': { cast: [['shield-fight', 4, 330]], end: [['shield-fight', 8, null, 'flop']], prompt: `The same riot guard with helmet and armour, struck in the chest by an invisible blow. ${SLOW} His feet leave the ground, his body arches backwards, arms trailing, he floats backwards until he is lying in the air, then drops on an invisible floor and his arms settle. He stays in this part of the frame. No blood. ${STYLE}` },
  'akemi-finish': { cast: [['akemi-cut', 2, 260]], end: [['akemi-cut', 6]], prompt: `The same ninja woman at the end of a sword thrust to the right, long red scarf. ${SLOW} Her feet stay on the same spot. The blade follows through, she lowers her body, turns the wrist and brings the sword down and back while she sinks softly on one knee, head low. The two ends of the red scarf wave in long, slow curves the whole time. She never turns around. No slash arc, no light trail, no blood. ${STYLE}` },
});
const IN_AIR = 'She floats at the same height of the frame the whole time, as if the camera fell with her.';
Object.assign(CLIPS, {
  'akemi-rise': { cast: [['akemi-cut', 4, 330]], end: [['akemi-cut', 6]], prompt: `The same ninja woman in the air at the top of a rising sword cut, long red scarf. ${SLOW} ${IN_AIR} The blade finishes its arc over her head, then she brings the sword down in front of her while she tucks her legs and lands softly on one knee, head low. The two ends of the red scarf wave in long, slow curves. She never turns around. No slash arc, no light trail, no blood. ${STYLE}` },
  'akemi-dive': { cast: [['akemi-cut', 5, 300]], end: [['akemi-cut', 6]], prompt: `The same ninja woman falling with her sword cutting downwards, long red scarf. ${SLOW} ${IN_AIR} The blade follows through downwards, her legs come under her body and she lands softly on one knee with the sword low in front, head low. The two ends of the red scarf wave in long, slow curves above her. She never turns around. No slash arc, no light trail, no blood. ${STYLE}` },
});

const args = process.argv.slice(2);
const dryRun = args.includes('--dry');
const names = args.filter((a) => !a.startsWith('--'));
const DIR = join(ROOT, 'art-src', 'motion');
mkdirSync(DIR, { recursive: true });

const SHEET_OF_MASTER = { grid: [4, 2] };
/** One drawing of the master alone on white, always at the same scale and with his feet on the same line. */
async function pose(name, [sheet, index], which) {
  const file = (s) => join(ROOT, 'art-src', 'raw', `${s}.png`);
  const [pieces, standing] = await Promise.all([cutPieces(file(sheet), SHEET_OF_MASTER), cutPieces(file(sheet === FIGHT ? FIGHT : ARTS), SHEET_OF_MASTER)]);
  const tall = standing[sheet === FIGHT ? 0 : 3].h;
  const height = Math.round((pieces[index].h * STAND) / tall);
  const image = await sharp(pieces[index].image).resize({ height }).png().toBuffer({ resolveWithObject: true });
  const path = join(DIR, `${name}-${which}.png`);
  writeFileSync(path, await sharp({ create: { width: 1280, height: 720, channels: 3, background: '#ffffff' } })
    .composite([{ input: image.data, left: Math.round(600 - image.info.width / 2), top: 600 - height }]).png().toBuffer());
  return path;
}

async function firstFrame(name) {
  const { cast, from } = CLIPS[name];
  if (from) return pose(name, from, 'first');
  return still(name, cast, 'first');
}

/** The sheet of the riot guard paints a grey shadow on the floor, which would become part of the silhouette. */
async function withoutFloor({ image }) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = Math.floor(info.height * 0.7) * info.width * 4; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (Math.max(r, g, b) - Math.min(r, g, b) < 16 && Math.min(r, g, b) > 88) data[i + 3] = 0;
  }
  return sharp(data, { raw: info }).trim({ background: '#00000000', threshold: 40 }).png().toBuffer();
}

/** `end` drawings take the scale of the first one, so nobody grows along the clip. */
async function still(name, cast, which) {
  const layers = await Promise.all(cast.map(async ([sheet, index, height, flop], i) => {
    const pieces = await cutPieces(join(ROOT, 'art-src', 'raw', `${sheet}.png`));
    const start = CLIPS[name].cast[i];
    const tall = height ?? Math.round((pieces[index].h * start[2]) / pieces[start[1]].h);
    const image = await sharp(sheet === 'shield-fight' ? await withoutFloor(pieces[index]) : pieces[index].image).flop(flop === 'flop').resize({ height: tall }).png().toBuffer({ resolveWithObject: true });
    const middle = ((i + 0.5) * 1280) / cast.length;
    return { input: image.data, left: Math.round(middle - image.info.width / 2), top: 600 - tall };
  }));
  const path = join(DIR, `${name}-${which}.png`);
  writeFileSync(path, await sharp({ create: { width: 1280, height: 720, channels: 3, background: '#ffffff' } }).composite(layers).png().toBuffer());
  return path;
}

await Promise.all(names.map(async (name) => {
  const clip = CLIPS[name];
  if (!clip) throw new Error(`unknown clip ${name}`);
  const first = await firstFrame(name);
  const last = clip.to ? await pose(name, clip.to, 'last') : clip.end ? await still(name, clip.end, 'last') : null;
  if (dryRun) console.log(first, last ?? '');
  const job = await runJob({
    model: MODEL_VIDEO, label: `motion-${name}`, dryRun, refHashes: [first, ...(last ? [last] : [])].map(sha256File),
    input: { prompt: clip.prompt, resolution: '720p', duration: '4', generate_audio: false, bitrate_mode: 'high', ...(dryRun ? {} : { image_url: await uploadReference(first), ...(last ? { end_image_url: await uploadReference(last) } : {}) }) },
  });
  if (job.files[0]) copyTo(job.files[0], join(DIR, `${name}.mp4`));
}));
