import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * ModelLoader — loads both GLB models, normalizes them to a consistent size,
 * recenters them to the origin, and manages which one is visible.
 *
 * Each loaded model is wrapped in a pivot Group so we can spin/scale it without
 * fighting the GLB's own transforms. Only one model is ever added to the scene
 * at full opacity; the bomb model stays hidden until the transition.
 */
export class ModelLoader {
  /**
   * @param {THREE.Scene} scene
   * @param {{ targetSize?: number }} [opts]
   */
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.targetSize = opts.targetSize ?? 3.2; // normalized world-space height
    this.loader = new GLTFLoader();
    this.models = {}; // key -> { pivot, root, materials[] }
    this.errors = {}; // key -> Error
  }

  /**
   * Load a single GLB, normalize it, and add its pivot to the scene (hidden).
   * Reports progress via onProgress(fraction 0..1).
   *
   * @returns {Promise<THREE.Group|null>} the pivot group, or null on failure.
   */
  load(key, url, onProgress) {
    return new Promise((resolve) => {
      this.loader.load(
        url,
        (gltf) => {
          try {
            const entry = this._normalize(gltf.scene);
            entry.pivot.visible = false;
            entry.pivot.userData.key = key;
            this.models[key] = entry;
            this.scene.add(entry.pivot);
            resolve(entry.pivot);
          } catch (err) {
            console.error(`[ModelLoader] Failed to process "${key}":`, err);
            this.errors[key] = err;
            resolve(null);
          }
        },
        (evt) => {
          if (onProgress && evt.lengthComputable) {
            onProgress(evt.loaded / evt.total);
          } else if (onProgress) {
            // Some servers don't send Content-Length; fake gentle progress.
            onProgress(Math.min(0.9, (evt.loaded / 1_500_000)));
          }
        },
        (err) => {
          // Graceful failure: log + record so the page keeps working.
          console.error(`[ModelLoader] Failed to load "${key}" from ${url}:`, err);
          this.errors[key] = err;
          resolve(null);
        }
      );
    });
  }

  /**
   * Center to origin and scale to targetSize. Returns a pivot Group containing
   * a recentered copy of the model plus a list of its materials (for fades).
   */
  _normalize(root) {
    // Compute bounding box, recenter geometry around origin.
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = this.targetSize / maxDim;

    root.position.sub(center); // recenter to origin
    root.scale.setScalar(scale);
    root.position.multiplyScalar(scale);

    // Collect materials so we can drive opacity for crossfades.
    const materials = [];
    root.traverse((child) => {
      if (child.isMesh && child.material) {
        child.frustumCulled = false;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          m.transparent = true;
          materials.push(m);
        }
      }
    });

    const pivot = new THREE.Group();
    pivot.add(root);
    return { pivot, root, materials };
  }

  get(key) {
    return this.models[key]?.pivot ?? null;
  }

  /** Set a model's overall opacity (0..1) by writing every material's opacity. */
  setOpacity(key, opacity) {
    const entry = this.models[key];
    if (!entry) return;
    const clamped = Math.max(0, Math.min(1, opacity));
    for (const m of entry.materials) m.opacity = clamped;
    entry.pivot.visible = clamped > 0.001;
  }

  /** Apply a uniform scale multiplier to the model's normalized scale. */
  setScaleFactor(key, factor) {
    const entry = this.models[key];
    if (!entry) return;
    entry.pivot.scale.setScalar(factor);
  }

  /** Rotate a model's pivot around Y (radians, absolute). */
  setRotationY(key, radians) {
    const entry = this.models[key];
    if (entry) entry.pivot.rotation.y = radians;
  }

  dispose() {
    for (const key of Object.keys(this.models)) {
      const { pivot, root, materials } = this.models[key];
      root.traverse((child) => {
        if (child.isMesh) child.geometry?.dispose();
      });
      for (const m of materials) {
        m.map?.dispose();
        m.normalMap?.dispose();
        m.roughnessMap?.dispose();
        m.metalnessMap?.dispose();
        m.emissiveMap?.dispose();
        m.dispose();
      }
      this.scene.remove(pivot);
    }
    this.models = {};
  }
}
