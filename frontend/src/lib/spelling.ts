/**
 * Astra Vocabulary System - Pure Orthography, Normalization, LCS Diff & Error Pattern Classifier
 * Shared across all 12 study paradigms and feeds granular error tags into `answer_events`.
 */

export interface DiffToken {
  ch: string;
  kind: 'match' | 'wrong' | 'missing';
}

export function calcExamDays(examDate?: string): number {
  const t = new Date(`${examDate || '2027-06-07'}T09:00:00`).getTime();
  return Math.max(0, Math.min(999, Math.floor((t - Date.now()) / 86400000)));
}

export function splitSyllableBands(word: string, syllables?: string): string[] {
  const raw = (syllables || word || '').trim();
  const parts = raw
    .split(/[•·\-\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length >= 2 && parts.length <= 4) return parts;
  if (parts.length > 4) {
    return [parts[0], parts.slice(1, -1).join('·'), parts[parts.length - 1]];
  }
  const clean = word.trim();
  if (clean.length <= 4) return [clean];
  const mid = Math.ceil(clean.length / 2);
  return [clean.slice(0, mid), clean.slice(mid)];
}

/** Normalize full-width IME chars, curly quotes, extra spaces & hyphen spacing without weakening real spelling checks */
export function normalizeSpelling(raw: string): string {
  return raw
    .replace(/\u3000/g, ' ')
    .replace(/[\uFF01-\uFF5E]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[\u2018\u2019`´]/g, "'")
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function formatLengthHint(word: string): string {
  const clean = word.trim();
  if (clean.includes(' ')) {
    const parts = clean.split(/\s+/).filter(Boolean);
    const chars = clean.replace(/\s+/g, '').length;
    return `词组 · ${parts.length} 词 / ${chars} 字符`;
  }
  return `${clean.length} 字母`;
}

export function buildMaskedWordHint(word: string): string {
  return word
    .split(' ')
    .map((part) => {
      if (part.length <= 1) return '_';
      if (part.length === 2) return `${part[0]} _`;
      return part
        .split('')
        .map((ch, i) => (i === 0 || i === part.length - 1 || ch === '-' || ch === "'" ? ch : '_'))
        .join(' ');
    })
    .join('   ');
}

/** LCS character diff so students instantly see which exact letter(s) they misspelled */
export function computeSpellingDiff(
  typedRaw: string,
  targetRaw: string
): { typedTokens: DiffToken[]; targetTokens: DiffToken[] } {
  const a = normalizeSpelling(typedRaw);
  const b = normalizeSpelling(targetRaw);
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const typedTokens: DiffToken[] = [];
  const targetTokens: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      typedTokens.push({ ch: a[i], kind: 'match' });
      targetTokens.push({ ch: b[j], kind: 'match' });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      typedTokens.push({ ch: a[i], kind: 'wrong' });
      i++;
    } else {
      targetTokens.push({ ch: b[j], kind: 'missing' });
      j++;
    }
  }
  while (i < m) {
    typedTokens.push({ ch: a[i], kind: 'wrong' });
    i++;
  }
  while (j < n) {
    targetTokens.push({ ch: b[j], kind: 'missing' });
    j++;
  }
  return { typedTokens, targetTokens };
}

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u', 'y']);

/**
 * Classifies orthographic error patterns from a misspelled attempt to power
 * granular learning behavior diagnostics (double-letter drops, vowel swaps,
 * adjacent transpositions, suffix confusion, word-boundary errors, etc.).
 */
export function classifySpellingErrors(typedRaw: string, targetRaw: string): string[] {
  const a = normalizeSpelling(typedRaw);
  const b = normalizeSpelling(targetRaw);
  if (!a || !b || a === b) return [];

  const tags = new Set<string>();

  // 1. Word boundary / space / hyphen confusion
  if (a.replace(/[\s-]/g, '') === b.replace(/[\s-]/g, '')) {
    tags.add('word_boundary');
    return Array.from(tags);
  }

  // 2. Adjacent character transposition (e.g. recieve -> receive)
  if (a.length === b.length) {
    for (let i = 0; i < a.length - 1; i++) {
      if (a[i] !== b[i] && a[i] === b[i + 1] && a[i + 1] === b[i]) {
        tags.add('transposition');
        break;
      }
    }
  }

  // 3. Double-letter omission or over-doubling (e.g. accomodate / abhorrent)
  const collapseDoubles = (s: string) => s.replace(/(.)\1+/g, '$1');
  if (collapseDoubles(a) === collapseDoubles(b)) {
    tags.add('double_letter');
  } else {
    const hasDoubleInTarget = /(.)\1/.test(b);
    if (hasDoubleInTarget) {
      const diff = computeSpellingDiff(a, b);
      const missingChars = diff.targetTokens.filter((t) => t.kind === 'missing').map((t) => t.ch);
      if (missingChars.some((ch) => b.includes(ch + ch))) {
        tags.add('double_letter');
      }
    }
  }

  // 4. Vowel swap & omission/insertion analysis via LCS diff
  const diff = computeSpellingDiff(a, b);
  const wrongChars = diff.typedTokens.filter((t) => t.kind === 'wrong').map((t) => t.ch);
  const missingChars = diff.targetTokens.filter((t) => t.kind === 'missing').map((t) => t.ch);

  if (wrongChars.some((c) => VOWELS.has(c)) && missingChars.some((c) => VOWELS.has(c))) {
    tags.add('vowel_swap');
  }
  if (missingChars.length > wrongChars.length) {
    tags.add('omission');
  } else if (wrongChars.length > missingChars.length) {
    tags.add('insertion');
  }

  // 5. Suffix / ending confusion (last 4 characters mismatch while prefix matches)
  if (b.length >= 5) {
    const prefixLen = Math.min(3, b.length - 3);
    if (a.startsWith(b.slice(0, prefixLen)) && a.slice(-3) !== b.slice(-3)) {
      tags.add('suffix_error');
    }
  }

  if (tags.size === 0) tags.add('substitution');
  return Array.from(tags);
}
