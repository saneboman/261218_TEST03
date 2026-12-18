// Persistent state manager using localStorage

import { WORLD_CONFIG, UNLOCK_RULES } from './config.js';

const STORAGE_KEY = 'gwangju_korean_explorer_v1';

export function createDefaultState() {
  return {
    starsByScenario: {},       // { [scenarioId]: 1|2|3 }
    completedLearningPlaces: [], // placeIds where learning mission was passed
    completedScenarios: [],    // scenarioIds completed
    learnedWords: [],          // wordIds learned
    unlockedPlaceIds: [],      // locked-spot IDs unlocked by star count
    lastPosition: { ...WORLD_CONFIG.defaultStartPos },
    settings: {
      sound: true,
      lowSpec: false,
      mode2D: false
    },
    updatedAt: null
  };
}

export function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const def = createDefaultState();
    return {
      ...def,
      ...parsed,
      lastPosition: {
        ...def.lastPosition,
        ...(parsed.lastPosition || {})
      },
      settings: {
        ...def.settings,
        ...(parsed.settings || {})
      }
    };
  } catch (err) {
    console.warn('localStorage load failed, using default state:', err);
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    state.updatedAt = new Date().toISOString();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('localStorage save failed:', err);
  }
}

export function resetState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.warn('localStorage clear failed:', err);
  }
  return createDefaultState();
}

export function getTotalStars(state) {
  return Object.values(state.starsByScenario || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
}

/**
 * Evaluate unlock rules and return list of newly unlocked place rules.
 */
export function evaluateUnlocks(state) {
  const totalStars = getTotalStars(state);
  const newlyUnlocked = [];
  for (const rule of UNLOCK_RULES) {
    if (totalStars >= rule.requiredStars && !state.unlockedPlaceIds.includes(rule.placeId)) {
      state.unlockedPlaceIds.push(rule.placeId);
      newlyUnlocked.push(rule);
    }
  }
  return newlyUnlocked;
}

export function isPlaceCompleted(state, place) {
  const passedLearning = state.completedLearningPlaces.includes(place.id);
  const hasDialogue = (place.scenarioIds || []).some((sid) => state.completedScenarios.includes(sid));
  return passedLearning && hasDialogue;
}
