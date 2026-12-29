// O que pedir ao fal.ai. A ordem das frases segue a técnica: o que é, que tamanho real tem,
// como se gastou, luz plana, sem texto. É isso que torna a imagem utilizável como textura.
const PLANA =
  'Perfectly flat even overcast light, no cast shadows, no glare, no gradient, no vignette, no perspective, no text, no logos, no graffiti. All four edges repeat perfectly, uniform density, razor sharp from edge to edge, photorealistic, square.';
const TEXTURA = 'Seamless tileable texture, straight-on photograph of';

export const texturas = {
  tijolo: `${TEXTURA} an unplastered wall of hollow orange-red clay blocks, the kind used in self-built houses in Brazil, real scale 2.4 by 2.4 metres. Horizontal blocks about 29 by 19 centimetres with fine horizontal grooves, thick uneven grey cement mortar squeezed out of the joints, chipped corners, a few broken blocks showing the hollow cells, dark damp stains, cement splashes and city soot. ${PLANA}`,
  reboco: `${TEXTURA} an old rendered house wall in a humid tropical city, real scale 2.4 by 2.4 metres. Faded pale blue-green lime paint, chalky and uneven, flaking in sharp-edged chips down to an older ochre coat and grey cement render, hairline cracks, dark rain streaks, spots of black mould, scuffed patches. ${PLANA}`,
  concreto: `${TEXTURA} rough cast concrete of a hand-made slab and pillar, real scale 2.4 by 2.4 metres. Marks of wooden boards, small air holes, exposed gravel where the skin chipped off, brown rust stains, dark water stains, soot. Neutral mid grey. ${PLANA}`,
  chao: `Seamless tileable texture, straight top-down photograph of the worn cement floor of a narrow alley, real scale 2.4 by 2.4 metres. Patched grey cement with trowel marks, cracks, embedded gravel, dark damp areas, fine sand and dirt in the hollows, a few tiny dry leaves and specks of grit. No drains, no footprints, no large objects. ${PLANA}`,
  telha: `${TEXTURA} old corrugated galvanised steel sheet, real scale 2.4 by 2.4 metres. Regular vertical corrugations about 7 centimetres apart, dull zinc grey, large areas of orange-brown rust spreading from the edges, white oxide bloom, scratches and dirt. ${PLANA}`,
  porta: `${TEXTURA} an old painted steel door plate, real scale 1.2 by 1.2 metres. Dark green enamel paint, sun-bleached, scratched, chipped in crisp irregular flakes down to dark primer, orange-brown rust and a little bright bare steel, small dents, greasy marks where hands push. ${PLANA}`,
};

const FUNDO = 'Isolated on a plain light grey background, soft even studio light, no cast shadow on the background, whole subject inside the frame with margin, sharp everywhere, photorealistic product photograph. No text, no logos, no badges, no emblems, no flags.';
export const conceitos = {
  fuzil: {
    proporcao: '3:2',
    texto: `A compact modern bullpup-inspired assault rifle of an original fictional design held by two gloved hands, seen exactly from the left side, rifle perfectly horizontal pointing left. Matte black and dark graphite polymer and steel worn to bare metal on the edges, long slotted top rail, small red dot sight with real glass near the rear of the rail, straight ribbed magazine, chunky muzzle brake, short flat stock at the far right with nothing in front of it. Left hand grips the handguard from below, right hand on the pistol grip, both in worn black tactical gloves. Only the hands and short stubs of forearm are present: each forearm in black ripstop sleeve points down and slightly back and is cut off cleanly 15 centimetres after the wrist, well below the rifle. No elbows, no upper arms, no body. ${FUNDO}`,
  },
  inimigo: {
    proporcao: '3:4',
    texto: `Full body game character reference of an adult fictional armed criminal, front view, standing straight in a clear A-pose with arms held about 40 degrees away from the body, legs slightly apart, open empty hands, looking at the camera. Face fully covered by a dark grey balaclava, faded olive football-style plain t-shirt under a worn brown tactical chest rig with magazine pouches, dark cargo shorts, bare calves, dusty sneakers. Athletic adult build, realistic proportions. ${FUNDO}`,
  },
  alemao: {
    proporcao: '3:4',
    texto: `Full body game character reference of an adult fictional crime boss, a huge heavy-set powerful man about 45 years old, invented face that resembles no real person, front view, standing straight in a clear A-pose with arms held about 40 degrees away from the body and clearly separated from the torso, legs slightly apart, open empty hands, looking at the camera. Short cropped pale blond hair, thick blond beard, sunburnt weathered skin, a scar across one eyebrow, hard stare. Dark red short-sleeved shirt with sleeves rolled up over massive forearms, under a heavy bulky plain black armoured vest with thick shoulder pads and magazine pouches, thick plain gold chain, black cargo trousers, heavy black boots. Realistic proportions, broad shoulders. ${FUNDO}`,
  },
  faca: {
    proporcao: '3:2',
    texto: `One right hand in a worn black tactical glove gripping a fixed-blade combat knife in a natural forward fist grip, seen exactly from the left side so the curled fingers wrap over the handle towards the camera and the thumb closes over them. The knife is perfectly horizontal and the blade points left: a plain original fictional design, straight 17 centimetre drop-point blade, dark stonewashed steel with a bright freshly sharpened edge along the bottom, short steel guard, black ribbed rubber handle mostly hidden in the fist. The forearm in a black ripstop sleeve continues from the wrist straight to the right and slightly down, 25 centimetres long, and is cut off cleanly at the end. Wrist straight and relaxed, correct human anatomy, exactly four fingers and one thumb, all fingers fully closed around the handle. Only one hand, no other arm, no body, no blood. ${FUNDO}`,
  },
  arma: {
    proporcao: '3:2',
    texto: `A worn assault rifle of an original fictional design, seen exactly from the left side, perfectly horizontal pointing left. Scratched dark steel, reddish wooden handguard and stock wrapped in old tape, curved steel magazine. Nobody holding it. ${FUNDO}`,
  },
};

export const cena = `First-person cinematic still of a narrow stairway alley climbing a hillside neighbourhood of self-built brick and painted concrete houses in Rio de Janeiro, first minutes after sunrise. Low warm sun coming from the end of the alley, long shadows running towards the camera, cold blue light in the shade, thin mist lying in the lower part of the alley, tangled power cables overhead, blue water tanks on the roofs, wet cement floor. Nobody in the scene, no vehicles, no text, no signs. Photorealistic, 35 mm lens.`;

export const horizonte = `Very wide panoramic photograph for a video game backdrop: steep green granite hills of Rio de Janeiro covered with dense hillside neighbourhoods of small brick houses, seen from another hill across a valley at sunrise. Low warm sun behind the hills on the left, layers of pale orange mist between the ridges, the far city and a strip of sea in the haze. The sky above the ridges is plain, smooth and cloudless. No people, no text, no foreground objects. Photorealistic, deep focus.`;

/** Arte da página do jogo. As capturas de tela são do próprio jogo: tools/loja.mjs. */
const SEM_MARCA = 'Entirely fictional: no insignia, no badges, no emblems, no patches, no flags, no skulls, no text, no letters, no signs, no logos. No blood, nobody else in the scene. Photorealistic high-end video game key art.';
export const loja = {
  capa: { proporcao: '4:3', texto: `Low angle three-quarter back view of one adult special operations soldier in a plain black uniform, plain black helmet and plain black vest, climbing a narrow concrete stairway between unplastered orange brick hillside houses in Rio de Janeiro at sunrise, compact matte black and tan rifle with a small round optic held at the shoulder and pointed up the stairs, away from the viewer. Low golden sun exactly at the top of the stairs makes a strong rim light around the figure, beams of light through thin low mist, blue water tanks on the roofs, tangled power cables overhead, a few glowing embers drifting in the air. The soldier stands slightly right of centre and fills two thirds of the height. Warm amber light against cold blue shade. ${SEM_MARCA}` },
  icone: { proporcao: '1:1', texto: `App icon artwork, very simple and readable at small size: the head and shoulders of one adult special operations soldier in a plain black helmet, clear goggles and plain black balaclava, seen from the front in slight three-quarter view, strong orange sunrise rim light on one side, cold blue shade on the other, plain dark brick wall with soft amber mist behind. Tight crop, face fills most of the square, full bleed to the edges, no border, no rounded corners. ${SEM_MARCA}` },
};

/** Efeitos sobre fundo preto: o preto vira transparência no jogo. */
export const efeitos = {
  explosao: 'VFX stock element on a pure black background, locked-off camera, no camera movement. One single violent gas explosion bursts at the exact centre of the frame in the first half second: white-hot flash, then an orange fireball expanding fast with long streaking sparks flying outward in all directions, small dark debris chunks, then the fire curls, darkens into brown-black smoke with glowing embers and fades away completely. Real-time speed, not slow motion. The whole explosion stays inside the frame with black margins on every side. No ground, no scenery, no text, no cuts.',
  clarao: 'VFX sprite sheet, 2 by 2 grid of four different rifle muzzle flashes seen from directly behind the barrel, each centred in its own quarter with wide black margins and not touching the others. White-hot core, irregular orange gas petals, a few tiny sparks, real photographic high-speed look. Pure black background, no gun, no grid lines, no text.',
  fumaca: 'VFX sprite sheet, 2 by 2 grid of four different dense puffs of light grey smoke, each centred in its own quarter with wide black margins and not touching the others, soft wispy edges, billowing cauliflower detail, flat even lighting, real photographic look. Pure black background, no grid lines, no text.',
};

export const sons = {
  explosao: ['Gas cylinder explosion about ten metres away in a narrow brick alley: huge punchy blast, deep low boom, debris and small rocks raining down afterwards. No voices, no music.', 3],
  capsula: ['One brass rifle casing dropping and bouncing twice on cement, close, delicate metallic ting.', 0.8],
  tiro: ['Single gunshot from a short modern assault rifle, close first-person perspective, dry, punchy and loud, very short tail with a slap echo from narrow brick walls. No music.', 1.2],
  tiro_longe: ['Single distant rifle gunshot fired in a hillside neighbourhood, muffled, darker, echoing between concrete houses. No music.', 2],
  recarga: ['Assault rifle reload, close: magazine released and pulled out, new magazine pushed in with a firm click, bolt slapped forward. Clean, no gunshots, no voices.', 2.2],
  vazio: ['Dry click of an empty rifle trigger, close, single click.', 0.5],
  impacto: ['Single bullet impact on a brick and cement wall, sharp crack with small debris falling. No gunshot.', 1],
  golpe: ['Single fast knife slash through the air, close, short sharp whoosh with a faint sleeve rustle. No impact, no voice.', 0.5],
  corte: ['Single knife stab into a thick padded tactical vest, close, short dull thump with fabric tearing. No voice, not wet.', 0.6],
  lamina: ['Single knife blade scraping and clinking against a brick wall, close, short, metallic with a little grit falling. No voice.', 0.6],
  saque: ['Combat knife drawn quickly from a stiff plastic sheath, close, short clean slide and click. No voice.', 0.5],
  pouso: ['Boots landing on a gritty cement floor after a small jump, close, one short heavy thud with light gear rattle. No voice.', 0.6],
  acerto: ['Single dull bullet impact on a padded tactical vest, short thud. No voice.', 0.5],
  queda: ['Body in tactical gear falling heavily onto a cement floor, single fall, gear rattle. No voice.', 1.2],
  passo: ['Single boot footstep on gritty damp cement, close, short.', 0.5],
  zunido: ['Single supersonic bullet passing very close to the head from left to right, sharp crack and hiss of air. No gunshot.', 0.8],
  grito: ['One deep gruff furious wordless battle shout of a big adult man outdoors between houses, short, powerful. No words, no music.', 1.6],
  dano: ['Short male grunt of effort and pain, single, restrained, adult.', 0.6],
  ambiente: ['Early morning ambience on a hillside neighbourhood in Rio: light wind between houses, distant dogs barking, birds, a far rooster, very distant city hum. No voices, no music, seamless loop.', 20],
};
