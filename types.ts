/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { ThreeElements } from '@react-three/fiber';

declare global {
  namespace JSX {
    interface IntrinsicElements extends ThreeElements {
      [elemName: string]: any;
    }
  }
}

export interface TarotCardData {
  id: string;
  name: string;
  imageColor: string;
  description: string;
  imageBase64?: string;
}

export type GestureType = 'IDLE' | 'OPEN' | 'PINCH' | 'FIST' | 'POINT';

export interface HandGestures {
  gesture: GestureType;
  isPinching: boolean;
  isHovering: boolean;
  cursor: { x: number, y: number };
  pinchDelta: { x: number, y: number };
  pinchDistance: number;
  handScale: number; // Added to track depth (0.1 to 0.5 typical)
}

export const TAROT_COLORS = {
  accent: '#f59e0b',
  text: '#ffffff',
  cardBack: '#1e1b4b',
  cardFront: '#fef3c7',
  gold: '#FFD700',
};

export type HandType = 'left' | 'right';

export interface NoteData {
  type: HandType;
  lineIndex: number;
  lineLayer: number;
  missed?: boolean;
  hit?: boolean;
  hitTime?: number;
}

export const COLORS = {
  left: '#ef4444',
  right: '#3b82f6',
};