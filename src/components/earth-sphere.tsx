'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SimplexNoise } from 'three/examples/jsm/math/SimplexNoise.js';

// Easing functions
const easeOutBounce = (x: number) => {
  const n1 = 7.5625;
  const d1 = 2.75;

  if (x < 1 / d1) {
    return n1 * x * x;
  } else if (x < 2 / d1) {
    return n1 * (x -= 1.5 / d1) * x + 0.75;
  } else if (x < 2.5 / d1) {
    return n1 * (x -= 2.25 / d1) * x + 0.9375;
  } else {
    return n1 * (x -= 2.625 / d1) * x + 0.984375;
  }
};

const easeInOutBounce = (x: number) => {
  return x < 0.5
    ? (1 - easeOutBounce(1 - 2 * x)) / 2
    : (1 + easeOutBounce(2 * x - 1)) / 2;
};

const easeInBounce = (x: number) => {
  return 1 - easeOutBounce(1 - x);
};

const easeInOutElastic = (x: number) => {
  const c5 = (2 * Math.PI) / 4.5;

  return x === 0
    ? 0
    : x === 1
    ? 1
    : x < 0.5
    ? -(Math.pow(2, 20 * x - 10) * Math.sin((20 * x - 11.125) * c5)) / 2
    : (Math.pow(2, -20 * x + 10) * Math.sin((20 * x - 11.125) * c5)) / 2 + 1;
};

const easeInElastic = (x: number) => {
  const c4 = (2 * Math.PI) / 3;

  return x === 0
    ? 0
    : x === 1
    ? 1
    : -Math.pow(2, 10 * x - 10) * Math.sin((x * 10 - 10.75) * c4);
};

const easeOutElastic = (x: number) => {
  const c4 = (2 * Math.PI) / 3;

  return x === 0
    ? 0
    : x === 1
    ? 1
    : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
};

const linear = (x: number) => x;

const easeInOutSine = (x: number) => {
  return -(Math.cos(Math.PI * x) - 1) / 2;
};

const easeInOutCirc = (x: number) => {
  return x < 0.5
    ? (1 - Math.sqrt(1 - Math.pow(2 * x, 2))) / 2
    : (Math.sqrt(1 - Math.pow(-2 * x + 2, 2)) + 1) / 2;
};

const quad = (x: number) => x ** 2;

interface EarthSphereParams {
  pointCount: number;
  noiseZoom: number;
  noiseAmp: number;
  easingMethod: (x: number) => number;
  maxColour: THREE.Color;
  minColour: THREE.Color;
  autoRotate: boolean;
  autoProgress: boolean;
  progressionRate: number;
}

interface EarthSphereProps {
  className?: string;
}

export default function EarthSphere({ className = '' }: EarthSphereProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | undefined>(undefined);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const pointCloudRef = useRef<THREE.Points | null>(null);
  const pointsGeometryRef = useRef<THREE.BufferGeometry | null>(null);
  const simplexRef = useRef<SimplexNoise | null>(null);
  const tRef = useRef<number>(0);

  const paramsRef = useRef<EarthSphereParams>({
    pointCount: 50000,
    noiseZoom: 2,
    noiseAmp: 0.5,
    easingMethod: easeInOutBounce,
    maxColour: new THREE.Color(0xff0000),
    minColour: new THREE.Color(0x0000ff),
    autoRotate: true,
    autoProgress: true,
    progressionRate: 0.005
  });

  const generateColouredPointsOnSphere = (
    numPoints: number, 
    minColour: THREE.Color, 
    maxColour: THREE.Color, 
    noiseZoom: number, 
    noiseAmp: number, 
    radius: number, 
    t: number = 0
  ) => {
    const positions: number[] = [];
    const colours: number[] = [];
    
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < numPoints; i++) {
      const y = 1 - (i / (numPoints - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = i * goldenAngle;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;

      const noiseVal = simplexRef.current!.noise4d(x * noiseZoom, y * noiseZoom, z * noiseZoom, t);
      const easedNoiseVal = paramsRef.current.easingMethod(0.5 * (noiseVal + 1));
      const noiseRadius = radius + easedNoiseVal * noiseAmp;

      const noiseToCol = maxColour.clone().lerp(minColour, easedNoiseVal);
      
      positions.push(x * noiseRadius);
      positions.push(y * noiseRadius);
      positions.push(z * noiseRadius);
      colours.push(noiseToCol.r);
      colours.push(noiseToCol.g);
      colours.push(noiseToCol.b);
    }

    const positionsArr = new Float32Array(positions);
    const coloursArr = new Float32Array(colours);
    return { positionsArr, coloursArr };
  };

  const updateSphere = (pointsGeometry: THREE.BufferGeometry, t: number = 0) => {
    const newPointsData = generateColouredPointsOnSphere(
      paramsRef.current.pointCount,
      paramsRef.current.minColour,
      paramsRef.current.maxColour,
      paramsRef.current.noiseZoom,
      paramsRef.current.noiseAmp,
      5,
      t
    );
    
    const positionAttribute = pointsGeometry.getAttribute('position');
    const colorAttribute = pointsGeometry.getAttribute('color');
    
    positionAttribute.array.set(newPointsData.positionsArr);
    colorAttribute.array.set(newPointsData.coloursArr);
    
    positionAttribute.needsUpdate = true;
    colorAttribute.needsUpdate = true;
  };

  useEffect(() => {
    if (!canvasRef.current) return;

    // Initialize Three.js
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    camera.position.z = 10;
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ 
      canvas: canvasRef.current, 
      antialias: true, 
      preserveDrawingBuffer: true,
      alpha: true // ✅ Habilita el canal alfa para fondo transparente
    });
    // ✅ ELIMINADO: renderer.setClearColor(0x000000); - Ya no establece color de fondo negro
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.1;
    controls.rotateSpeed = 0.5;
    controlsRef.current = controls;

    simplexRef.current = new SimplexNoise();

    // Create point cloud
    const pointsOnSphere = generateColouredPointsOnSphere(
      paramsRef.current.pointCount,
      paramsRef.current.minColour,
      paramsRef.current.maxColour,
      paramsRef.current.noiseZoom,
      paramsRef.current.noiseAmp,
      5
    );

    const pointsGeometry = new THREE.BufferGeometry();
    pointsGeometry.setAttribute('position', new THREE.BufferAttribute(pointsOnSphere.positionsArr, 3));
    pointsGeometry.setAttribute('color', new THREE.BufferAttribute(pointsOnSphere.coloursArr, 3));
    pointsGeometryRef.current = pointsGeometry;

    const pointsMaterial = new THREE.PointsMaterial({ 
      size: 0.02, 
      sizeAttenuation: true, 
      vertexColors: true 
    });

    const pointCloud = new THREE.Points(pointsGeometry, pointsMaterial);
    scene.add(pointCloud);
    pointCloudRef.current = pointCloud;

    // Handle resize
    const handleResize = () => {
      if (!canvasRef.current || !cameraRef.current || !rendererRef.current) return;
      
      const container = canvasRef.current.parentElement;
      if (!container) return;

      const width = container.clientWidth;
      const height = container.clientHeight;

      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    // Animation loop
    const animate = () => {
      animationRef.current = requestAnimationFrame(animate);

      if (pointCloudRef.current && paramsRef.current.autoRotate) {
        pointCloudRef.current.rotation.y += 0.001;
      }
      
      if (pointsGeometryRef.current && paramsRef.current.autoProgress) {
        tRef.current += paramsRef.current.progressionRate;
        updateSphere(pointsGeometryRef.current, tRef.current);
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      
      // Dispose of Three.js resources
      if (pointsGeometryRef.current) {
        pointsGeometryRef.current.dispose();
      }
      
      if (rendererRef.current) {
        rendererRef.current.dispose();
      }
      
      if (controlsRef.current) {
        controlsRef.current.dispose();
      }
    };
  }, []);

  return (
    <div className={`w-full h-full ${className}`}>
      <canvas 
        ref={canvasRef} 
        className="w-full h-full"
      />
    </div>
  );
}