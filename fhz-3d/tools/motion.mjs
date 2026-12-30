// Films the movements of tools/clips.mjs with HappyWan. Usage: node tools/motion.mjs <name>... [--dry] [--force]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { CLIPS } from './clips.mjs';
import { MODEL_VIDEO, ROOT, copyTo, runJob, sha256File, uploadReference } from './fal.mjs';
import { KEY_RGB, keyFile } from './lib/key.mjs';

const args = process.argv.slice(2);
const [dryRun, force] = [args.includes('--dry'), args.includes('--force')];
const names = args.filter((a) => !a.startsWith('--'));
const unknown = names.filter((n) => !CLIPS[n]);
if (!names.length || unknown.length) throw new Error(`use: ${Object.keys(CLIPS).join(', ')}`);
const DIR = join(ROOT, 'art-src', 'motion');
mkdirSync(DIR, { recursive: true });

/** The approved drawing alone on the exact key colour, at the place where the movement starts. */
async function firstFrame(name, { from, key, height, x, y, floor, flop = false }) {
  const cut = await keyFile(join(ROOT, 'art-src', 'raw', `${from}.png`), key);
  const image = await sharp(cut.data).flop(flop).resize({ height }).png().toBuffer({ resolveWithObject: true });
  const [r, g, b] = KEY_RGB[key];
  const path = join(DIR, `${name}.png`);
  await sharp({ create: { width: 1280, height: 720, channels: 3, background: { r, g, b } } })
    .composite([{ input: image.data, left: Math.round(x - image.info.width / 2), top: floor ? floor - height : Math.round(y - height / 2) }]).png().toFile(path);
  return path;
}

const results = await Promise.allSettled(names.map(async (name) => {
  const clip = CLIPS[name];
  const first = await firstFrame(`${name}-inicio`, clip);
  const last = clip.to ? await firstFrame(`${name}-fim`, { key: clip.key, ...clip.to }) : null;
  const url = dryRun ? null : await uploadReference(first);
  const job = await runJob({
    model: MODEL_VIDEO, label: `clip-${name}`, dryRun, force, refHashes: [sha256File(first), clip.loop ? 'loop' : 'open', ...(last ? [sha256File(last)] : [])],
    input: { prompt: clip.prompt, resolution: '720p', aspect_ratio: '16:9', duration: clip.seconds, audio: false, ...(url ? { start_image_url: url } : {}), ...(url && clip.loop ? { end_image_url: url } : {}), ...(url && last ? { end_image_url: await uploadReference(last) } : {}) },
  });
  if (job.files[0]) copyTo(job.files[0], join(DIR, `${name}.mp4`));
}));
const failed = results.filter((r) => r.status === 'rejected');
for (const f of failed) console.error(f.reason.message);
if (failed.length) process.exitCode = 1;
