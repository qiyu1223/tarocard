/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { TarotCardData } from "./types";

// Radius increased to 4.5 to provide spacing between the 9 cards
export const CAROUSEL_RADIUS = 4.5; 
export const CARD_WIDTH = 2;
export const CARD_HEIGHT = 3.2;

export const TAROT_DECK: TarotCardData[] = [
  { id: '0', name: 'The Fool', imageColor: '#a855f7', description: 'New beginnings, innocence, spontaneity.' },
  { id: '1', name: 'The Magician', imageColor: '#ef4444', description: 'Manifestation, resourcefulness, power.' },
  { id: '2', name: 'High Priestess', imageColor: '#3b82f6', description: 'Intuition, sacred knowledge, divine feminine.' },
  { id: '3', name: 'The Empress', imageColor: '#10b981', description: 'Femininity, beauty, nature, nurturing.' },
  { id: '4', name: 'The Emperor', imageColor: '#b91c1c', description: 'Authority, establishment, structure.' },
  { id: '5', name: 'The Hierophant', imageColor: '#f59e0b', description: 'Spiritual wisdom, religious beliefs, conformity.' },
  { id: '6', name: 'The Lovers', imageColor: '#ec4899', description: 'Love, harmony, relationships, choices.' },
  { id: '7', name: 'The Chariot', imageColor: '#6366f1', description: 'Control, willpower, success, action.' },
  { id: '8', name: 'Strength', imageColor: '#f97316', description: 'Strength, courage, persuasion, influence.' },
];

// --- Legacy Rhythm Game Constants ---
export const LANE_X_POSITIONS = [-1, 0, 1];
export const LAYER_Y_POSITIONS = [0.5, 1.5];
export const NOTE_SIZE = 0.5;