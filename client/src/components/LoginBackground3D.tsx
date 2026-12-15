import { useEffect, useRef } from "react";
import * as THREE from "three";

export function LoginBackground3D() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Scene, Camera, Renderer (transparent so #F7F7F5 canvas shows through)
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      100
    );
    camera.position.set(0, 3.2, 8.5);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    // 1. Undulating Wireframe Ledger Plane
    const planeGeo = new THREE.PlaneGeometry(24, 16, 36, 24);
    planeGeo.rotateX(-Math.PI / 2.2);

    const planeMat = new THREE.MeshBasicMaterial({
      color: 0xcbd2d9, // Muted slate wireframe
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    const plane = new THREE.Mesh(planeGeo, planeMat);
    plane.position.y = -1.2;
    scene.add(plane);

    // 2. Floating Wireframe Cubes (Ledger Blocks) in Brand Green
    const blockGroup = new THREE.Group();
    const boxGeo = new THREE.BoxGeometry(0.65, 0.65, 0.65);
    const edgesGeo = new THREE.EdgesGeometry(boxGeo);
    const edgesMat = new THREE.LineBasicMaterial({
      color: 0x0f4c3a, // Deep Ledger Green
      transparent: true,
      opacity: 0.35,
    });

    const blocks: Array<{ mesh: THREE.LineSegments; baseY: number; speed: number; offset: number }> = [];
    const positions = [
      [-5.2, 1.4, -1.5],
      [-3.5, 2.6, -3.2],
      [4.8, 1.8, -2.0],
      [6.0, 0.6, -1.0],
      [2.2, 2.8, -4.0],
      [-1.8, 2.2, -4.5],
    ];

    positions.forEach(([x, y, z], i) => {
      const wireframeBox = new THREE.LineSegments(edgesGeo, edgesMat);
      wireframeBox.position.set(x, y, z);
      wireframeBox.rotation.set(i * 0.5, i * 0.8, 0);
      blockGroup.add(wireframeBox);
      blocks.push({
        mesh: wireframeBox,
        baseY: y,
        speed: 0.4 + (i % 3) * 0.2,
        offset: i * 1.1,
      });
    });
    scene.add(blockGroup);

    // Store initial vertex Y positions for smooth wave animation
    const posAttr = planeGeo.attributes.position;
    const baseY = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i++) {
      baseY[i] = posAttr.getY(i);
    }

    // Subtle Mouse Parallax
    let targetX = 0;
    let targetY = 0;
    const onMouseMove = (e: MouseEvent) => {
      targetX = (e.clientX / window.innerWidth - 0.5) * 0.8;
      targetY = (e.clientY / window.innerHeight - 0.5) * 0.4;
    };
    window.addEventListener("mousemove", onMouseMove);

    // Responsive Resize
    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener("resize", onResize);

    // Animation Loop
    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Gentle wave across the wireframe mesh
      for (let i = 0; i < posAttr.count; i++) {
        const x = posAttr.getX(i);
        const z = posAttr.getZ(i);
        const wave = Math.sin(x * 0.35 + t * 0.6) * 0.22 + Math.cos(z * 0.4 + t * 0.5) * 0.22;
        posAttr.setY(i, baseY[i] + wave);
      }
      posAttr.needsUpdate = true;

      // Slow rotation & drift on ledger blocks
      blocks.forEach((b) => {
        b.mesh.rotation.x += 0.0025;
        b.mesh.rotation.y += 0.0035;
        b.mesh.position.y = b.baseY + Math.sin(t * b.speed + b.offset) * 0.25;
      });

      // Smooth camera parallax
      camera.position.x += (targetX - camera.position.x) * 0.03;
      camera.position.y += (3.2 - targetY - camera.position.y) * 0.03;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    };
    animate();

    // Cleanup on unmount
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("resize", onResize);
      planeGeo.dispose();
      planeMat.dispose();
      boxGeo.dispose();
      edgesGeo.dispose();
      edgesMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
    />
  );
}