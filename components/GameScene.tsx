/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useRef, useState, useMemo, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, PerspectiveCamera, Stars, Sparkles, ContactShadows, Html } from '@react-three/drei';
import * as THREE from 'three';
import { HandGestures, TAROT_COLORS } from '../types';
import { CAROUSEL_RADIUS } from '../constants';
import TarotCard from './TarotCard';
import { useTarotDeck } from '../hooks/useTarotDeck';

interface TarotSceneProps {
  gesturesRef: React.MutableRefObject<HandGestures>;
  controlMode: 'gesture' | 'mouse';
}

const TarotScene: React.FC<TarotSceneProps> = ({ gesturesRef, controlMode }) => {
  const [rotationOffset, setRotationOffset] = useState(0);
  const [rotationSpeed, setRotationSpeed] = useState(0);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  
  const { deck, updateCard } = useTarotDeck();
  const { camera, raycaster, gl } = useThree();
  const cursorMeshRef = useRef<THREE.Mesh>(null);
  const carouselRef = useRef<THREE.Group>(null);

  const mouseState = useRef({
      isDown: false,
      startX: 0,
      lastX: 0,
      hasDragged: false,
      targetZoom: 6,
  });

  useEffect(() => {
    if (controlMode !== 'mouse') {
        if (gl.domElement) gl.domElement.style.cursor = 'auto';
        return;
    }

    const canvas = gl.domElement;
    canvas.style.cursor = 'grab';

    const onDown = (e: PointerEvent) => {
        mouseState.current.isDown = true;
        mouseState.current.startX = e.clientX;
        mouseState.current.lastX = e.clientX;
        mouseState.current.hasDragged = false;
        canvas.style.cursor = 'grabbing';
    };

    const onMove = (e: PointerEvent) => {
        if (!mouseState.current.isDown) return;
        const deltaX = e.clientX - mouseState.current.lastX;
        mouseState.current.lastX = e.clientX;
        setRotationOffset(prev => prev + deltaX * 0.005);
        if (Math.abs(e.clientX - mouseState.current.startX) > 5) {
            mouseState.current.hasDragged = true;
        }
    };

    const onUp = (e: PointerEvent) => {
        mouseState.current.isDown = false;
        canvas.style.cursor = 'grab';
    };

    const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const newZoom = THREE.MathUtils.clamp(mouseState.current.targetZoom + e.deltaY * 0.005, 2, 12);
        mouseState.current.targetZoom = newZoom;
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    
    return () => {
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('wheel', onWheel);
        canvas.style.cursor = 'auto';
    };
  }, [controlMode, gl]);

  useFrame((state, delta) => {
    if (controlMode === 'gesture') {
        const gestures = gesturesRef.current;
        
        if (cursorMeshRef.current) {
            if (gestures.isHovering) {
                cursorMeshRef.current.visible = true;
                const vector = new THREE.Vector3(gestures.cursor.x, gestures.cursor.y, 0.5);
                vector.unproject(camera);
                const dir = vector.sub(camera.position).normalize();
                const distance = -camera.position.z / dir.z + 2; 
                const pos = camera.position.clone().add(dir.multiplyScalar(distance));
                cursorMeshRef.current.position.lerp(pos, 0.2);
                
                const mat = cursorMeshRef.current.material as THREE.MeshBasicMaterial;
                if (gestures.gesture === 'PINCH') mat.color.set('#ef4444');
                else if (gestures.gesture === 'FIST') mat.color.set('#3b82f6');
                else if (gestures.gesture === 'OPEN') mat.color.set('#10b981');
                else mat.color.set('#fbbf24');
                
            } else {
                cursorMeshRef.current.visible = false;
            }
        }

        if (activeCardId === null) {
            if (gestures.gesture === 'OPEN') {
                const rx = gestures.cursor.x;
                const SPEED_FACTOR = 0.02;
                if (rx < -0.2) setRotationSpeed(-SPEED_FACTOR * Math.abs(rx * 2));
                else if (rx > 0.2) setRotationSpeed(SPEED_FACTOR * Math.abs(rx * 2));
                else setRotationSpeed(0);
            } else if (gestures.gesture === 'POINT') {
                setRotationSpeed(prev => prev * 0.9);
            } else if (gestures.gesture === 'IDLE') {
                setRotationSpeed(0.002);
            }

            if (Math.abs(rotationSpeed) > 0.0001) {
                setRotationOffset(prev => prev + rotationSpeed);
            }

            if (gestures.gesture === 'PINCH' && carouselRef.current) {
                raycaster.setFromCamera(new THREE.Vector2(gestures.cursor.x, gestures.cursor.y), camera);
                const intersects = raycaster.intersectObjects(carouselRef.current.children, true);
                if (intersects.length > 0) {
                     let obj = intersects[0].object;
                     while(obj.parent && obj.parent !== carouselRef.current) {
                         obj = obj.parent;
                     }
                     const index = carouselRef.current.children.indexOf(obj);
                     if (index !== -1 && deck[index]) {
                         setActiveCardId(deck[index].id);
                         setIsLocked(false);
                     }
                }
            }

            // PALM DEPTH ZOOMING
            // Map handScale (typically 0.1 to 0.45) to camera Z position
            if (gestures.isHovering) {
                const targetZ = THREE.MathUtils.mapLinear(
                    THREE.MathUtils.clamp(gestures.handScale, 0.1, 0.45),
                    0.1, 0.45,
                    10, 2.5
                );
                camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, 0.1);
            } else {
                camera.position.z = THREE.MathUtils.lerp(camera.position.z, 7, 0.05);
            }

        } else {
            // --- ACTIVE / INSPECTION MODE ---
            if (!isLocked && gestures.gesture === 'FIST') {
                setIsLocked(true);
            }
            if (!isLocked && gestures.gesture === 'OPEN') {
                 setActiveCardId(null);
            }
            // Zoom logic for inspection mode also respects hand depth
            const cameraBaseZ = isLocked ? 4.0 : 4.5;
            const zoomOffset = THREE.MathUtils.mapLinear(
                THREE.MathUtils.clamp(gestures.handScale, 0.1, 0.45),
                0.1, 0.45,
                1.5, -1.0
            );
            camera.position.z = THREE.MathUtils.lerp(camera.position.z, cameraBaseZ + zoomOffset, 0.05);
        }
    } 
    else {
        if (cursorMeshRef.current) cursorMeshRef.current.visible = false;
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, mouseState.current.targetZoom, 0.1);
    }
  });

  const cardElements = useMemo(() => {
    const totalCards = deck.length;
    return deck.map((card, index) => {
        if (activeCardId !== null && activeCardId !== card.id) {
            return null;
        }

        const anglePerCard = (Math.PI * 2) / totalCards;
        const baseAngle = index * anglePerCard;
        const currentAngle = baseAngle + rotationOffset;

        const x = Math.sin(currentAngle) * CAROUSEL_RADIUS;
        const z = Math.cos(currentAngle) * CAROUSEL_RADIUS - CAROUSEL_RADIUS;
        const rotY = currentAngle;

        const normalizedAngle = Math.atan2(Math.sin(currentAngle), Math.cos(currentAngle));
        const isCentered = Math.abs(normalizedAngle) < 0.2;

        return (
           <TarotCard
              key={card.id}
              data={card}
              position={[x, 0, z]}
              rotation={[0, rotY, 0]}
              isOpen={activeCardId === card.id}
              isHovered={isCentered && activeCardId === null}
              onUpdate={updateCard}
              onClick={() => {
                  if (controlMode === 'mouse') {
                      if (mouseState.current.hasDragged) return;
                      if (activeCardId === card.id) {
                          if (!isLocked) setIsLocked(true);
                      } else {
                          setActiveCardId(card.id);
                          setIsLocked(false);
                          mouseState.current.targetZoom = 4.5;
                      }
                  } 
                  else {
                      if (activeCardId === card.id) {
                         if (isLocked) { setActiveCardId(null); setIsLocked(false); }
                         else setIsLocked(true);
                      } else {
                          setActiveCardId(card.id);
                          setIsLocked(false);
                      }
                  }
              }}
           />
        );
    });
  }, [rotationOffset, activeCardId, isLocked, deck, updateCard, controlMode]);

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0, 6]} fov={50} />
      <color attach="background" args={['#000000']} />
      <fog attach="fog" args={['#000000', 5, 20]} />
      <Stars radius={50} depth={50} count={3000} factor={4} saturation={0} fade speed={1} />
      <Sparkles count={150} scale={12} size={3} speed={0.2} opacity={0.5} color={TAROT_COLORS.gold} />
      <Environment resolution={512}>
        <group rotation={[-Math.PI / 2, 0, 0]}>
            <mesh position={[0, 0, 10]} scale={10}>
                <circleGeometry />
                <meshBasicMaterial color={TAROT_COLORS.gold} toneMapped={false} transparent opacity={0.5} />
            </mesh>
            <mesh position={[-10, 5, 2]} scale={4}>
                <circleGeometry />
                <meshBasicMaterial color="#fbbf24" toneMapped={false} />
            </mesh>
            <mesh position={[10, 5, 2]} scale={4}>
                <circleGeometry />
                <meshBasicMaterial color="#d97706" toneMapped={false} />
            </mesh>
        </group>
      </Environment>
      <ambientLight intensity={0.5} />
      <pointLight position={[10, 10, 10]} intensity={2} color="#fbbf24" />
      <pointLight position={[-10, 5, 10]} intensity={2} color="#f59e0b" />
      <spotLight position={[0, 10, 0]} angle={0.5} penumbra={1} intensity={1} castShadow />
      <group ref={carouselRef} position={[0, -0.5, -2]}>
         {cardElements}
      </group>
      <mesh ref={cursorMeshRef} visible={false} renderOrder={999}>
          <ringGeometry args={[0.05, 0.08, 32]} />
          <meshBasicMaterial transparent opacity={0.8} depthTest={false} />
      </mesh>
      <ContactShadows opacity={0.6} scale={20} blur={2} far={4} color="#000" />
      {activeCardId && (
          <Html fullscreen style={{ pointerEvents: 'none', zIndex: 50 }}>
              <div className="w-full h-full p-6 md:p-10 flex justify-end items-start">
                  <button 
                      onClick={() => {
                          setActiveCardId(null);
                          setIsLocked(false);
                      }}
                      className="pointer-events-auto bg-black/40 hover:bg-amber-900/40 text-amber-500 border border-amber-500/50 rounded-full p-3 backdrop-blur-md transition-all shadow-[0_0_15px_rgba(245,158,11,0.3)] group cursor-pointer"
                      title="Return to Deck"
                  >
                      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6 group-hover:scale-110 transition-transform">
                          <path d="M18 6 6 18"/>
                          <path d="m6 6 12 12"/>
                      </svg>
                  </button>
              </div>
          </Html>
      )}
    </>
  );
};

export default TarotScene;