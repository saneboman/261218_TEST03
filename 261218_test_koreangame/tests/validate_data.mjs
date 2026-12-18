// Validation script for all static JSON datasets & scenario integrity
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { decomposeWord } from '../js/hangul.js';

function loadJson(relPath) {
  return JSON.parse(fs.readFileSync(new URL(relPath, import.meta.url), 'utf8'));
}

const placesData = loadJson('../data/places.json');
const stationsData = loadJson('../data/stations.json');
const wordsData = loadJson('../data/words.json');
const scenariosData = loadJson('../data/scenarios.json');
const phoneticsData = loadJson('../data/phonetics.json');

const errors = [];
const unverifiedCoords = [];

// 1. Check source & asOf metadata on every dataset
for (const [name, data] of [
  ['places.json', placesData],
  ['stations.json', stationsData],
  ['words.json', wordsData],
  ['scenarios.json', scenariosData],
  ['phonetics.json', phoneticsData]
]) {
  if (!data.source || typeof data.source !== 'string') errors.push(`${name}: missing 'source' field`);
  if (!data.asOf || typeof data.asOf !== 'string') errors.push(`${name}: missing 'asOf' field`);
}

const placeIds = new Set(placesData.places.map((p) => p.id));
const wordIds = new Set(wordsData.words.map((w) => w.id));
const scenarioIds = new Set(scenariosData.scenarios.map((s) => s.id));
const stationIds = new Set(stationsData.stations.map((st) => st.id));

// 2. Validate places & coordinate status
for (const p of placesData.places) {
  if (!p.id || !p.name) errors.push(`place missing id/name: ${JSON.stringify(p)}`);
  if (p.coordinateStatus !== 'verified' || typeof p.lat !== 'number' || typeof p.lng !== 'number') {
    unverifiedCoords.push(`${p.id} (${p.name}): ${p.coordinateStatus || 'missing status'}`);
  }
  if (p.status === 'open') {
    if (!Array.isArray(p.wordIds) || p.wordIds.length < 3 || p.wordIds.length > 5) {
      errors.push(`open place ${p.id} must have 3~5 wordIds (found ${p.wordIds?.length})`);
    }
    for (const wid of p.wordIds || []) {
      if (!wordIds.has(wid)) errors.push(`place ${p.id} references unknown wordId '${wid}'`);
    }
    for (const sid of p.scenarioIds || []) {
      if (!scenarioIds.has(sid)) errors.push(`place ${p.id} references unknown scenarioId '${sid}'`);
    }
    if (p.type === 'station' && !stationIds.has(p.stationId)) {
      errors.push(`station place ${p.id} references unknown stationId '${p.stationId}'`);
    }
  }
}

// 3. Validate stations
for (const st of stationsData.stations) {
  if (!placeIds.has(st.placeId)) errors.push(`station ${st.id} references missing placeId '${st.placeId}'`);
  if (typeof st.lat !== 'number' || typeof st.lng !== 'number') {
    errors.push(`station ${st.id} has invalid lat/lng`);
  }
}

// 4. Validate scenarios thoroughly
const zoneCounts = {};
for (const sc of scenariosData.scenarios) {
  if (!sc.id) errors.push('scenario missing id');
  if (!placeIds.has(sc.placeId)) errors.push(`scenario ${sc.id} references non-existent placeId '${sc.placeId}'`);
  zoneCounts[sc.zone] = (zoneCounts[sc.zone] || 0) + 1;

  if (!Array.isArray(sc.turns) || sc.turns.length < 3 || sc.turns.length > 5) {
    errors.push(`scenario ${sc.id} must have 3~5 turns (found ${sc.turns?.length})`);
  }

  (sc.turns || []).forEach((t, idx) => {
    const tag = `${sc.id} turn[${idx}]`;
    if (!t.npc || !t.npcEn) errors.push(`${tag}: missing npc or npcEn`);
    if (!t.grammarTag) errors.push(`${tag}: missing grammarTag`);

    if (t.type === 'choice') {
      if (!Array.isArray(t.options) || t.options.length < 3 || t.options.length > 4) {
        errors.push(`${tag}: choice options must have 3~4 items`);
      }
      if (typeof t.answerIndex !== 'number' || t.answerIndex < 0 || t.answerIndex >= (t.options?.length || 0)) {
        errors.push(`${tag}: answerIndex ${t.answerIndex} out of bounds`);
      }
    } else if (t.type === 'input') {
      if (!Array.isArray(t.acceptedAnswers) || t.acceptedAnswers.length === 0) {
        errors.push(`${tag}: input turn missing acceptedAnswers`);
      }
      if (!t.hint) errors.push(`${tag}: input turn missing hint`);
    } else {
      errors.push(`${tag}: invalid turn type '${t.type}'`);
    }
  });
}

if ((zoneCounts['usquare'] || 0) < 2) errors.push('usquare zone needs at least 2 scenarios');
if ((zoneCounts['subway'] || 0) < 2) errors.push('subway zone needs at least 2 scenarios');

// 5. Validate phonetics coverage for all words
for (const w of wordsData.words) {
  const syls = decomposeWord(w.word);
  for (const s of syls) {
    if (!phoneticsData.consonants[s.cho]) errors.push(`phonetics missing consonant '${s.cho}' used in '${w.word}'`);
    if (!phoneticsData.vowels[s.jung]) errors.push(`phonetics missing vowel '${s.jung}' used in '${w.word}'`);
  }
}

console.log('--- Static JSON & Scenario Validation ---');
console.log(`Places: ${placesData.places.length}, Stations: ${stationsData.stations.length}, Words: ${wordsData.words.length}, Scenarios: ${scenariosData.scenarios.length}`);
console.log('Scenarios per zone:', zoneCounts);
console.log('Unverified coordinate placeholders (TODO):');
for (const u of unverifiedCoords) console.log(`  - ${u}`);

assert.equal(errors.length, 0, `Validation failed with ${errors.length} error(s):\n${errors.join('\n')}`);
console.log('ALL DATA & SCENARIO CHECKS PASSED (0 errors)!');
