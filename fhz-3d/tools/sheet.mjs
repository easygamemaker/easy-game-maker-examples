// A contact sheet of a clip, to judge the movement frame by frame. Usage: node tools/sheet.mjs <clip> [every] [columns]
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './fal.mjs';

const [name, every = '4', columns = '6'] = process.argv.slice(2);
const DIR = join(ROOT, 'art-src', 'qa');
mkdirSync(DIR, { recursive: true });
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(ROOT, 'art-src', 'motion', `${name}.mp4`), '-vf', `select=not(mod(n\\,${every})),scale=320:-1,tile=${columns}x${process.argv[5] ?? 5}`, '-frames:v', '1', '-fps_mode', 'vfr', join(DIR, `${name}.jpg`)]);
