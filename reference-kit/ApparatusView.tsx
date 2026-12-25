import { useEffect, useState, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mountApparatus, type Apparatus, type Manifest } from './mountApparatus.ts';

type Props = { manifest: Manifest; loader: GLTFLoader; baseUrl: string; inputs: RefObject<Record<string, number>> };

/** <primitive> never disposes what it holds, so this component owns the asset's lifetime. */
export function ApparatusView<N extends string>({ manifest, loader, baseUrl, inputs }: Props) {
  const [app, setApp] = useState<Apparatus<N> | null>(null);
  useEffect(() => {
    let live = true, mounted: Apparatus<N> | undefined;
    mountApparatus<N>(manifest, loader, baseUrl).then(a => { if (live) setApp(mounted = a); else a.dispose(); });
    return () => { live = false; setApp(null); mounted?.dispose(); };   // also covers unmount during load
  }, [manifest, loader, baseUrl]);
  useFrame(() => { if (app) for (const [k, v] of Object.entries(inputs.current)) app.drive(k, v); });
  return app && <primitive object={app.root} />;
}
