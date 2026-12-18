// Central configuration & unlock rules for Gwangju Korean Explorer

export const PROJECTION = {
  // Centered around Gwangju Metro Line 1 & U-Square (true aspect ratio cos(35.15°) ≈ 0.817)
  originLat: 35.149,
  originLng: 126.865,
  latScale: 930,
  lngScale: 760
};

export function latLngToWorld(lat, lng) {
  const x = (lng - PROJECTION.originLng) * PROJECTION.lngScale;
  const z = -(lat - PROJECTION.originLat) * PROJECTION.latScale;
  return { x: Number(x.toFixed(2)), z: Number(z.toFixed(2)) };
}

export function resolvePlacePosition(place) {
  if (typeof place.lat === 'number' && typeof place.lng === 'number') {
    return latLngToWorld(place.lat, place.lng);
  }
  if (place.fallbackWorldPos) {
    return { x: place.fallbackWorldPos.x, z: place.fallbackWorldPos.z };
  }
  return { x: 0, z: 0 };
}

// Unlock progression rules — adjust thresholds in this single place
export const UNLOCK_RULES = [
  { placeId: 'locked-convenience', requiredStars: 2, labelKo: '편의점', labelEn: 'Convenience Store' },
  { placeId: 'locked-cafe', requiredStars: 4, labelKo: '카페', labelEn: 'Cafe' },
  { placeId: 'locked-restaurant', requiredStars: 6, labelKo: '식당', labelEn: 'Restaurant' },
  { placeId: 'locked-market', requiredStars: 8, labelKo: '시장', labelEn: 'Traditional Market' },
  { placeId: 'locked-hospital', requiredStars: 10, labelKo: '병원/약국', labelEn: 'Hospital & Pharmacy' },
  { placeId: 'locked-community', requiredStars: 12, labelKo: '주민센터', labelEn: 'Community Center' }
];

export const WORLD_CONFIG = {
  groundWidth: 160,
  groundDepth: 96,
  bounds: { minX: -66, maxX: 58, minZ: -26, maxZ: 26 },
  avatarSpeed: 13.5,
  enterRadius: 5.8,
  defaultStartPos: { x: 11.2, z: -5.2 }, // Right in front of U-Square!
  camera: {
    baseOffset: { x: 0, y: 17, z: 18 },
    minZoom: 0.65,
    maxZoom: 1.75,
    defaultZoom: 1.0
  },
  performance: {
    maxDpr: 2,
    lowFpsThreshold: 26,
    lowFpsSampleMs: 3500
  }
};
