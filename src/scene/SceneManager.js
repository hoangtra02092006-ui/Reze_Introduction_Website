import * as THREE from 'three';

/**
 * SceneManager — owns the Three.js renderer, scene, camera, lights, and the
 * single requestAnimationFrame loop. Everything that touches the 3D background
 * goes through here.
 *
 * Lighting is split into a "human" rig (cold, soft) and a "bomb" rig (hot rim
 * light + embers). Both live in the scene at all times; we crossfade their
 * intensities via setFormMix(0..1) so the transition section can scrub them.
 */
export class SceneManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.clock = new THREE.Clock();
    this.callbacks = new Set(); // per-frame update hooks (model spin, particles…)

    this._initRenderer();
    this._initScene();
    this._initCamera();
    this._initEmbers(); // must exist before _initLights → setFormMix touches embers
    this._initLights();

    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize, { passive: true });

    this._animate = this._animate.bind(this);
    this._raf = requestAnimationFrame(this._animate);
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = false;
  }

  _initScene() {
    this.scene = new THREE.Scene();

    // Palette endpoints for the brightness "mix" (0 = human daytime, 1 = bomb).
    // The bomb (mix=1) values are unchanged, so the bomb sections render
    // identically. The human end is a dusty lavender-gray mid-tone — calm
    // "soft overcast daylight" that echoes her hair and gives the pale model
    // (white shirt, light skin) real contrast instead of blowing it out.
    this._bgHuman = new THREE.Color(0xa89fb0); // dusty lavender-gray, mid-tone
    this._bgBomb = new THREE.Color(0x140a08); // deep near-black warm
    this._ambientHumanColor = new THREE.Color(0xe6e0ea); // soft warm-lavender white
    this._ambientBombColor = new THREE.Color(0x20242c);
    // A touch lower so the model keeps a visible soft shadow side, not flat gray.
    this._ambientHumanInt = 1.35;
    this._ambientBombInt = 0.6;

    this.scene.background = this._bgHuman.clone();
    // Light, airy fog for the human form; lerps to deep dark for the bomb form.
    this.scene.fog = new THREE.FogExp2(this._bgHuman.clone(), 0.045);
  }

  _initCamera() {
    this.camera = new THREE.PerspectiveCamera(
      38,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    this.camera.position.set(0, 0.2, 6);
    this.camera.lookAt(0, 0, 0);
  }

  _initLights() {
    // Ambient floor. Bright & soft for the human form; lerped down for the bomb
    // form in setFormMix(). Starts at the human (bright) end.
    this.ambient = new THREE.AmbientLight(this._ambientHumanColor.clone(), this._ambientHumanInt);
    this.scene.add(this.ambient);

    // --- HUMAN RIG (soft overcast daylight: WARM key so skin isn't gray, cool
    //     lavender fill for balance, gentle warm rim to separate from the bg) ---
    this.humanRig = new THREE.Group();
    const humanKey = new THREE.DirectionalLight(0xfff0dc, 2.7); // warm key
    humanKey.position.set(-3, 4, 4);
    // Cool lavender fill lifts the shadow side without flattening it.
    const humanFill = new THREE.DirectionalLight(0xd8d2e4, 1.4);
    humanFill.position.set(4, 1, 2);
    const humanRim = new THREE.SpotLight(0xfff4ea, 2.6, 18, Math.PI / 5, 0.6, 1.2);
    humanRim.position.set(0, 3, -5);
    this.humanRig.add(humanKey, humanFill, humanRim);
    this.scene.add(this.humanRig);

    // --- BOMB RIG (hot orange-red, hard rim from behind, low underglow) ---
    this.bombRig = new THREE.Group();
    const bombKey = new THREE.DirectionalLight(0xff7a4d, 2.2);
    bombKey.position.set(3, 3, 3);
    const bombRim = new THREE.SpotLight(0xff3a1e, 9, 20, Math.PI / 4, 0.4, 1.4);
    bombRim.position.set(-2, 2.5, -5);
    const bombUnder = new THREE.PointLight(0xff5a36, 3, 12, 2);
    bombUnder.position.set(0, -2.5, 1.5);
    this.bombRig.add(bombKey, bombRim, bombUnder);
    this.bombRig.visible = false;
    this.scene.add(this.bombRig);

    // Store base intensities so setFormMix can scale relative to them.
    this._rigLights = [
      ...this.humanRig.children.map((l) => ({ light: l, base: l.intensity, rig: 'human' })),
      ...this.bombRig.children.map((l) => ({ light: l, base: l.intensity, rig: 'bomb' })),
    ];
    this.setFormMix(0);
  }

  /**
   * Embers — a subtle particle field that only shows on the bomb form.
   * Cheap additive points drifting upward.
   */
  _initEmbers() {
    const COUNT = 140;
    const positions = new Float32Array(COUNT * 3);
    this._emberSeed = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      positions[i * 3 + 0] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 4 - 1;
      this._emberSeed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xff6a3c,
      size: 0.06,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.embers = new THREE.Points(geo, mat);
    this.embers.visible = false;
    this.scene.add(this.embers);
  }

  /**
   * Crossfade lighting between human (mix=0) and bomb (mix=1).
   * Toggles rig visibility at the extremes to save draw calls, and ramps
   * ember opacity with the bomb side.
   */
  setFormMix(mix) {
    this._formMix = mix;
    const clamped = Math.max(0, Math.min(1, mix));
    for (const { light, base, rig } of this._rigLights) {
      const factor = rig === 'human' ? 1 - clamped : clamped;
      light.intensity = base * factor;
    }
    this.humanRig.visible = clamped < 0.999;
    this.bombRig.visible = clamped > 0.001;

    this.embers.visible = clamped > 0.01;
    this.embers.material.opacity = clamped * 0.8;

    // Ambient eases from bright/soft daylight (human) down to a dim floor (bomb).
    this.ambient.intensity = this._ambientHumanInt + (this._ambientBombInt - this._ambientHumanInt) * clamped;
    this.ambient.color.copy(this._ambientHumanColor).lerp(this._ambientBombColor, clamped);

    // Background + fog drop from bright daytime to the deep bomb dark. At mix=1
    // these equal the original bomb values, so the bomb sections are unchanged.
    const bg = this._bgHuman.clone().lerp(this._bgBomb, clamped);
    this.scene.fog.color.copy(bg);
    this.scene.background = bg;
  }

  /** Register a per-frame callback: (delta, elapsed) => void. Returns an unsubscribe fn. */
  onFrame(cb) {
    this.callbacks.add(cb);
    return () => this.callbacks.delete(cb);
  }

  _animate() {
    const delta = this.clock.getDelta();
    const elapsed = this.clock.getElapsedTime();

    // Drift embers upward; recycle when they pass the top.
    if (this.embers.visible) {
      const pos = this.embers.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + delta * (0.2 + this._emberSeed[i] * 0.4);
        if (y > 4) y = -4;
        pos.setY(i, y);
        const x = pos.getX(i) + Math.sin(elapsed * 0.5 + this._emberSeed[i] * 6.28) * delta * 0.1;
        pos.setX(i, x);
      }
      pos.needsUpdate = true;
    }

    for (const cb of this.callbacks) cb(delta, elapsed);

    // PostFX (bloom) renders through a composer if one is attached; otherwise
    // we render the scene directly.
    if (this.composer) {
      this.composer.render(delta);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this._raf = requestAnimationFrame(this._animate);
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._onResize);
    this.callbacks.clear();
    this.embers.geometry.dispose();
    this.embers.material.dispose();
    this.renderer.dispose();
  }
}
