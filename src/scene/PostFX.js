import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/**
 * PostFX — optional bloom pass. Film grain and vignette are handled cheaply in
 * CSS (see main.css `.atmosphere`), so this only adds a soft glow that sells the
 * embers and the explosive bomb-form lighting.
 *
 * attach() builds an EffectComposer and hands it back to the SceneManager. The
 * bloom strength can be scrubbed via setStrength() during the transition.
 */
export class PostFX {
  /**
   * @param {import('./SceneManager.js').SceneManager} sceneManager
   * @param {{ baseStrength?: number }} [opts]
   */
  constructor(sceneManager, opts = {}) {
    this.sm = sceneManager;
    this.baseStrength = opts.baseStrength ?? 0.35;

    const { renderer, scene, camera } = sceneManager;
    const size = renderer.getSize(new THREE.Vector2());

    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));

    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(size.x, size.y),
      0.05, // start near-off (human/daytime — bloom would wash the bright scene)
      0.7, // radius
      0.9 // threshold — only quite bright pixels bloom
    );
    this.composer.addPass(this.bloom);

    // Hand the composer to the SceneManager's render loop.
    sceneManager.composer = this.composer;
  }

  /** Scrub bloom intensity (e.g. spike it during the explosion). */
  setStrength(strength) {
    this.bloom.strength = strength;
  }

  /**
   * Blend bloom between human (mix=0) and bomb (mix=1). Bloom is essentially a
   * bomb-form effect: near-off in the bright daytime scene (where it would just
   * wash everything out), ramping up to glow on the dark bomb form.
   */
  setFormMix(mix) {
    const clamped = Math.max(0, Math.min(1, mix));
    this.bloom.strength = 0.05 + clamped * 0.55;
  }

  dispose() {
    this.sm.composer = null;
    this.composer.dispose?.();
  }
}
