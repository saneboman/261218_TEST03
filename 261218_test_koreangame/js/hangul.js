// Pure Hangul Unicode Jamo composition, decomposition & answer normalization utilities

export const CHOSEONG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
  'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
];

export const JUNGSEONG = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ',
  'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'
];

export const JONGSEONG = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ',
  'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
];

export const HANGUL_BASE = 0xAC00;
export const HANGUL_END = 0xD7A3;

/**
 * Compose a Hangul syllable from choseong, jungseong, jongseong indices or jamo characters.
 * Formula: 0xAC00 + (초성 * 21 + 중성) * 28 + 종성
 */
export function composeHangul(cho, jung, jong = 0) {
  const choIdx = typeof cho === 'number' ? cho : CHOSEONG.indexOf(cho);
  const jungIdx = typeof jung === 'number' ? jung : JUNGSEONG.indexOf(jung);
  const jongIdx = typeof jong === 'number' ? jong : (jong ? JONGSEONG.indexOf(jong) : 0);

  if (choIdx < 0 || choIdx >= CHOSEONG.length) return '';
  if (jungIdx < 0 || jungIdx >= JUNGSEONG.length) return '';
  if (jongIdx < 0 || jongIdx >= JONGSEONG.length) return '';

  const code = HANGUL_BASE + (choIdx * 21 + jungIdx) * 28 + jongIdx;
  return String.fromCharCode(code);
}

/**
 * Preview partial syllable while slots are being filled.
 */
export function composePartial(choChar, jungChar, jongChar) {
  if (choChar && jungChar) {
    return composeHangul(choChar, jungChar, jongChar || '');
  }
  if (choChar) return choChar;
  if (jungChar) return jungChar;
  return '';
}

/**
 * Decompose a Hangul syllable character into { cho, jung, jong, choIdx, jungIdx, jongIdx }.
 */
export function decomposeHangul(char) {
  if (!char || char.length === 0) return null;
  const code = char.charCodeAt(0);
  if (code < HANGUL_BASE || code > HANGUL_END) return null;

  const offset = code - HANGUL_BASE;
  const jongIdx = offset % 28;
  const jungIdx = Math.floor((offset - jongIdx) / 28) % 21;
  const choIdx = Math.floor(offset / (21 * 28));

  return {
    char,
    cho: CHOSEONG[choIdx],
    jung: JUNGSEONG[jungIdx],
    jong: JONGSEONG[jongIdx],
    choIdx,
    jungIdx,
    jongIdx,
    hasJong: jongIdx > 0
  };
}

export function decomposeWord(word) {
  return Array.from(word)
    .map((ch) => decomposeHangul(ch))
    .filter(Boolean);
}

/**
 * Normalize Korean dialogue input: strip whitespace and punctuation for acceptedAnswers comparison.
 */
export function normalizeAnswer(text) {
  if (typeof text !== 'string') return '';
  return text
    .trim()
    .replace(/[\s.,!?~'"·…\-_:;()[\]{}]/g, '')
    .toLowerCase();
}

export function isAcceptedAnswer(userInput, acceptedAnswers = []) {
  const normalizedUser = normalizeAnswer(userInput);
  if (!normalizedUser) return false;
  return acceptedAnswers.some((ans) => normalizeAnswer(ans) === normalizedUser);
}

/**
 * Build a balanced tile pool of consonants & vowels for a word puzzle.
 */
export function buildJamoTilePool(word) {
  const syllables = decomposeWord(word);
  const neededConsonants = new Set();
  const neededVowels = new Set();

  for (const s of syllables) {
    neededConsonants.add(s.cho);
    neededVowels.add(s.jung);
    if (s.jong) neededConsonants.add(s.jong);
  }

  const commonConsonants = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅌ', 'ㅍ', 'ㅎ'];
  const commonVowels = ['ㅏ', 'ㅓ', 'ㅗ', 'ㅜ', 'ㅡ', 'ㅣ', 'ㅕ', 'ㅛ', 'ㅘ', 'ㅔ'];

  for (const c of commonConsonants) {
    if (neededConsonants.size >= 8) break;
    neededConsonants.add(c);
  }
  for (const v of commonVowels) {
    if (neededVowels.size >= 6) break;
    neededVowels.add(v);
  }

  // Deterministic order by Hangul jamo order so tiles don't jump confusingly
  const consonants = Array.from(neededConsonants).sort((a, b) => CHOSEONG.indexOf(a) - CHOSEONG.indexOf(b));
  const vowels = Array.from(neededVowels).sort((a, b) => JUNGSEONG.indexOf(a) - JUNGSEONG.indexOf(b));

  return { consonants, vowels };
}
