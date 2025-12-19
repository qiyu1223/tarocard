/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import React, { useEffect, useRef, useState } from 'react';
import { HandLandmarker, FilesetResolver, HandLandmarkerResult } from '@mediapipe/tasks-vision';
import { HandGestures, GestureType } from '../types';

export const useMediaPipe = (videoRef: React.RefObject<HTMLVideoElement | null>) => {
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const gesturesRef = useRef<HandGestures>({
    gesture: 'IDLE',
    isPinching: false,
    isHovering: false,
    cursor: { x: 0, y: 0 },
    pinchDelta: { x: 0, y: 0 },
    pinchDistance: 0.1,
    handScale: 0.2
  });

  const lastPinchPos = useRef<{x: number, y: number} | null>(null);
  const landmarkerRef = useRef<HandLandmarker | null>(null);
  const requestRef = useRef<number>(0);
  const lastResultsRef = useRef<HandLandmarkerResult | null>(null);

  useEffect(() => {
    let isActive = true;

    const setupMediaPipe = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.9/wasm"
        );
        
        if (!isActive) return;

        let landmarker: HandLandmarker;
        try {
            landmarker = await HandLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
                delegate: "GPU"
              },
              runningMode: "VIDEO",
              numHands: 1,
              minHandDetectionConfidence: 0.5,
              minHandPresenceConfidence: 0.5,
              minTrackingConfidence: 0.5
            });
        } catch(gpuError) {
            console.warn("GPU Delegate failed, falling back to CPU", gpuError);
            if (!isActive) return;
            landmarker = await HandLandmarker.createFromOptions(vision, {
                baseOptions: {
                  modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
                  delegate: "CPU"
                },
                runningMode: "VIDEO",
                numHands: 1,
                minHandDetectionConfidence: 0.5,
                minHandPresenceConfidence: 0.5,
                minTrackingConfidence: 0.5
            });
        }

        if (!isActive) {
             landmarker.close();
             return;
        }

        landmarkerRef.current = landmarker;
        startCamera();
      } catch (err: any) {
        console.error("Error initializing MediaPipe:", err);
        setError(`Failed to load hand tracking: ${err.message}`);
      }
    };

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 }
          }
        });

        if (videoRef.current && isActive) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadeddata = () => {
             if (isActive) {
                 setIsCameraReady(true);
                 predictWebcam();
             }
          };
        }
      } catch (err) {
        console.error("Camera Error:", err);
        setError("Could not access camera. Please allow camera permissions.");
      }
    };

    const predictWebcam = () => {
        if (!isActive) return;
        if (!videoRef.current || !landmarkerRef.current) {
            requestRef.current = requestAnimationFrame(predictWebcam);
            return;
        }

        const video = videoRef.current;
        if (video.videoWidth > 0 && video.videoHeight > 0) {
             let startTimeMs = performance.now();
             try {
                 const results = landmarkerRef.current.detectForVideo(video, startTimeMs);
                 lastResultsRef.current = results;
                 processGestures(results);
             } catch (e) {
                 console.warn("Detection failed", e);
             }
        }
        requestRef.current = requestAnimationFrame(predictWebcam);
    };

    const detectGestureState = (landmarks: any[]): GestureType => {
        const thumbTip = landmarks[4];
        const indexTip = landmarks[8];
        const midTip = landmarks[12];
        const ringTip = landmarks[16];
        const pinkyTip = landmarks[20];
        const wrist = landmarks[0];

        const pinchDist = Math.sqrt(
            Math.pow(thumbTip.x - indexTip.x, 2) + 
            Math.pow(thumbTip.y - indexTip.y, 2)
        );
        if (pinchDist < 0.05) return 'PINCH';

        const distToWrist = (point: any) => Math.sqrt(
            Math.pow(point.x - wrist.x, 2) + Math.pow(point.y - wrist.y, 2)
        );

        const indexDist = distToWrist(indexTip);
        const midDist = distToWrist(midTip);
        const ringDist = distToWrist(ringTip);
        const pinkyDist = distToWrist(pinkyTip);

        const CURL_THRESHOLD = 0.35;
        const EXTEND_THRESHOLD = 0.4;

        const isFist = midDist < CURL_THRESHOLD && ringDist < CURL_THRESHOLD && pinkyDist < CURL_THRESHOLD && indexDist < CURL_THRESHOLD;
        if (isFist) return 'FIST';

        const isPoint = indexDist > EXTEND_THRESHOLD && midDist < CURL_THRESHOLD && ringDist < CURL_THRESHOLD && pinkyDist < CURL_THRESHOLD;
        if (isPoint) return 'POINT';

        const isOpen = indexDist > 0.3 && midDist > 0.3 && ringDist > 0.3 && pinkyDist > 0.3;
        if (isOpen) return 'OPEN';

        return 'IDLE';
    };

    const processGestures = (results: HandLandmarkerResult) => {
        const g = gesturesRef.current;
        g.pinchDelta = { x: 0, y: 0 };

        if (results.landmarks && results.landmarks.length > 0) {
            const landmarks = results.landmarks[0];
            
            const indexTip = landmarks[8];
            const thumbTip = landmarks[4];
            const wrist = landmarks[0];
            const middleBase = landmarks[9];
            
            g.cursor.x = (1 - indexTip.x) * 2 - 1; 
            g.cursor.y = -(indexTip.y * 2 - 1); 

            // Calculate hand scale for depth-based zooming
            // Using distance between wrist and middle finger knuckle as a stable metric
            const scale = Math.sqrt(
                Math.pow(wrist.x - middleBase.x, 2) + 
                Math.pow(wrist.y - middleBase.y, 2)
            );
            g.handScale = scale;

            g.gesture = detectGestureState(landmarks);

            const dx = indexTip.x - thumbTip.x;
            const dy = indexTip.y - thumbTip.y;
            const distance = Math.sqrt(dx*dx + dy*dy);
            g.pinchDistance = distance;
            const wasPinching = g.isPinching;
            g.isPinching = g.gesture === 'PINCH';

            if (g.isPinching) {
                if (!wasPinching) {
                    lastPinchPos.current = { x: g.cursor.x, y: g.cursor.y };
                } else if (lastPinchPos.current) {
                    g.pinchDelta.x = g.cursor.x - lastPinchPos.current.x;
                    g.pinchDelta.y = g.cursor.y - lastPinchPos.current.y;
                    lastPinchPos.current = { x: g.cursor.x, y: g.cursor.y };
                }
            } else {
                lastPinchPos.current = null;
            }

            g.isHovering = true;
        } else {
            g.isHovering = false;
            g.isPinching = false;
            g.gesture = 'IDLE';
        }
    };

    setupMediaPipe();

    return () => {
      isActive = false;
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      if (landmarkerRef.current) landmarkerRef.current.close();
      if (videoRef.current && videoRef.current.srcObject) {
          const stream = videoRef.current.srcObject as MediaStream;
          stream.getTracks().forEach(t => t.stop());
      }
    };
  }, [videoRef]);

  return { isCameraReady, gesturesRef, lastResultsRef, error };
};