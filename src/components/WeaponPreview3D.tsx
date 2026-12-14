import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildViewmodelWeapon } from '../engine/models';
import type { WeaponId } from '../game/types';

interface WeaponPreview3DProps {
  weaponId: WeaponId;
  skinId?: string | null;
  className?: string;
  hint?: string;
}

function disposeObjectSubtree(root: THREE.Object3D): void {
  const mats = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => mats.add(m));
      } else {
        mats.add(mesh.material);
      }
    }
  });
  // Only dispose geometries; materials/textures are shared via texture cache
  void mats;
}

export const WeaponPreview3D: React.FC<WeaponPreview3DProps> = ({
  weaponId,
  skinId,
  className = '',
  hint,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const weaponGroupRef = useRef<THREE.Group | null>(null);
  const pivotRef = useRef<THREE.Group | null>(null);

  const interactionRef = useRef({
    dragging: false,
    lastX: 0,
    lastY: 0,
    targetYaw: -0.65,
    targetPitch: 0.08,
    currentYaw: -0.65,
    currentPitch: 0.08,
    targetZoom: 0.88,
    currentZoom: 0.88,
    lastInteractAt: 0,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(200, container.clientWidth || 320);
    const height = Math.max(120, container.clientHeight || 180);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x1e293b, 0.9);
    const key = new THREE.DirectionalLight(0xfff1d6, 2.0);
    key.position.set(2.8, 3.5, 2.4);
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rim.position.set(-2.6, 1.8, -2.5);
    const underFill = new THREE.DirectionalLight(0xf59e0b, 0.42);
    underFill.position.set(0.5, -2.0, 1.5);
    scene.add(hemi, key, rim, underFill);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 20);
    camera.position.set(0, 0.14, 0.88);
    camera.lookAt(0, 0, 0);

    // Subtle anodized turntable pedestal below weapon
    const pedestalGroup = new THREE.Group();
    pedestalGroup.position.y = -0.19;
    const discGeo = new THREE.CylinderGeometry(0.28, 0.31, 0.022, 48);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x111722,
      metalness: 0.78,
      roughness: 0.32,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    const ringGeo = new THREE.TorusGeometry(0.295, 0.004, 12, 64);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.9,
      roughness: 0.25,
      emissive: 0x451a03,
      emissiveIntensity: 0.45,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.011;
    pedestalGroup.add(disc, ring);
    scene.add(pedestalGroup);

    const pivot = new THREE.Group();
    scene.add(pivot);
    pivotRef.current = pivot;

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const st = interactionRef.current;
      const idleSec = (now - st.lastInteractAt) / 1000;
      if (!st.dragging && idleSec > 1.35) {
        st.targetYaw += dt * 0.62;
        st.targetPitch += (Math.sin(st.targetYaw * 0.75) * 0.08 + 0.08 - st.targetPitch) * Math.min(1, dt * 2.5);
      }

      const blend = Math.min(1, dt * 12);
      st.currentYaw += (st.targetYaw - st.currentYaw) * blend;
      st.currentPitch += (st.targetPitch - st.currentPitch) * blend;
      st.currentZoom += (st.targetZoom - st.currentZoom) * blend;

      pivot.rotation.y = st.currentYaw;
      pivot.rotation.x = st.currentPitch;
      pedestalGroup.rotation.y = st.currentYaw;

      camera.position.z = st.currentZoom;
      camera.position.y = 0.14 * (st.currentZoom / 0.88);
      camera.lookAt(0, -0.01, 0);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const ro = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(160, container.clientWidth);
      const h = Math.max(100, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    tick();

    return () => {
      disposed = true;
      ro.disconnect();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (weaponGroupRef.current) {
        disposeObjectSubtree(weaponGroupRef.current);
      }
      discGeo.dispose();
      discMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      pivotRef.current = null;
      weaponGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const pivot = pivotRef.current;
    if (!pivot) return;

    if (weaponGroupRef.current) {
      pivot.remove(weaponGroupRef.current);
      disposeObjectSubtree(weaponGroupRef.current);
      weaponGroupRef.current = null;
    }

    const { group } = buildViewmodelWeapon(weaponId, skinId, { includeArms: false });
    const box = new THREE.Box3().setFromObject(group);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    group.position.sub(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.2);
    const scale = 0.62 / maxDim;
    const wrapper = new THREE.Group();
    wrapper.scale.setScalar(scale);
    wrapper.rotation.y = Math.PI * 0.5;
    wrapper.add(group);
    pivot.add(wrapper);
    weaponGroupRef.current = wrapper;
  }, [weaponId, skinId]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const st = interactionRef.current;
    st.dragging = true;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    st.lastInteractAt = performance.now();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = interactionRef.current;
    if (!st.dragging) return;
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    st.lastX = e.clientX;
    st.lastY = e.clientY;
    st.targetYaw += dx * 0.011;
    st.targetPitch = Math.max(-0.85, Math.min(0.85, st.targetPitch + dy * 0.009));
    st.lastInteractAt = performance.now();
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const st = interactionRef.current;
    st.dragging = false;
    st.lastInteractAt = performance.now();
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const st = interactionRef.current;
    st.targetZoom = Math.max(0.56, Math.min(1.28, st.targetZoom + e.deltaY * 0.0008));
    st.lastInteractAt = performance.now();
  };

  const onDoubleClick = () => {
    const st = interactionRef.current;
    st.targetYaw = -0.65;
    st.targetPitch = 0.08;
    st.targetZoom = 0.88;
    st.lastInteractAt = performance.now();
  };

  return (
    <div
      ref={mountRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      onDoubleClick={onDoubleClick}
      className={`relative w-full h-full overflow-hidden rounded bg-[#090e15] border border-white/12 select-none touch-none cursor-grab active:cursor-grabbing ${className}`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 42%, rgba(56, 189, 248, 0.12), rgba(9, 14, 21, 0.96) 72%)',
      }}
    >
      {hint && (
        <div className="pointer-events-none absolute bottom-1.5 right-2 text-[10px] font-medium text-stone-400 bg-[#090e15]/80 px-1.5 py-0.5 rounded-xs border border-white/10">
          {hint}
        </div>
      )}
    </div>
  );
};
