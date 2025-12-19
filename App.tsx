/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useRef, Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useMediaPipe } from './hooks/useMediaPipe';
import TarotScene from './components/GameScene'; 
import WebcamPreview from './components/WebcamPreview';

type ControlMode = 'gesture' | 'mouse';

const App: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { isCameraReady, gesturesRef, lastResultsRef, error } = useMediaPipe(videoRef);
  const [controlMode] = useState<ControlMode>('gesture');

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden font-serif">
      <video 
        ref={videoRef} 
        className="absolute opacity-0 pointer-events-none"
        playsInline
        muted
        autoPlay
        style={{ width: '640px', height: '480px' }}
      />

      <Canvas shadows dpr={[1, 2]}>
          <Suspense fallback={
            <Html center>
                <div className="text-amber-500 font-serif text-xl tracking-widest animate-pulse">
                    Summoning Arcana...
                </div>
            </Html>
          }>
            <TarotScene gesturesRef={gesturesRef} controlMode={controlMode} />
          </Suspense>
      </Canvas>

      {controlMode === 'gesture' && (
        <WebcamPreview 
            videoRef={videoRef} 
            resultsRef={lastResultsRef} 
            isCameraReady={isCameraReady} 
        />
      )}

      <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-8 z-10">
          
          <div className="flex justify-between items-start w-full pointer-events-auto">
              {/* Button Removed per request */}
          </div>

          <div className="absolute bottom-8 left-0 right-0 flex justify-center items-end">
              {!isCameraReady && controlMode === 'gesture' && (
                 <div className="bg-black/80 text-amber-100 px-6 py-4 rounded-full border border-amber-500/30 backdrop-blur flex items-center gap-3 animate-pulse">
                     <span className="w-3 h-3 bg-amber-500 rounded-full"></span>
                     Initializing Vision Oracle...
                 </div>
              )}
          </div>

          {error && controlMode === 'gesture' && (
             <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-red-900/80 text-white p-6 rounded-xl border border-red-500 z-50">
                 <p>{error}</p>
                 <p className="text-sm mt-2 text-white/70">Ensure camera permissions are allowed.</p>
             </div>
          )}
      </div>
    </div>
  );
};

export default App;