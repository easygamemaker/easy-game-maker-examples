/** One element for every film: a phone that let it play with sound once lets it play again without a new touch. */
let shared: HTMLVideoElement | null = null;

const button = (words: string, name: string): HTMLButtonElement => {
  const b = document.createElement('button');
  Object.assign(b, { type: 'button', textContent: words, className: name });
  return b;
};

/** Shows a film over the game, with a button to skip it. Calls `done` once: at the end, on skip or when the film cannot play. Returns how to take it away. */
export function playFilm(src: string, muted: boolean, done: () => void): () => void {
  const video = (shared ??= document.createElement('video'));
  Object.assign(video, { src, muted, playsInline: true, preload: 'auto' });
  const box = document.createElement('div');
  box.className = 'film';
  const skip = button('Pular', 'skip');
  const sound = button('Ligar o som', 'sound');
  sound.hidden = true;
  box.append(video, skip, sound);
  document.body.append(box);

  const life = new AbortController();
  const { signal } = life;
  const close = (): void => {
    life.abort();
    video.pause();
    // Without this some browsers keep downloading the film.
    video.removeAttribute('src');
    video.load();
    box.remove();
  };
  const finish = (): void => { if (!signal.aborted) { close(); done(); } };
  const fail = (error: unknown): void => { if (!signal.aborted) { console.error(`The film ${src} could not play`, error); finish(); } };
  /** Goes on after a call, a locked screen or another app. */
  const resume = (): void => { if (!document.hidden && video.paused && !video.ended) video.play().catch(() => { /* A touch on the film tries again. */ }); };

  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === 'Enter') finish(); }, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); else resume(); }, { signal });
  video.addEventListener('ended', finish, { signal });
  video.addEventListener('error', () => fail(video.error), { signal });
  skip.addEventListener('click', (e) => { e.stopPropagation(); finish(); }, { signal });
  box.addEventListener('click', () => {
    if (!sound.hidden) { video.muted = false; sound.hidden = true; }
    resume();
  }, { signal });
  video.play().catch(() => {
    if (signal.aborted || document.hidden) return;
    // A browser may refuse sound before a touch: the film starts without it and offers it.
    video.muted = true;
    sound.hidden = muted;
    video.play().catch(fail);
  });
  return () => { if (!signal.aborted) close(); };
}
