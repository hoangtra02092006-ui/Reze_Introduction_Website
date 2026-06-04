import { gsap } from 'gsap';
import { SceneManager } from './scene/SceneManager.js';
import { ModelLoader } from './scene/ModelLoader.js';
import { PostFX } from './scene/PostFX.js';
import { ScrollController } from './scroll/ScrollController.js';
import { models } from './ui/content.js';
import './styles/main.css';

/**
 * main.js — boots the experience:
 *   1. Stand up the Three.js scene.
 *   2. Preload BOTH models behind a progress loading screen.
 *   3. Reveal the page once the human model is ready.
 *   4. Hand control to the scroll-driven ScrollController.
 *
 * Failures are non-fatal: if a model can't load we log it, show a quiet
 * fallback note, and let the rest of the page run.
 */

const loaderEl = document.getElementById('loader');
const fillEl = document.getElementById('loader-fill');
const pctEl = document.getElementById('loader-pct');
const errorEl = document.getElementById('model-error');
const canvas = document.getElementById('scene');

function setProgress(fraction) {
  const pct = Math.round(Math.max(0, Math.min(1, fraction)) * 100);
  fillEl.style.transform = `scaleX(${fraction})`;
  pctEl.textContent = String(pct);
}

function showModelError(message) {
  errorEl.textContent = message;
  errorEl.hidden = false;
}

async function boot() {
  const sceneManager = new SceneManager(canvas);

  // Bloom is a progressive enhancement — skip it if WebGL/postprocessing chokes.
  let postFX = null;
  try {
    postFX = new PostFX(sceneManager);
  } catch (err) {
    console.warn('[main] PostFX disabled:', err);
  }

  const modelLoader = new ModelLoader(sceneManager.scene);

  // Weighted progress across both downloads (human counts a bit more since we
  // gate the reveal on it).
  const progress = { human: 0, bomb: 0 };
  const updateProgress = () => setProgress(progress.human * 0.6 + progress.bomb * 0.4);

  const humanPromise = modelLoader.load('human', models.human, (p) => {
    progress.human = p;
    updateProgress();
  });
  const bombPromise = modelLoader.load('bomb', models.bomb, (p) => {
    progress.bomb = p;
    updateProgress();
  });

  // Gate the reveal on the human model; let the bomb finish in the background.
  const humanPivot = await humanPromise;

  if (!humanPivot) {
    showModelError(
      'The human model failed to load. Check your connection — the story still scrolls.'
    );
    progress.human = 1;
  } else {
    progress.human = 1;
    modelLoader.setOpacity('human', 1); // human visible from the start
  }
  updateProgress();

  // Build the page and wire scroll. Do this before the bomb resolves so the
  // experience is interactive immediately.
  const scroll = new ScrollController({ sceneManager, modelLoader, postFX });
  scroll.init();

  revealPage();

  // Finish the bomb load in the background; warn if it never arrives.
  bombPromise.then((bombPivot) => {
    progress.bomb = 1;
    updateProgress();
    if (!bombPivot) {
      console.warn('[main] Bomb model unavailable — transition will fade the human form only.');
      showModelError(
        'The bomb-form model failed to load. The rest of the story still plays.'
      );
    }
  });

  // Expose for debugging in dev.
  if (import.meta.env?.DEV) {
    window.__reze = { sceneManager, modelLoader, scroll, postFX };
  }
}

/** Fade out the loader and gently bring the page in. */
function revealPage() {
  const tl = gsap.timeline();
  tl.to(loaderEl, {
    autoAlpha: 0,
    duration: 0.8,
    ease: 'power2.inOut',
    onComplete: () => loaderEl.setAttribute('aria-hidden', 'true'),
  });
  // Hero text reveal.
  tl.from(
    '.hero__inner',
    { autoAlpha: 0, y: 30, duration: 1.4, ease: 'power3.out' },
    '-=0.3'
  );
  tl.from(
    '#scroll-hint',
    { autoAlpha: 0, y: 12, duration: 1.0, ease: 'power2.out' },
    '-=0.8'
  );
}

boot().catch((err) => {
  console.error('[main] Fatal boot error:', err);
  setProgress(1);
  showModelError('Something went wrong starting the experience. Try reloading.');
  // Still hide the loader so the user isn't stuck behind it.
  gsap.to(loaderEl, { autoAlpha: 0, duration: 0.6 });
});
