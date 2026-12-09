import { createIntroArt } from './intro-art.js?v=6.2';

const duration = 7500;
const fade = 320;
const splash = document.getElementById('launchSplash');
const skip = document.getElementById('skipIntro');
const replay = document.getElementById('replayIntro');
const image = document.getElementById('masterArtwork');
const canvas = document.getElementById('launchEffects');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const app = [document.querySelector('.site-header'), document.querySelector('main')];
splash.style.setProperty('--intro-duration', duration + 'ms');
splash.style.setProperty('--intro-fade', fade + 'ms');

let renderer;
let timer = 0;
let frame = 0;
let started = 0;
let lastFrame = 0;
let slowFrames = 0;
let resolution = 1;
let phase = 'closed';
let returnFocus;
let run = 0;

function render(now) {
  if (phase === 'closed' || !renderer) return;
  const frameTime = now - lastFrame;
  if (resolution > 0.65 && now - started > 250 && frameTime < 250) {
    slowFrames = frameTime > 40 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames === 5) {
      // Keep the playback clock moving on GPUs that miss several consecutive frames.
      resolution = Math.max(0.65, resolution * 0.78);
      slowFrames = 0;
      renderer.resize(resolution);
    }
  }
  lastFrame = now;
  renderer.draw(Math.max(0, (now - started) / 1000));
  frame = requestAnimationFrame(render);
}

function closeIntro() {
  if (phase === 'closed') return;
  phase = 'closed';
  cancelAnimationFrame(frame);
  clearTimeout(timer);
  splash.hidden = true;
  splash.classList.remove('leaving', 'static-intro', 'playing-intro');
  for (const element of app) element.inert = false;
  returnFocus.focus({ preventScroll: true });
}

function endIntro() {
  if (phase !== 'playing') return;
  phase = 'leaving';
  clearTimeout(timer);
  if (splash.classList.contains('static-intro')) {
    closeIntro();
    return;
  }
  splash.classList.add('leaving');
  timer = setTimeout(closeIntro, fade);
}

function useStill() {
  splash.classList.add('static-intro');
  splash.classList.remove('playing-intro');
  cancelAnimationFrame(frame);
  clearTimeout(timer);
  timer = setTimeout(endIntro, 1000);
}

async function startIntro(focus) {
  if (phase !== 'closed') return;
  phase = 'playing';
  const currentRun = ++run;
  returnFocus = focus;
  for (const element of app) element.inert = true;
  splash.hidden = false;
  skip.focus({ preventScroll: true });

  if (motion.matches) {
    useStill();
    return;
  }

  if (!image.complete || !image.naturalWidth) await image.decode().catch(() => {});
  if (phase !== 'playing' || currentRun !== run || splash.classList.contains('static-intro'))
    return;
  try {
    if (image.naturalWidth) renderer ??= createIntroArt(canvas, image);
  } catch (error) {
    console.warn('Could not animate intro artwork', error);
  }
  if (!renderer) {
    useStill();
    return;
  }

  resolution = 1;
  slowFrames = 0;
  renderer.resize(resolution);
  started = performance.now();
  lastFrame = started;
  render(started);
  splash.classList.add('playing-intro');
  timer = setTimeout(endIntro, duration - fade);
}

skip.addEventListener('click', endIntro);
replay.addEventListener('click', () => startIntro(replay));
window.addEventListener('resize', () => {
  if (phase !== 'closed') renderer?.resize(resolution);
});
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  renderer = null;
  if (phase === 'playing') useStill();
});
motion.addEventListener('change', () => {
  if (phase === 'playing' && motion.matches) useStill();
  else if (phase === 'leaving' && motion.matches) closeIntro();
});
document.addEventListener('keydown', (event) => {
  if (phase === 'closed') return;
  if (event.key === 'Escape' || event.key === 'Tab') event.preventDefault();
  if (event.key === 'Escape') endIntro();
  if (event.key === 'Tab') skip.focus();
});
startIntro(document.getElementById('deckTitle'));
