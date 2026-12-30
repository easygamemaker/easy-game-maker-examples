// Words that every filmed movement shares.
const CAMERA = 'The camera is completely locked: no zoom, no pan, no cut. The background stays the same perfectly flat single colour in every frame, with no floor, no shadow and no light on it.';
const STYLE = 'High budget 3D animated family feature film, snappy appealing animation with weight, anticipation, squash and stretch and follow through. The character keeps exactly the same face, colours, clothes and size. No text.';
export const ends = (key) => `${CAMERA.replace('single colour', `${key} colour`)} ${STYLE}`;
