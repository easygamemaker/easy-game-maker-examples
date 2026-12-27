// Usage: node tools/generate.mjs [--dry] <job...>   Generates images of tools/prompts.mjs into art-src/raw.
import { join } from 'node:path';
import { copyTo, MODEL_EDIT, MODEL_T2I, ROOT, runJob, sha256File, uploadReference } from './fal.mjs';
import { JOBS } from './prompts.mjs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry');
const names = args.filter((a) => !a.startsWith('--'));
for (const name of names) if (!JOBS[name]) throw new Error(`unknown job ${name}`);

await Promise.all(names.map(async (name) => {
  const { refs = [], ...input } = JOBS[name];
  const paths = refs.map((r) => join(ROOT, 'art-src', 'raw', `${r}.png`));
  const urls = dryRun ? [] : await Promise.all(paths.map(uploadReference));
  const job = await runJob({
    model: refs.length ? MODEL_EDIT : MODEL_T2I,
    label: name,
    dryRun,
    refHashes: paths.map(sha256File),
    input: { ...input, num_images: 1, output_format: 'png', ...(urls.length ? { image_urls: urls } : {}) },
  });
  if (job.files[0]) copyTo(job.files[0], join(ROOT, 'art-src', 'raw', `${name}.png`));
}));
