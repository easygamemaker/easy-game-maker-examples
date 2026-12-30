// The last stage: the ground seen from above, who falls and who is shot up, and the first frames of the films before and after it.
import { FILM, LOOK, onKey } from './lib/look.mjs';

const TOP = 'Strict top view, the camera looks exactly straight down like a satellite photo, no horizon, no perspective, no sky, no clouds. Even soft daylight with short shadows to the lower right. The picture is square and the clearing is exactly in the centre. No text, no letters, no border.';
const NO_LIMBS = 'The fruits have NO arms and NO legs: they are only fruits with a face and they float or bounce.';
const TEAM = 'the furious orange, the triangular watermelon slice, the red apple and the pineapple of the picture of the team';
const DOCTOR = 'the scientist woman of the first picture (dark skin, curly dark hair in a bun, round glasses, white lab coat)';
const shot = (refs, prompt) => ({ refs: refs.map((r) => `raw/${r}.png`), aspect: '16:9', size: '2K', prompt: `${prompt} ${FILM} ${LOOK}` });
const strip = (place, what) => ({
  refs: [`raw/lugar-${place}.png`], aspect: '21:9', size: '2K',
  prompt: `Keep only the front strip of this picture: the horizontal band of ground and the cut of dark earth with round stones under it, from edge to edge, same style, same light, same colours. The band fills the lower 45 percent of the picture: ${what} seen strictly from the side whose top line is flat and at one constant height, then the earth. Everything above the band is one perfectly flat pure magenta colour (#FF00FF). No houses, no plants higher than the band, no bridge, no lamps, no characters, no text. Nothing big touches the left and right sides. ${LOOK}`,
});
const falling = (from, who) => ({
  refs: [`raw/${from}.png`], key: from === 'fortao-lado' ? 'blue' : 'green', aspect: '1:1',
  prompt: `The zombie of the picture, exactly the same character (${who}), has been shot out of a cannon and flies straight UP into the camera, which looks down at him from above: strong foreshortening, the huge head and both open hands reach for the camera, the body and the feet get small and far away behind the head, in the centre of the picture. The whole body is one connected piece: neck, chest, both legs and both feet. Hungry funny face with the mouth wide open, looking into the lens. Hair and clothes pressed back by the wind. No blood. Whole character inside the picture with a wide margin. No glow and no halo around him. Only one character. ${onKey(from === 'fortao-lado' ? 'blue' : 'green')} ${LOOK}`,
});

export const FINAL = {
  'solo-favela': strip('favela', 'a band of packed ochre dirt and worn concrete with small cracks and a few pebbles'),
  'solo-saofrancisco': strip('saofrancisco', 'a band of cracked grey asphalt of the bridge with a thin red steel edge and a few small stones'),
  'queda-longe': {
    aspect: '1:1', size: '4K',
    prompt: `An endless wild rainforest seen from an aeroplane at a great height: thousands of tiny tree crowns in many greens, a wide brown river that makes slow curves across the picture, a few lighter clearings and thin mist. In the exact centre, small, about one eighth of the width of the picture, a round clearing with a secret factory: grey roofs, two rows of round silver tanks that glow toxic green, one road ring, and in the very middle one round concrete platform with a big red button. ${TOP} ${LOOK}`,
  },
  'queda-fora': {
    refs: ['raw/queda-longe.png'], aspect: '1:1', size: '4K',
    prompt: `The place of the picture photographed from four times higher. The round factory clearing is now a very small disc in the exact centre, only 7 percent of the width of the picture. All the rest is one endless rainforest whose trees all have the same tiny size, like fine green moss, with soft changes of green, light mist, one thin brown river that winds through the whole picture and passes near the factory, two thinner side streams, and a few small pale clearings. The size of the trees is the same everywhere. ${TOP} ${LOOK}`,
  },
  'queda-meio': {
    refs: ['refs/queda-meio.png'], aspect: '1:1', size: '4K',
    prompt: `Restore this blurred enlarged photo into a perfectly sharp one. Change nothing: the same single round factory with the same few big buildings, the same two double rows of tanks and the same round platform with one red button, the same trees, paths, clearings and river, each at exactly the same position, size and colour. Only add fine detail: leaves on the tree crowns, seams on the metal roofs, shine on the tanks. Do not add buildings. ${TOP}`,
  },
  'queda-perto': {
    refs: ['refs/queda-perto.png', 'raw/queda-perto-1.png'], aspect: '1:1', size: '2K',
    prompt: `Draw the first picture again in sharp detail as if the camera were much closer: exactly the same layout, every building, tank, road and the round platform with the button at exactly the same position, angle and size as in the first picture. The look, the concrete, the moss, the glossy red button inside the yellow and black safety ring and the small groups of zombies who look up and raise their arms are like in the second picture. ${TOP} ${LOOK}`,
  },
  'normal-voo-limpo': {
    refs: ['refs/normal-voo-busto.png'], key: 'green', aspect: '1:1',
    prompt: `Complete this picture. The zombie is seen from above by a camera he flies up to; his body is cut under the grey shirt. Keep the head, the arms, the hands and the shirt exactly as they are and add only what is missing under the shirt: two short thin legs in torn blue jeans, strongly foreshortened, that hang straight down and away from the camera, close together, ending in two small black and white sneakers. Exactly two legs. No glow, no shadow. ${onKey('green')} ${LOOK}`,
  },
  'laranja-queda': {
    refs: ['raw/laranja-parada.png'], key: 'magenta', aspect: '1:1',
    prompt: `The orange of the picture, exactly the same character without arms and legs, in free fall like a skydiver, seen from above by a camera that falls over it: we look down on the top of the orange with the short stem and the glossy leaf standing up in the wind towards the camera, and in the lower half of the ball we still see its face looking up at the camera, brave, eyes wide open, eyebrows down, cheeks rippling in the wind. Round, centred, whole fruit inside with a wide margin. ${onKey('magenta')} ${LOOK}`,
  },
  'laranja-folha': {
    refs: ['raw/laranja-parada.png'], key: 'magenta', aspect: '1:1',
    prompt: `The orange of the picture, exactly the same character without arms and legs, glides hanging under a parachute made of one single giant glossy green orange tree leaf, curved like a dome with clear veins, tied with four thin green vines to its stem. The camera is above and behind the front: the leaf dome is big in the upper two thirds, the orange hangs under it in the lower third and looks down with a proud smile. Centred, everything inside with a wide margin. ${onKey('magenta')} ${LOOK}`,
  },
  'normal-voo': falling('normal-lado', 'spiky dark blue hair, light grey torn t-shirt, blue jeans, yellow green skin'),
  'kid-voo': falling('kid-lado', 'blond boy with a striped popcorn box on the head, purple t-shirt, grey skin'),
  'gordo-voo': falling('gordo-lado', 'huge fat man, lilac skin, black vest, black ponytail'),
  'c-encontro': shot(['t-fabrica', 'capa-inicio', 'lugar-saofrancisco'], `Inside a small hidden laboratory in an old cable car garage, a big window shows the broken red bridge of the third picture in pink fog. On the left ${DOCTOR}, tired but hopeful, opens a metal case where one small glass bottle shines with pure golden light. On the right, on the table in front of her, ${TEAM} (second picture) look at the bottle with big surprised eyes, their faces lit in gold. ${NO_LIMBS}`),
  'c-mapa': shot(['t-fabrica', 'capa-inicio'], `Close shot around a table in a dark laboratory: a glowing 3D hologram of a forest with a factory in the middle and one big red button that blinks on a round platform. Behind the hologram ${DOCTOR} points at the red button with one finger, very serious. In front, seen from behind and from the side, the orange and the pineapple of the second picture lean towards the light. ${NO_LIMBS}`),
  'c-aviao': shot(['capa-inicio', 'lugar-saofrancisco'], `A chubby old red propeller cargo plane takes off at sunrise over the broken red bridge of the second picture, through pink fog. In the cockpit windows and at the open side door we see ${TEAM} (first picture), with small aviator goggles on the forehead, determined. Heroic low angle. ${NO_LIMBS}`),
  'c-avista': shot(['laranja-parada', 'capa-inicio'], `At the open side door of an old cargo plane high in the sky, seen from inside: the orange of the first picture, exactly the same character without arms and legs, stands at the edge with its leaf blown by the wind and looks down. Far below, an endless rainforest with one round clearing and a factory that glows green, and in its middle one tiny red blinking light. Behind it inside the plane the watermelon slice and the apple of the second picture look worried. ${NO_LIMBS}`),
  'c-canhao': shot(['fortao-lado', 'normal-lado', 'gordo-lado', 'kid-lado'], 'The yard of a secret factory in the middle of the rainforest at dusk, big round tanks that glow toxic green. Thousands of zombies fill the ground to the horizon and look up. In front, on a crate, the zombie leader: the huge red muscular zombie of the first picture, exactly the same character, now with a torn general coat on the shoulders, roars and points at the sky. Beside him a gigantic rusty circus cannon aims up, and the zombie of the second picture sits in its mouth with a helmet made of a cooking pot, confused. The other zombies of the third and fourth pictures wait in line. Funny and epic. No blood.'),
  'c-salto': shot(['laranja-parada'], 'Seen from under the plane, looking up: the orange of the picture, exactly the same character without arms and legs, has just jumped from the open door of an old red cargo plane and falls towards the camera with a battle face, the leaf straight up in the wind, sun rays and small clouds behind. Heroic, wide angle.'),
  'f-botao': shot(['laranja-parada', 'normal-lado', 'fortao-lado'], 'The orange of the first picture, exactly the same character without arms and legs, lands with all its weight on a big round red button on a concrete platform in the yard of a factory: the button goes down, a ring of golden light bursts from under it, dust flies. Around the platform the zombies of the second and third pictures are thrown a step back, with open mouths, lit in gold. No blood, no text.'),
  'f-onda': shot(['normal-lado', 'gordo-lado', 'mulher-lado', 'kid-lado', 'rapaz'], 'A wave of warm golden light and sparkling drops passes through a big crowd of zombies in the yard of a factory in a rainforest, from left to right. On the right, still zombies: the characters of the second and fourth pictures, scared of the light. In the middle the zombie of the first picture looks at his own hands while the green leaves his skin. On the left, already healthy: the young man of the fifth picture, crying with joy.'),
  'f-cidade': shot(['t-avo', 'moca', 'lugar-rio'], 'Rio de Janeiro at a glorious golden sunrise, the white statue with open arms on the mountain of the third picture, clean and bright, flowers and green trees growing in the streets. In front people hug and laugh: the grandmother and the boy of the first picture and the young woman of the second picture (orange blouse). Golden drops fall like soft rain.'),
  'f-festa': shot(['capa-inicio', 't-fabrica', 't-festa', 'rapaz'], `The big final party in a sunny square: a happy crowd like in the third picture cheers around a small stage. On the stage, in the middle, the orange, the watermelon slice, the red apple and the pineapple of the first picture, now laughing with joy, wear big golden medals. Beside them the scientist woman of the second picture (dark skin, curly dark hair in a bun, round glasses, white lab coat) claps and the young man of the fourth picture jumps. Confetti, petals, blue sky. ${NO_LIMBS}`),
  'f-festa-time': {
    refs: ['raw/f-festa-abacaxi.png', 'raw/f-festa.png'], aspect: '16:9', size: '2K',
    prompt: 'The first picture, same framing, same light, same characters. Only one change: add the laughing orange with the golden medal of the second picture. It bounces in the air in front of the stage, in the middle, a little bigger than the other fruits, as the hero of the party. The pineapple, the watermelon slice and the apple stay on the stage. The orange has no arms and no legs. Everything else stays exactly the same.',
  },
  nuvem: {
    aspect: '1:1',
    prompt: 'One single fluffy white cumulus cloud seen from straight above, soft round billows with gentle light grey shading, very soft wispy borders that fade away, in the centre with a wide margin on every side. The whole background is pure flat black (#000000). Only white and grey, no blue, no text. High budget 3D animated film look.',
  },
  'fim-queda': {
    refs: ['raw/c-canhao.png', 'raw/laranja-parada.png'], aspect: '16:9', size: '2K',
    prompt: `The defeat picture of the last stage, funny and not scary. The yard of the factory in the rainforest of the first picture at dusk. In the lower half the red zombie leader and two goofy zombies dance and celebrate around the big red button on its round platform, which nobody pressed. In the lower left corner the orange of the second picture, exactly the same character without arms and legs, is stuck upside down in a bush with a crooked giant leaf over it, dizzy and annoyed, already planning its revenge. The upper third is calm dark sky with green glow, free for a title. No blood. ${FILM} ${LOOK}`,
  },
  'fim-queda-limpo': {
    refs: ['raw/fim-queda.png', 'raw/laranja-parada.png'], aspect: '16:9', size: '2K',
    prompt: 'The first picture, same framing, same light, same characters. Only one change: the orange in the bush becomes exactly the orange of the second picture: a round fruit with only a face, NO arms, NO hands, NO moustache, thick black eyebrows over dizzy spiral eyes, a small annoyed mouth, upside up, half sunk in the bush under the same crooked leaf. Where the arms were there are only leaves of the bush.',
  },
  'loja-capa': {
    refs: ['raw/capa-inicio.png', 'raw/logo.png'], aspect: '4:3', size: '2K',
    prompt: `Poster of the game in 4:3, made from the first picture: the same angry fruits (orange, pineapple, watermelon slice and apple, only faces, without arms and legs) bursting forward on the left and in the centre, the same goofy zombies coming from the lower right, the same golden sky with green rays and the famous places in ruins behind. In the upper half, large and complete, the title logo of the second picture with exactly the same letters: "FRUITS", "HATE!", "ZOMBIES". Nothing important touches a border. No other text, no button. No blood. ${LOOK}`,
  },
};
