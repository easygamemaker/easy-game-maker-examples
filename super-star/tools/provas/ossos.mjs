import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { readdirSync } from 'node:fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const f of readdirSync('public/modelos').filter((f) => f.endsWith('.glb'))) { const d = await io.read('public/modelos/' + f); console.log(f, d.getRoot().listSkins()[0].listJoints().map((j) => j.getName()).filter((n) => /houlder|ingers|Hips|Head|Index1|Thumb1/.test(n)).join(' '), d.getRoot().listSkins()[0].listJoints().length); }
