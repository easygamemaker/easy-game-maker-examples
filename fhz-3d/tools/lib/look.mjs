// Words that every picture shares, so the whole game looks like one film.
export const LOOK = 'Look: a frame of a high budget 3D animated family feature film. Rounded appealing shapes, big expressive glossy eyes, physically based materials with soft subsurface scattering, fine surface detail, warm key light from the upper left and a soft rim light. It must look like a rendered 3D model, never like a drawing: no ink outlines, no flat cel colours.';
export const KEY = { magenta: '#FF00FF', green: '#00FF00', blue: '#0000FF' };
export const onKey = (key) => `Background: one perfectly flat, evenly lit ${key} colour (${KEY[key]}) that fills the whole picture, no gradient, no floor, no cast shadow, no reflection of that colour on the character. No text, no watermark.`;
export const FILM = 'Wide 16:9 film frame, cinematic composition, shallow depth of field, rich detailed set. No text, no letters, no logo, no watermark.';
export const SIDE_ZOMBIE = 'Full body in strict side view like in a 2D game, facing and walking to the LEFT, camera at waist height with a long lens and no perspective. Feet on the same line, whole body inside the picture with a wide margin on every side.';
