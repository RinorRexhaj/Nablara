import { FixedStepRunner } from '@nablara/sim';
import { ChargedParticleSolver, makeParticleState, type ParticleParams } from '@nablara/sim/charged-particle';
import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BufferGeometry, Line, LineBasicMaterial, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';

/**
 * Proves the whole stack works together: a solver, a plain three.js scene, and React for the control.
 * It draws a fixed number of steps with no animation, so the same settings always give the same picture.
 */
const STEPS = 6000;

function fly(aim: number) {
  const start: ParticleParams = { field: 1e-3, speed: 1e4, aim, sign: 1 };
  const runner = new FixedStepRunner(new ChargedParticleSolver('chamber'), start, 1, makeParticleState);
  const path: Vector3[] = [];
  for (let i = 0; i < STEPS && runner.curr.status === 'flying'; i++) {
    runner.stepOnce();
    if (i % 10 === 0) path.push(new Vector3(...runner.curr.position));
  }
  return { path, status: runner.curr.status };
}

/** Whoever makes a scene disposes of it. */
function mountScene(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(480, 300, false);
  renderer.setClearColor(0xe1e4e4);
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 480 / 300, 0.1, 20);
  camera.position.set(-1.6, 1, 2.6);
  camera.lookAt(0, 0, 0);
  const material = new LineBasicMaterial({ color: 0xa8115b });
  const line = new Line(new BufferGeometry(), material);
  scene.add(line);
  return {
    draw(path: Vector3[]) {
      line.geometry.dispose();
      line.geometry = new BufferGeometry().setFromPoints(path);
      renderer.render(scene, camera);
    },
    dispose() {
      line.geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}

function StackCheck() {
  const [aim, setAim] = useState(65);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<ReturnType<typeof mountScene>>(null);
  const { path, status } = fly(aim);

  useEffect(() => {
    if (!canvas.current) return;
    const mounted = mountScene(canvas.current);
    view.current = mounted;
    return () => {
      mounted.dispose();
      view.current = null;
    };
  }, []);
  useEffect(() => view.current?.draw(path));

  return (
    <>
      <div aria-hidden="true">
        <canvas ref={canvas} />
      </div>
      <label htmlFor="aim">Aim</label>{' '}
      <input id="aim" type="range" min={0} max={90} value={aim} onChange={(event) => setAim(+event.target.value)} />
      <p role="status">
        {aim}° off the lines. {status === 'left' ? 'It left the chamber.' : 'It is still flying.'}
      </p>
    </>
  );
}

const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    <StrictMode>
      <StackCheck />
    </StrictMode>,
  );
