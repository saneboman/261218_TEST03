// Automated test for Hangul Unicode composition/decomposition & answer normalization
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  composeHangul,
  decomposeHangul,
  decomposeWord,
  normalizeAnswer,
  isAcceptedAnswer,
  HANGUL_BASE,
  HANGUL_END
} from '../js/hangul.js';

console.log('--- Hangul Unicode Composition Tests ---');

// 1. Representative Hangul syllables required by spec: 가, 각, 한, 국, 어, 힣
const cases = [
  { cho: 'ㄱ', jung: 'ㅏ', jong: '', expected: '가', code: 0xAC00 },
  { cho: 'ㄱ', jung: 'ㅏ', jong: 'ㄱ', expected: '각', code: 0xAC01 },
  { cho: 'ㅎ', jung: 'ㅏ', jong: 'ㄴ', expected: '한', code: 0xD55C },
  { cho: 'ㄱ', jung: 'ㅜ', jong: 'ㄱ', expected: '국', code: 0xAD6D },
  { cho: 'ㅇ', jung: 'ㅓ', jong: '', expected: '어', code: 0xC5B4 },
  { cho: 'ㅎ', jung: 'ㅣ', jong: 'ㅎ', expected: '힣', code: 0xD7A3 }
];

for (const c of cases) {
  const actual = composeHangul(c.cho, c.jung, c.jong);
  assert.equal(actual, c.expected, `Expected ${c.expected}, got ${actual}`);
  assert.equal(actual.charCodeAt(0), c.code, `Unicode code mismatch for ${c.expected}`);

  const dec = decomposeHangul(c.expected);
  assert.equal(dec.cho, c.cho);
  assert.equal(dec.jung, c.jung);
  assert.equal(dec.jong, c.jong);
  console.log(`  [PASS] ${c.cho}+${c.jung}+${c.jong || '∅'} -> '${actual}' (U+${c.code.toString(16).toUpperCase()})`);
}

// 2. Exhaustive round-trip over entire Hangul Syllables block (11,172 syllables: 가..힣)
let count = 0;
for (let code = HANGUL_BASE; code <= HANGUL_END; code++) {
  const ch = String.fromCharCode(code);
  const dec = decomposeHangul(ch);
  const recomposed = composeHangul(dec.choIdx, dec.jungIdx, dec.jongIdx);
  assert.equal(recomposed, ch, `Round-trip failed at U+${code.toString(16)}`);
  count++;
}
assert.equal(count, 11172);
console.log(`  [PASS] Exhaustive round-trip verified for all ${count} Hangul syllables (U+AC00..U+D7A3)`);

// 3. Round-trip every word in data/words.json
const wordsJson = JSON.parse(fs.readFileSync(new URL('../data/words.json', import.meta.url), 'utf8'));
for (const w of wordsJson.words) {
  const syls = decomposeWord(w.word);
  const rebuilt = syls.map((s) => composeHangul(s.cho, s.jung, s.jong)).join('');
  assert.equal(rebuilt, w.word, `Word rebuild failed for ${w.word}`);
}
console.log(`  [PASS] All ${wordsJson.words.length} vocabulary words decompose & recompose cleanly`);

// 4. Dialogue answer normalization
assert.equal(normalizeAnswer('  표 한 장 주세요! '), '표한장주세요');
assert.equal(isAcceptedAnswer('표 한장 주세요~', ['표 한 장 주세요']), true);
assert.equal(isAcceptedAnswer('먹어요', ['편도예요', '편도요']), false);
console.log('  [PASS] Answer normalization & acceptedAnswers matching verified');
console.log('ALL HANGUL TESTS PASSED!');
