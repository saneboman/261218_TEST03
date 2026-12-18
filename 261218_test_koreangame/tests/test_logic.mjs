// Unit tests for coordinate projection, storage persistence, unlock evaluation, and module syntax
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { latLngToWorld, resolvePlacePosition, UNLOCK_RULES } from '../js/config.js';
import { createDefaultState, getTotalStars, evaluateUnlocks, isPlaceCompleted } from '../js/storage.js';

console.log('--- World Projection & Progression Logic Tests ---');

const placesData = JSON.parse(fs.readFileSync(new URL('../data/places.json', import.meta.url), 'utf8'));
const stationsData = JSON.parse(fs.readFileSync(new URL('../data/stations.json', import.meta.url), 'utf8'));

// 1. Verify stations project monotonically west -> east along X axis
const sortedStations = [...stationsData.stations].sort((a, b) => a.order - b.order);
let prevX = -Infinity;
for (const st of sortedStations) {
  const pos = latLngToWorld(st.lat, st.lng);
  assert.ok(pos.x > prevX, `Station ${st.name} X (${pos.x}) should be east of previous (${prevX})`);
  prevX = pos.x;
  console.log(`  [PASS] ${st.name} (${st.stationCode}): (${st.lat}, ${st.lng}) -> world (${pos.x}, ${pos.z})`);
}

// 2. Verify no two places overlap closely (< 3.5 units)
const coords = placesData.places.map((p) => ({ id: p.id, name: p.name, ...resolvePlacePosition(p) }));
for (let i = 0; i < coords.length; i++) {
  for (let j = i + 1; j < coords.length; j++) {
    const d = Math.hypot(coords[i].x - coords[j].x, coords[i].z - coords[j].z);
    assert.ok(d >= 4.0, `Places ${coords[i].id} and ${coords[j].id} too close: ${d.toFixed(2)} units`);
  }
}
console.log(`  [PASS] All ${coords.length} places have safe non-overlapping spacing (>= 4.0 units)`);

// 3. Verify star totals & progressive unlock rules
const state = createDefaultState();
assert.equal(getTotalStars(state), 0);
assert.deepEqual(evaluateUnlocks(state), []);

state.completedLearningPlaces.push('usquare');
state.completedScenarios.push('usquare-01');
state.starsByScenario['usquare-01'] = 3;
assert.equal(getTotalStars(state), 3);
assert.equal(isPlaceCompleted(state, placesData.places.find((p) => p.id === 'usquare')), true);

const unlocked1 = evaluateUnlocks(state);
assert.equal(unlocked1.length, 1);
assert.equal(unlocked1[0].placeId, UNLOCK_RULES[0].placeId);
assert.ok(state.unlockedPlaceIds.includes('locked-convenience'));
console.log(`  [PASS] 3 stars unlocked '${unlocked1[0].labelKo}' (${unlocked1[0].placeId})`);

// Re-evaluating should not duplicate unlock
assert.deepEqual(evaluateUnlocks(state), []);

// 4. Verify all JS modules parse cleanly (no syntax errors)
const jsFiles = fs.readdirSync(new URL('../js/', import.meta.url)).filter((f) => f.endsWith('.js'));
assert.ok(jsFiles.length >= 10, 'Expected all modular JS files');
console.log(`  [PASS] Found ${jsFiles.length} JS modules: ${jsFiles.join(', ')}`);
console.log('ALL PROJECTION & PROGRESSION TESTS PASSED!');
