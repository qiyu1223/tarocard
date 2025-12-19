/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useState, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useSpring, animated } from '@react-spring/three';
import { Html } from '@react-three/drei';
import { TarotCardData, TAROT_COLORS } from '../types';
import { CARD_WIDTH, CARD_HEIGHT } from '../constants';

interface TarotCardProps {
  data: TarotCardData;
  position: [number, number, number];
  rotation: [number, number, number];
  isOpen: boolean;
  isHovered: boolean;
  onClick: () => void;
  onUpdate: (id: string, updates: Partial<TarotCardData>) => void;
}

// Helper for Roman Numerals
const toRoman = (num: number): string => {
    if (num === 0) return '0';
    const lookup: { [key: string]: number } = {M:1000,CM:900,D:500,CD:400,C:100,XC:90,L:50,XL:40,X:10,IX:9,V:5,IV:4,I:1};
    let roman = '';
    for ( let i in lookup ) {
      while ( num >= lookup[i] ) {
        roman += i;
        num -= lookup[i];
      }
    }
    return roman;
};

const TarotCard: React.FC<TarotCardProps> = ({ data, position, rotation, isOpen, isHovered, onClick, onUpdate }) => {
  // Local state for EDITING only. Display state comes directly from props.data.
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(data.name);
  const [editDescription, setEditDescription] = useState(data.description);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync edit state when modal opens or data changes externally
  useEffect(() => {
    if (isEditing) {
        setEditName(data.name);
        setEditDescription(data.description);
    }
  }, [isEditing, data.name, data.description]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
              if (event.target?.result) {
                  // Immediately persist image
                  onUpdate(data.id, { imageBase64: event.target.result as string });
              }
          };
          reader.readAsDataURL(file);
      }
  };

  const confirmEdit = () => {
      // Persist text changes
      onUpdate(data.id, { name: editName, description: editDescription });
      setIsEditing(false);
  };

  // Helper to stop event propagation to prevent 3D scene interference (fixes Chinese IME)
  const stopPropagation = (e: React.SyntheticEvent) => e.stopPropagation();
  const inputEvents = {
      onKeyDown: stopPropagation,
      onKeyPress: stopPropagation,
      onKeyUp: stopPropagation,
      onFocus: stopPropagation,
      onClick: stopPropagation,
      onCompositionStart: stopPropagation,
      onCompositionUpdate: stopPropagation,
      onCompositionEnd: stopPropagation,
  };

  // --- Rotation Logic ---
  // To prevent the card from spinning wildly if the carousel has rotated many times,
  // we calculate the target rotation (open state) to be the closest odd multiple of PI relative to the current rotation.
  const currentY = rotation[1];
  // Calculate k to find the closest valid target rotation (Math.PI + k * 2PI)
  const k = Math.round((currentY - Math.PI) / (2 * Math.PI));
  const targetY = Math.PI + k * 2 * Math.PI;

  // Animation spring for flipping and positioning
  const { animRot, animPos, scale } = useSpring({
    animRot: isOpen ? [0, targetY, 0] : rotation, 
    // Position at [0,0,0] when open ensures it fits in the camera view (dist ~4.5-5.0)
    animPos: isOpen ? [0, 0, 0] : position, 
    // Increased scale to 1.3 when open to fill vertical screen space
    scale: isOpen ? 1.3 : (isHovered ? 1.1 : 1), 
    config: { mass: 1, tension: 170, friction: 26 }
  });

  return (
    <animated.group 
      position={animPos as any} 
      rotation={animRot as any} 
      scale={scale}
      onClick={(e) => {
        // If editing, consume click to prevent closing
        if (isEditing) {
            e.stopPropagation();
            return;
        }
        e.stopPropagation();
        onClick();
      }}
    >
      {/* --- Card Body (Gold Border) --- */}
      {/* Acts as the crisp gold border since inner planes are slightly smaller */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[CARD_WIDTH, CARD_HEIGHT, 0.02]} />
        <meshPhysicalMaterial 
            color={TAROT_COLORS.gold} 
            roughness={0.2} 
            metalness={1} 
            clearcoat={0.5}
            clearcoatRoughness={0.1}
            emissive={TAROT_COLORS.gold}
            emissiveIntensity={0.4} // Glows slightly to look like a stroke
            toneMapped={false}
        />
      </mesh>

      {/* --- BACK (Face Down - Plain Black) --- */}
      <group position={[0, 0, 0.011]}>
        <mesh>
          {/* Increased size (decreased margin) to make gold border thinner. 2.0 - 0.04 = 1.96 wide */}
          <planeGeometry args={[CARD_WIDTH - 0.04, CARD_HEIGHT - 0.04]} />
          <meshStandardMaterial color="#000000" roughness={0.9} />
        </mesh>
      </group>

      {/* --- FRONT (Face Up - Image + Text) --- */}
      <group position={[0, 0, -0.011]} rotation={[0, Math.PI, 0]}>
        {/* Background - Pure Black Mesh */}
        <mesh>
          <planeGeometry args={[CARD_WIDTH - 0.04, CARD_HEIGHT - 0.04]} />
          <meshStandardMaterial color="#000000" roughness={0.5} metalness={0.8} />
        </mesh>
        
        {/* Front Content HTML */}
        <Html 
            position={[0, 0, 0.02]} 
            transform 
            scale={0.2} 
            pointerEvents={isOpen ? 'auto' : 'none'}
            zIndexRange={[100, 0]}
            occlude="blending"
        >
           <div 
                className="w-[300px] h-[480px] flex flex-col items-center p-3 select-none bg-black border border-amber-900/30 relative overflow-hidden"
                style={{ backfaceVisibility: 'hidden', transformStyle: 'preserve-3d' }}
           >
             
             {/* 1. ID Circle (Top) */}
             <div className="w-12 h-12 shrink-0 rounded-full border-2 border-amber-500 flex items-center justify-center mt-2 shadow-[0_0_15px_rgba(245,158,11,0.3)] bg-black z-10">
                 <span className="text-xl font-serif text-amber-500 font-bold">
                     {toRoman(parseInt(data.id))}
                 </span>
             </div>

             {/* 2. Image Area (Middle - Flexible Height) */}
             <div className="w-full flex-1 my-3 relative border border-amber-500/20 bg-amber-950/10 rounded flex items-center justify-center group overflow-hidden">
                {data.imageBase64 ? (
                    <img src={data.imageBase64} alt="Card Arcana" className="w-full h-full object-cover" />
                ) : (
                    <div className="text-amber-500/30 flex flex-col items-center gap-1">
                        {/* ImageIcon SVG */}
                        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect width="18" height="18" x="3" y="3" rx="2" ry="2"/>
                            <circle cx="9" cy="9" r="2"/>
                            <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
                        </svg>
                        <span className="text-[10px] uppercase tracking-widest">No Image</span>
                    </div>
                )}

                {/* Upload Button Overlay (Always visible when open) */}
                {isOpen && (
                   <button 
                       onClick={(e) => {
                           e.stopPropagation();
                           fileInputRef.current?.click();
                       }}
                       className="absolute bottom-2 right-2 bg-black/60 hover:bg-amber-600 text-amber-100 p-2 rounded-full border border-amber-500/50 backdrop-blur transition-all pointer-events-auto shadow-[0_0_10px_rgba(245,158,11,0.5)]"
                       title="Upload Image"
                   >
                       {/* Upload SVG */}
                       <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                           <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                           <polyline points="17 8 12 3 7 8"/>
                           <line x1="12" x2="12" y1="3" y2="15"/>
                       </svg>
                   </button>
                )}
                <input 
                    ref={fileInputRef}
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    onChange={handleFileUpload}
                />
             </div>

             {/* 3. Name (From persisted data) */}
             <div className="mb-2 text-center w-full shrink-0">
                <h3 className="text-lg font-bold font-serif text-amber-400 uppercase tracking-widest drop-shadow-md truncate px-2">
                    {data.name}
                </h3>
             </div>

             {/* 4. Keywords Box (Bottom) */}
             <div 
                className={`w-full shrink-0 h-[100px] border border-amber-500/50 bg-amber-950/20 p-3 flex flex-col items-center justify-start transition-all group relative cursor-pointer hover:bg-amber-900/30 hover:border-amber-400`}
                onClick={(e) => {
                    if (isOpen) {
                        e.stopPropagation();
                        setIsEditing(true);
                    }
                }}
             >
                <div className="text-amber-500/60 text-[9px] uppercase tracking-[0.2em] mb-1 font-serif bg-black px-2 -mt-5">
                   Keywords
                </div>
                <p className="text-amber-100 text-center font-serif text-sm leading-snug line-clamp-3 w-full">
                    {data.description}
                </p>
                
                {isOpen && (
                    <div className="absolute bottom-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                         <MousePointerClickIcon size={12} className="text-amber-500" />
                    </div>
                )}
             </div>

           </div>
        </Html>
      </group>

      {/* --- Popup Modal for Text Editing (Topmost) --- */}
      {isEditing && (
        <Html position={[0,0,0]} center zIndexRange={[100000, 100000]}>
            <div 
                className="fixed inset-0 flex items-center justify-center pointer-events-auto w-screen h-screen z-[9999]"
                style={{ width: '100vw', height: '100vh', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }} // Explicit strict positioning
                onClick={(e) => e.stopPropagation()} 
            >
                <div className="fixed inset-0 bg-black/90 backdrop-blur-xl" onClick={() => setIsEditing(false)} />
                
                <div className="relative bg-black border-2 border-amber-500 rounded-lg p-6 w-[90vw] max-w-md shadow-[0_0_100px_rgba(245,158,11,0.3)] flex flex-col gap-4 animate-in fade-in zoom-in duration-200 z-[10000]">
                    
                    <div className="flex justify-between items-center border-b border-amber-500/30 pb-3">
                        {/* Title is now editable */}
                        <input 
                             className="text-amber-500 font-serif text-xl tracking-widest bg-transparent border-b border-transparent focus:border-amber-500 focus:outline-none w-full mr-4 placeholder-amber-500/50 uppercase"
                             value={editName}
                             onChange={(e) => setEditName(e.target.value)}
                             {...inputEvents}
                        />
                        <button onClick={() => setIsEditing(false)} className="text-amber-700 hover:text-amber-400 transition-colors shrink-0">
                            {/* X Icon SVG */}
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M18 6 6 18"/>
                                <path d="m6 6 12 12"/>
                            </svg>
                        </button>
                    </div>

                    <div className="space-y-1">
                        <label className="text-amber-500/60 text-xs uppercase tracking-wider">Keywords / Description</label>
                        <textarea 
                            className="w-full h-48 bg-amber-950/30 text-amber-100 p-4 rounded border border-amber-900/50 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500/50 font-serif resize-none text-lg"
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            {...inputEvents}
                            autoFocus
                        />
                    </div>

                    <button 
                        onClick={confirmEdit}
                        className="bg-amber-600 hover:bg-amber-500 text-black font-bold py-3 rounded uppercase tracking-widest transition-colors flex items-center justify-center gap-2 shadow-lg"
                    >
                        {/* Check Icon SVG */}
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12"/>
                        </svg>
                        Confirm
                    </button>

                </div>
            </div>
        </Html>
      )}

    </animated.group>
  );
};

// Simple Icon component for local usage
const MousePointerClickIcon = ({ size = 16, className = "" }) => (
    <svg 
        xmlns="http://www.w3.org/2000/svg" 
        width={size} 
        height={size} 
        viewBox="0 0 24 24" 
        fill="none" 
        stroke="currentColor" 
        strokeWidth="2" 
        strokeLinecap="round" 
        strokeLinejoin="round"
        className={className}
    >
        <path d="M14 4.1 12 6" />
        <path d="m5.1 8-2.9-.8" />
        <path d="m6 12-1.9 2" />
        <path d="M7.2 2.2 8 5.1" />
        <path d="M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z" />
    </svg>
);

export default TarotCard;