import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { intro, sections, timeline, ending } from '../ui/content.js';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => t * t * (3 - 2 * t);

/**
 * Camera + model choreography keyframes, one per scroll "stop" (in DOM order):
 * hero → 3× human → transition → 3× bomb → chapter-arc → ending.
 *
 * Each keyframe: camera position (px,py,pz), look target (tx,ty,tz), fov,
 * human/bomb base rotation (rotH/rotB), a model opacity multiplier (op), and a
 * black-fade amount (dark) for the dimming end beats.
 */
const KEYFRAMES = [
  // 0 — HERO: front, model centered, idle spin.
  { px: 0, py: 0.2, pz: 6.0, tx: 0, ty: 0.0, tz: 0, fov: 38, rotH: 0.0, rotB: 0.0, op: 1, dark: 0 },
  // 1 — HUMAN appearance: orbit to 3/4, zoom to upper body.
  { px: -1.6, py: 0.7, pz: 4.2, tx: 0, ty: 0.5, tz: 0, fov: 34, rotH: 0.5, rotB: 0.0, op: 1, dark: 0 },
  // 2 — HUMAN personality: shift to the other side.
  { px: 1.7, py: 0.4, pz: 4.4, tx: 0, ty: 0.2, tz: 0, fov: 36, rotH: -0.4, rotB: 0.0, op: 1, dark: 0 },
  // 3 — HUMAN everyday: pull to a wider, gentler frame.
  { px: 0.4, py: 0.2, pz: 6.4, tx: 0, ty: 0.0, tz: 0, fov: 40, rotH: 0.2, rotB: 0.0, op: 1, dark: 0 },
  // 4 — TRANSITION: dead center, dramatic.
  { px: 0, py: 0.1, pz: 5.2, tx: 0, ty: 0.1, tz: 0, fov: 42, rotH: 0.0, rotB: 0.0, op: 1, dark: 0 },
  // 5 — BOMB power: aggressive low orbit.
  { px: -1.9, py: 0.6, pz: 4.0, tx: 0, ty: 0.3, tz: 0, fov: 36, rotH: 0.0, rotB: 0.6, op: 1, dark: 0 },
  // 6 — BOMB origin: swing across.
  { px: 1.8, py: 0.3, pz: 4.6, tx: 0, ty: 0.1, tz: 0, fov: 37, rotH: 0.0, rotB: -0.5, op: 1, dark: 0 },
  // 7 — BOMB self: melancholic pull-back.
  { px: 0.6, py: 0.9, pz: 6.8, tx: 0, ty: 0.2, tz: 0, fov: 40, rotH: 0.0, rotB: 0.1, op: 1, dark: 0 },
  // 8 — CHAPTER arc: model recedes & dims into the background.
  { px: 0, py: 0.4, pz: 8.6, tx: 0, ty: 0.0, tz: 0, fov: 42, rotH: 0.0, rotB: 0.2, op: 0.32, dark: 0.25 },
  // 9 — ENDING: faint silhouette, near-black.
  { px: 0, py: 0.0, pz: 9.2, tx: 0, ty: 0.0, tz: 0, fov: 42, rotH: 0.0, rotB: 0.0, op: 0.12, dark: 0.86 },
];

/** Index of the transition stop within KEYFRAMES / the DOM stop list. */
const TRANSITION_INDEX = 4;

export class ScrollController {
  /**
   * @param {object} deps
   * @param {import('../scene/SceneManager.js').SceneManager} deps.sceneManager
   * @param {import('../scene/ModelLoader.js').ModelLoader} deps.modelLoader
   * @param {import('../scene/PostFX.js').PostFX|null} deps.postFX
   */
  constructor({ sceneManager, modelLoader, postFX = null }) {
    this.sm = sceneManager;
    this.ml = modelLoader;
    this.fx = postFX;

    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Live choreography state set by scroll. `op` is read by the transition logic.
    this.state = { op: 1 };
    this._crossfading = false;
    this._activeForm = 'human';

    this.contentEl = document.getElementById('content');
    this.flashEl = document.getElementById('flash');
    this.hintEl = document.getElementById('scroll-hint');
    this.dayHazeEl = document.getElementById('day-haze');
    this.backToTopEl = document.getElementById('back-to-top');

    // Black-fade overlay for the dimming end beats (created here, kept self-contained).
    this.fadeBlack = document.createElement('div');
    this.fadeBlack.className = 'fade-black';
    document.querySelector('.atmosphere').appendChild(this.fadeBlack);
  }

  /** Build DOM, apply the first keyframe, then wire all ScrollTriggers. */
  init() {
    this._buildDOM();
    // Apply the hero keyframe — the model sits perfectly still here. All model
    // motion from now on is driven purely by scroll (see _applyKeyframe); the
    // render loop never adds rotation of its own.
    this._applyKeyframe(KEYFRAMES[0]);
    this._applyPalette(0); // start in the bright daytime palette
    this.fx?.setFormMix(0); // bloom near-off for the bright human scene

    this._setupCamera();
    this._setupTransition();
    this._setupReveals();
    this._setupHint();
    this._setupBackToTop();

    // Recompute trigger positions once fonts/layout settle.
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }

  // ---------------------------------------------------------------- DOM build

  _buildDOM() {
    const frag = document.createDocumentFragment();

    // HERO
    const hero = el('section', 'panel hero', { id: intro.id, 'data-form': intro.form });
    hero.innerHTML = `
      <div class="hero__inner reveal">
        <h1 class="hero__title">${intro.title}</h1>
        <p class="hero__subtitle">${intro.subtitle}</p>
      </div>`;
    frag.appendChild(hero);

    // NARRATIVE SECTIONS (includes the transition beat)
    for (const s of sections) {
      if (s.form === 'transition') {
        const t = el('section', 'panel transition', { id: s.id, 'data-form': 'transition' });
        t.innerHTML = `<div class="transition__text reveal">${s.text}</div>`;
        frag.appendChild(t);
        continue;
      }
      const sec = el('section', `panel story align-${s.align}`, { id: s.id, 'data-form': s.form });
      sec.innerHTML = `
        <div class="story__text reveal">
          <span class="story__label">${s.label}</span>
          <h2 class="story__heading">${s.heading}</h2>
          <p class="story__body">${s.body}</p>
        </div>`;
      frag.appendChild(sec);
    }

    // CHAPTER ARC — vertical timeline
    const arc = el('section', 'panel arc', { id: timeline.id, 'data-form': timeline.form });
    const beats = timeline.beats
      .map(
        (b) => `
        <li class="arc__beat reveal">
          <span class="arc__chapter">${b.chapter}</span>
          <p class="arc__text">${b.text}</p>
        </li>`
      )
      .join('');
    arc.innerHTML = `
      <div class="arc__head reveal">
        <span class="story__label">${timeline.label}</span>
        <h2 class="story__heading">${timeline.heading}</h2>
      </div>
      <ol class="arc__list">${beats}</ol>`;
    frag.appendChild(arc);

    // ENDING
    const end = el('section', 'panel ending', { id: ending.id, 'data-form': ending.form });
    end.innerHTML = `
      <div class="ending__inner reveal">
        <p class="ending__question">${ending.question}</p>
        <p class="ending__footer">${ending.footer}</p>
      </div>`;
    frag.appendChild(end);

    this.contentEl.appendChild(frag);

    // Ordered list of scroll "stops" — must line up with KEYFRAMES.
    this.stops = Array.from(this.contentEl.querySelectorAll('.panel'));
  }

  // ------------------------------------------------------------ camera moves

  /**
   * Each stop (after the hero) owns the camera move INTO it: as the section
   * travels from "just entering" to "docked at top", we lerp the camera from
   * the previous keyframe to this one.
   */
  _setupCamera() {
    const scrub = this.reducedMotion ? true : 1;
    for (let i = 1; i < this.stops.length; i++) {
      const from = KEYFRAMES[i - 1];
      const to = KEYFRAMES[i];
      ScrollTrigger.create({
        trigger: this.stops[i],
        start: 'top bottom',
        end: 'top top',
        scrub,
        onUpdate: (self) => {
          const t = smoothstep(self.progress);
          this._applyKeyframe(lerpKeyframe(from, to, t));
        },
      });
    }
  }

  /** Write a (possibly interpolated) keyframe to camera, lights, and models. */
  _applyKeyframe(k) {
    const cam = this.sm.camera;
    cam.position.set(k.px, k.py, k.pz);
    cam.lookAt(k.tx, k.ty, k.tz);
    if (cam.fov !== k.fov) {
      cam.fov = k.fov;
      cam.updateProjectionMatrix();
    }

    // Rotation is driven purely by scroll position here — no idle/auto spin.
    // When scrolling stops, this isn't called again, so the model holds still.
    this.ml.setRotationY('human', k.rotH);
    this.ml.setRotationY('bomb', k.rotB);
    this.state.op = k.op;

    // The transition trigger owns model opacity while crossfading.
    if (!this._crossfading) {
      this.ml.setOpacity(this._activeForm, k.op);
      this.ml.setOpacity(this._activeForm === 'human' ? 'bomb' : 'human', 0);
    }

    this.fadeBlack.style.opacity = String(k.dark);
  }

  /**
   * Crossfade the CSS daytime layer with the brightness mix (0 = bright human,
   * 1 = dark bomb). The scene background + lighting are handled by setFormMix;
   * this fades the soft daylight haze overlay out as the cord is pulled.
   */
  _applyPalette(mix) {
    if (this.dayHazeEl) this.dayHazeEl.style.opacity = String(1 - mix);
  }

  // -------------------------------------------------------- the big beat

  /**
   * The transition: scrub the human→bomb crossfade, lighting mix, accent color,
   * and a sharp flash as the cord is pulled.
   */
  _setupTransition() {
    const transitionEl = this.stops[TRANSITION_INDEX];
    const flashAmp = this.reducedMotion ? 0.35 : 0.92;

    ScrollTrigger.create({
      trigger: transitionEl,
      start: 'top center',
      end: 'bottom center',
      scrub: this.reducedMotion ? true : 1,
      onToggle: (self) => {
        this._crossfading = self.isActive;
      },
      onUpdate: (self) => {
        const p = self.progress;
        const mix = smoothstep(p);

        // Lighting + bloom + background crossfade (the bright → dark drop).
        this.sm.setFormMix(mix);
        this.fx?.setFormMix(mix);
        this._applyPalette(mix);

        // Model swap: human scatters out (scale up + fade), bomb reforms in.
        this.ml.setOpacity('human', 1 - mix);
        this.ml.setOpacity('bomb', mix);
        this.ml.setScaleFactor('human', lerp(1, 1.35, mix));
        this.ml.setScaleFactor('bomb', lerp(0.6, 1, mix));

        // Sharp flash peaking as the cord is pulled (~midpoint).
        const flash = Math.max(0, 1 - Math.abs(p - 0.5) * 6) * flashAmp;
        this.flashEl.style.opacity = String(flash);

        // Accent palette + active form flip at the midpoint.
        const isBomb = p >= 0.5;
        document.body.classList.toggle('form-bomb', isBomb);
        this._activeForm = isBomb ? 'bomb' : 'human';
      },
    });
  }

  // ------------------------------------------------------------ text reveals

  /** Fade/translate each `.reveal` block in as it enters the viewport. */
  _setupReveals() {
    const y = this.reducedMotion ? 0 : 42;
    // Hero reveals on load (handled in main.js); everything else reveals on scroll.
    gsap.utils.toArray('.reveal:not(.hero__inner)').forEach((node) => {
      gsap.fromTo(
        node,
        { autoAlpha: 0, y },
        {
          autoAlpha: 1,
          y: 0,
          ease: 'none',
          scrollTrigger: {
            trigger: node,
            start: 'top 82%',
            end: 'top 48%',
            scrub: true,
          },
        }
      );
    });
  }

  /** Hide the scroll hint once the hero leaves. */
  _setupHint() {
    if (!this.hintEl) return;
    ScrollTrigger.create({
      trigger: this.stops[0],
      start: 'bottom 90%',
      onEnter: () => gsap.to(this.hintEl, { autoAlpha: 0, duration: 0.6 }),
      onLeaveBack: () => gsap.to(this.hintEl, { autoAlpha: 1, duration: 0.6 }),
    });
  }

  /**
   * Back-to-top button: fades in (via the `.is-visible` class → CSS transition)
   * once the user has scrolled past the hero, and smoothly scrolls home on click
   * using GSAP's ScrollToPlugin so ScrollTrigger scrubs the 3D animation back.
   */
  _setupBackToTop() {
    const btn = this.backToTopEl;
    if (!btn) return;

    // Reveal after the first section after the hero comes into view.
    ScrollTrigger.create({
      trigger: this.stops[1] || this.stops[0],
      start: 'top 70%',
      onEnter: () => btn.classList.add('is-visible'),
      onLeaveBack: () => btn.classList.remove('is-visible'),
    });

    btn.addEventListener('click', () => {
      if (this.reducedMotion) {
        window.scrollTo(0, 0); // instant jump for reduced-motion users
      } else {
        gsap.to(window, {
          duration: 1.2,
          ease: 'power2.inOut',
          scrollTo: { y: 0, autoKill: true }, // autoKill: stop if the user scrolls
        });
      }
    });
  }

  dispose() {
    ScrollTrigger.getAll().forEach((t) => t.kill());
  }
}

// --------------------------------------------------------------- helpers

function lerpKeyframe(a, b, t) {
  return {
    px: lerp(a.px, b.px, t),
    py: lerp(a.py, b.py, t),
    pz: lerp(a.pz, b.pz, t),
    tx: lerp(a.tx, b.tx, t),
    ty: lerp(a.ty, b.ty, t),
    tz: lerp(a.tz, b.tz, t),
    fov: lerp(a.fov, b.fov, t),
    rotH: lerp(a.rotH, b.rotH, t),
    rotB: lerp(a.rotB, b.rotB, t),
    op: lerp(a.op, b.op, t),
    dark: lerp(a.dark, b.dark, t),
  };
}

function el(tag, className, attrs = {}) {
  const node = document.createElement(tag);
  node.className = className;
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}
