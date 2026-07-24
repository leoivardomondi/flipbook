import React, { useRef, useMemo, useState, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Environment, Float, ContactShadows, useTexture } from '@react-three/drei';
import * as THREE from 'three';

const ResponsiveCamera = ({ isMobile }: { isMobile: boolean }) => {
  const { viewport } = useThree();
  const aspect = viewport.width / viewport.height;
  
  return (
    <PerspectiveCamera 
      makeDefault 
      position={[0, 0, isMobile ? (aspect < 1 ? 4 / aspect * 0.6 : 4) : 3]} 
      fov={45} 
    />
  );
};

interface PageProps {
  number: number;
  textureUrl: string;
  isFlipped: boolean;
  totalPageCount: number;
  zIndex: number;
  isLandscape: boolean;
  currentPage: number;
  isMobile: boolean;
}

const Page = ({ number, textureUrl, isFlipped, totalPageCount, zIndex, isLandscape, currentPage, isMobile }: PageProps) => {
  const meshRef = useRef<THREE.Group>(null);
  const texture = useTexture(textureUrl);
  
  // Target rotation: 0 if not flipped, -Math.PI if flipped
  // In landscape mode, we might want to offset them
  const targetRotation = isFlipped ? -Math.PI : 0;
  
  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y = THREE.MathUtils.lerp(
        meshRef.current.rotation.y,
        targetRotation,
        0.08
      );
    }
  });

  // Optimization: only render the current page and its immediate neighbors
  const isVisible = Math.abs(number - currentPage) <= 1;
  
  if (!isVisible && isMobile) return null;

  return (
    <group ref={meshRef} position={[0, 0, zIndex * 0.005]}>
      {/* Front of the page */}
      <mesh position={[0.5, 0, 0.001]} castShadow receiveShadow>
        <planeGeometry args={[1, 1.414]} />
        <meshStandardMaterial 
          map={texture} 
          side={THREE.FrontSide} 
          roughness={0.3}
          metalness={0.1}
        />
      </mesh>
      
      {/* Back of the page */}
      <mesh position={[0.5, 0, -0.001]} rotation={[0, Math.PI, 0]} castShadow receiveShadow>
        <planeGeometry args={[1, 1.414]} />
        <meshStandardMaterial 
          color="#ffffff" 
          side={THREE.FrontSide}
          roughness={0.5}
        />
      </mesh>
      
      {/* Edge/Thickness */}
      <mesh position={[1, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.002, 1.414]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
    </group>
  );
};

interface WebGLFlipbookProps {
  pages: { dataUrl: string }[];
  currentPage: number;
  onFlip?: (pageIndex: number) => void;
}

export const WebGLFlipbook = ({ pages, currentPage, onFlip }: WebGLFlipbookProps) => {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="w-full h-full min-h-[600px] sm:min-h-[500px] relative bg-slate-50 rounded-3xl overflow-hidden">
      <Canvas shadows dpr={[1, 2]}>
        <ResponsiveCamera isMobile={isMobile} />
        <ambientLight intensity={0.7} />
        <pointLight position={[5, 5, 5]} intensity={1} castShadow />
        <spotLight position={[-5, 5, 5]} angle={0.15} penumbra={1} intensity={1} castShadow />
        
        <Environment preset="studio" />
        
        <Float speed={1} rotationIntensity={0.1} floatIntensity={0.2}>
          <group position={[isMobile ? -0.5 : -0.5, 0, 0]}>
            {/* Spine */}
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.05, 1.42, 0.1]} />
              <meshStandardMaterial color="#1e293b" roughness={0.2} />
            </mesh>

            {pages.map((page, index) => (
              <Page 
                key={index}
                number={index}
                textureUrl={page.dataUrl}
                isFlipped={index < currentPage}
                totalPageCount={pages.length}
                zIndex={pages.length - index}
                isLandscape={!isMobile}
                currentPage={currentPage}
                isMobile={isMobile}
              />
            ))}
          </group>
        </Float>
        
        <ContactShadows 
          position={[0, -1.2, 0]} 
          opacity={0.3} 
          scale={10} 
          blur={2.5} 
          far={4} 
        />
        
        <OrbitControls 
          enablePan={false} 
          minPolarAngle={Math.PI / 3} 
          maxPolarAngle={Math.PI / 1.5}
          minDistance={1.5}
          maxDistance={4}
          makeDefault
        />
      </Canvas>
      
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur px-4 py-2 rounded-full shadow-lg border border-slate-200 text-xs font-bold text-slate-600">
        {currentPage + 1} / {pages.length}
      </div>
    </div>
  );
};
