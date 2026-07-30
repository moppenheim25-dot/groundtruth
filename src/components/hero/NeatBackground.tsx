import { useEffect, useRef } from 'react';

/**
 * Animated WebGL gradient background (@firecms/neat), dynamically imported so it
 * never blocks first paint. Shared by the hero and the game-page header.
 * Config is the tuned preset (plane shape); scroll drives yOffset for parallax.
 */
const CONFIG = {
  colors: [
    { color: '#ED3706', enabled: true },
    { color: '#FF6700', enabled: true },
    { color: '#FCFC08', enabled: true },
    { color: '#8B6AE6', enabled: true },
    { color: '#0F0635', enabled: true },
    { color: '#FBFF00', enabled: false },
  ],
  speed: 3.5,
  horizontalPressure: 4,
  verticalPressure: 5,
  waveFrequencyX: 3,
  waveFrequencyY: 3,
  waveAmplitude: 7,
  shadows: 5,
  highlights: 6,
  colorBrightness: 0.65,
  colorSaturation: 4,
  wireframe: false,
  colorBlending: 5,
  backgroundColor: '#F3EAEA',
  backgroundAlpha: 1,
  grainScale: 0,
  grainSparsity: 0,
  grainIntensity: 0,
  grainSpeed: 0,
  resolution: 1,
  yOffset: 0,
  yOffsetWaveMultiplier: 20,
  yOffsetColorMultiplier: 7.1,
  yOffsetFlowMultiplier: 6.8,
  flowDistortionA: 1.8,
  flowDistortionB: 2.2,
  flowScale: 2,
  flowEase: 0.35,
  flowEnabled: true,
  enableProceduralTexture: false,
  transparentTextureVoid: false,
  textureVoidLikelihood: 0.29,
  textureVoidWidthMin: 120,
  textureVoidWidthMax: 420,
  textureBandDensity: 2.9,
  textureColorBlending: 0.06,
  textureSeed: 536,
  textureEase: 0.93,
  proceduralBackgroundColor: '#775454',
  textureShapeTriangles: 20,
  textureShapeCircles: 15,
  textureShapeBars: 15,
  textureShapeSquiggles: 10,
  domainWarpEnabled: true,
  domainWarpIntensity: 0.8,
  domainWarpScale: 4,
  vignetteIntensity: 0.35,
  vignetteRadius: 0.3,
  fresnelEnabled: true,
  fresnelPower: 2,
  fresnelIntensity: 1.8,
  fresnelColor: '#FF3F00',
  iridescenceEnabled: false,
  iridescenceIntensity: 0.5,
  iridescenceSpeed: 1,
  bloomIntensity: 0,
  bloomThreshold: 0.6,
  chromaticAberration: 4.5,
  shapeType: 'plane',
  shapeRotationX: 0.26,
  shapeRotationY: -0.5,
  shapeRotationZ: 0,
  shapeAutoRotateSpeedX: 0,
  shapeAutoRotateSpeedY: 0,
  sphereRadius: 15,
  torusRadius: 23,
  torusTube: 14.8,
  cylinderRadius: 10,
  cylinderHeight: 40,
  planeBend: 0,
  planeTwist: 0,
  silhouetteFade: 0.64,
  cylinderFade: 0.08,
  ribbonFade: 0.05,
  flatShading: false,
  cameraLock: false,
  cameraX: 2,
  cameraY: 0,
  cameraZ: 0,
  cameraRotationX: -0.098,
  cameraRotationY: -3.752,
  cameraRotationZ: 0,
  cameraZoom: 3.05,
};

interface NeatInstance {
  destroy(): void;
  yOffset: number;
}
type NeatCtor = new (opts: { ref: HTMLCanvasElement } & Record<string, unknown>) => NeatInstance;

export function NeatBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let instance: NeatInstance | null = null;
    let cancelled = false;
    let onScroll: (() => void) | null = null;

    void (async () => {
      try {
        const mod = await import('@firecms/neat');
        if (cancelled || !canvasRef.current) return;
        const NeatGradient = mod.NeatGradient as unknown as NeatCtor;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        instance = new NeatGradient({
          ref: canvasRef.current,
          ...CONFIG,
          speed: reduced ? 0 : CONFIG.speed,
        });
        if (!reduced) {
          onScroll = () => {
            if (instance) instance.yOffset = window.scrollY;
          };
          window.addEventListener('scroll', onScroll, { passive: true });
        }
      } catch {
        /* gradient failed to load — the cream fallback background covers it */
      }
    })();

    return () => {
      cancelled = true;
      if (onScroll) window.removeEventListener('scroll', onScroll);
      instance?.destroy();
    };
  }, []);

  return <canvas ref={canvasRef} className="hero-neat" aria-hidden="true" />;
}
