// The movements of the fall: the orange in the wind, the leaf that opens, the glide, the blow, and the zombies shot up to the camera.
import { ends } from './lib/film-words.mjs';

const flying = (from, key, act) => ({ from, key, seconds: 4, height: 560, x: 640, y: 360, loop: true,
  prompt: `The zombie flies up towards the camera after being shot from a cannon and stays in the middle of the picture at the same size: ${act} The hair and the clothes flutter fast in the wind, the open hands grab at the camera, the legs kick behind. He keeps exactly the same view from above. He ends in exactly the same pose as he started, so the clip can loop. ${ends(key)}` });

export const FINAL_CLIPS = {
  'laranja-queda': { from: 'laranja-queda', key: 'magenta', seconds: 4, height: 400, x: 640, y: 360, loop: true,
    prompt: `The orange falls through the air like a skydiver, seen from above, and stays in the middle of the picture at the same size. The wind comes from below: the leaf and the stem flutter very fast, the peel and the cheeks ripple in small waves, the eyes squint and blink once, the ball sways a little from side to side. It has no arms and no legs. It ends in exactly the same pose as it started, so the clip can loop. ${ends('magenta')}` },
  'laranja-batida': { from: 'laranja-queda', key: 'magenta', seconds: 3, height: 360, x: 640, y: 360,
    prompt: `One continuous action. At once something invisible hits the orange hard from below: it squashes flat, the eyes cross, the mouth opens in a shout, a few drops of juice fly off, and it spins around itself fast two times. Then it shakes its head, blinks, finds its balance and gets angry again, back in the same pose as at the start, in the middle of the picture. It has no arms and no legs. ${ends('magenta')}` },
  'laranja-abre': { from: 'laranja-queda', key: 'magenta', seconds: 3, height: 253, x: 671, y: 532, to: { from: 'laranja-folha', height: 600, x: 640, y: 360 },
    prompt: `One continuous action. The falling orange grits its teeth and pulls: in half a second a giant green leaf bursts open above it like a parachute, first a small folded leaf that shoots up on thin green vines, then it fills with air with a snap and becomes a big dome. The jerk pulls the orange, it bounces once under the leaf and settles, smiling with pride. It has no arms and no legs. ${ends('magenta')}` },
  'laranja-folha': { from: 'laranja-folha', key: 'magenta', seconds: 4, height: 600, x: 640, y: 360, loop: true,
    prompt: `The orange glides calmly under the giant leaf and stays in the middle of the picture at the same size: the leaf dome breathes with the air and its border flutters, the vines stay tight, the orange swings gently like a pendulum to the left and to the right, looks down at its target and blinks once. It has no arms and no legs. It ends in exactly the same pose as it started, so the clip can loop. ${ends('magenta')}` },
  'normal-voo': flying('normal-voo-limpo', 'green', 'the head wobbles, the jaw snaps twice, the tongue flaps.'),
  'kid-voo': flying('kid-voo', 'green', 'the big head wobbles, he shouts with joy, popcorn jumps in the box on his head.'),
  'gordo-voo': flying('gordo-voo', 'green', 'the cheeks and the enormous belly ripple in slow waves, the mouth opens and closes.'),
};
