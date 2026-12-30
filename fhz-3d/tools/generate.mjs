// Draws the images of tools/prompts.mjs. Usage: node tools/generate.mjs <name>... [--dry] [--force]
import { join } from 'node:path';
import { IMAGES } from './prompts.mjs';
import { MODEL_EDIT, MODEL_T2I, ROOT, copyTo, runJob, sha256File, uploadReference } from './fal.mjs';

const args = process.argv.slice(2);
const [dryRun, force] = [args.includes('--dry'), args.includes('--force')];
const names = args.filter((a) => !a.startsWith('--'));
const unknown = names.filter((n) => !IMAGES[n]);
if (!names.length || unknown.length) throw new Error(`use: ${Object.keys(IMAGES).join(', ')}`);

const results = await Promise.allSettled(names.map(async (name) => {
  const { prompt, refs = [], aspect = '1:1', size = '2K' } = IMAGES[name];
  const files = refs.map((r) => join(ROOT, 'art-src', r));
  const input = { prompt, aspect_ratio: aspect, resolution: size, num_images: 1, output_format: 'png' };
  const job = await runJob({
    model: files.length ? MODEL_EDIT : MODEL_T2I, label: name, dryRun, force, refHashes: files.map(sha256File),
    input: files.length && !dryRun ? { ...input, image_urls: await Promise.all(files.map(uploadReference)) } : input,
  });
  if (job.files[0]) copyTo(job.files[0], join(ROOT, 'art-src', 'raw', `${name}.png`));
}));
const failed = results.filter((r) => r.status === 'rejected');
for (const f of failed) console.error(f.reason.message);
if (failed.length) process.exitCode = 1;
