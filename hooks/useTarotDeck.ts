/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

import { useState, useEffect } from 'react';
import { TarotCardData } from '../types';
import { TAROT_DECK } from '../constants';

const STORAGE_KEY = 'mystic_arcana_deck_data_v1';

export const useTarotDeck = () => {
  const [deck, setDeck] = useState<TarotCardData[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Ensure we have a valid array. 
        // We could also merge with TAROT_DECK to ensure ID consistency, 
        // but for now, we trust the storage if it exists.
        if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed;
        }
      }
    } catch (e) {
      console.warn("Failed to load deck from storage", e);
    }
    // Fallback to default constants
    return TAROT_DECK;
  });

  // Persist to local storage whenever deck changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(deck));
    } catch (e) {
      console.error("Failed to save deck to storage. Storage might be full.", e);
    }
  }, [deck]);

  const updateCard = (id: string, updates: Partial<TarotCardData>) => {
    setDeck(prevDeck => prevDeck.map(card => 
      card.id === id ? { ...card, ...updates } : card
    ));
  };

  return { deck, updateCard };
};