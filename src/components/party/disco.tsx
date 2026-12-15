"use client";

import { useEffect, useRef } from "react";

export function Disco() {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    let stopped = false;
    let destroy = () => {};
    void import("three").then((T) => {
      if (stopped) return;
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(38, 1, 0.1, 30);
      camera.position.z = 4.8;
      const ball = new T.Group();
      ball.rotation.z = .28;
      scene.add(ball);
      const silver = new T.BoxGeometry(1, 1, 1);
      const palette = [0xffd8b8, 0xfeefff, 0xc887e9, 0x6b49b2, 0xff934f, 0x402155, 0xb3e8d4];
      const materials = palette.map((color) => new T.MeshStandardMaterial({ color, roughness: .27, metalness: .24 }));
      for (let row = 1; row < 20; row++) {
        const latitude = row / 20 * Math.PI;
        const count = Math.max(5, Math.round(Math.sin(latitude) * 40));
        for (let tile = 0; tile < count; tile++) {
          const phi = tile / count * Math.PI * 2;
          const piece = new T.Mesh(silver, materials[(row * 11 + tile * 7 + tile % 3 + Math.floor(tile / 2)) % materials.length]);
          piece.position.set(Math.sin(latitude) * Math.cos(phi), Math.cos(latitude), Math.sin(latitude) * Math.sin(phi));
          piece.lookAt(piece.position.clone().multiplyScalar(2));
          piece.scale.set(.139, .138, .045);
          ball.add(piece);
        }
      }
      scene.add(new T.AmbientLight(0xf3dcff, 2.4));
      const key = new T.DirectionalLight(0xffe5c6, 4.6);
      key.position.set(-3, 4, 5);
      scene.add(key);
      const rim = new T.DirectionalLight(0xbfa0ff, 3);
      rim.position.set(3, -.5, -1);
      scene.add(rim);
      const resize = () => {
        const width = node.clientWidth;
        const height = node.clientHeight;
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };
      node.appendChild(renderer.domElement);
      const observer = new ResizeObserver(resize);
      observer.observe(node);
      resize();
      const onPointer = (event: PointerEvent) => {
        const bounds = node.getBoundingClientRect();
        ball.rotation.z = .28 + ((event.clientX - bounds.left) / bounds.width - .5) * .45;
      };
      node.addEventListener("pointermove", onPointer);
      renderer.setAnimationLoop((time) => {
        if (document.hidden) return;
        ball.rotation.y = motion.matches ? 0 : time / 5500;
        renderer.render(scene, camera);
      });
      node.dataset.canvas = "ready";
      destroy = () => {
        observer.disconnect();
        node.removeEventListener("pointermove", onPointer);
        renderer.setAnimationLoop(null);
        silver.dispose();
        materials.forEach((material) => material.dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    }).catch(() => { /* Keep the decorative CSS fallback. */ });
    return () => { stopped = true; destroy(); };
  }, []);
  return <div className="disco" ref={container} aria-hidden="true"><div className="disco-fallback" /></div>;
}
