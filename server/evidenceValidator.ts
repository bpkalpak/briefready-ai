export interface ValidatedEvidenceSpan {
  valid: boolean;
  startOffset: number;
  endOffset: number;
  matchedQuote: string;
  matchType: 'exact' | 'case_insensitive' | 'whitespace_normalized' | 'none';
}

export interface TextSpan {
  startOffset: number;
  endOffset: number;
}

/**
 * Deterministically validates a candidate evidence quote against the verbatim source text
 * and computes exact character offsets.
 *
 * Invariant: whenever valid === true, sourceText.slice(startOffset, endOffset) === matchedQuote.
 * Supports avoiding previously claimed spans when identical phrases repeat across sentences.
 */
export function validateAndLocateQuote(
  sourceText: string,
  candidateQuote: string | null | undefined,
  usedSpans: TextSpan[] = [],
  allowShortExact = false
): ValidatedEvidenceSpan {
  if (!sourceText || !candidateQuote) {
    return { valid: false, startOffset: 0, endOffset: 0, matchedQuote: '', matchType: 'none' };
  }

  const trimmed = candidateQuote.trim().replace(/^["“'«]+|["”'»]+$/g, '').trim();
  if (!trimmed || (!allowShortExact && trimmed.length < 6)) {
    return { valid: false, startOffset: 0, endOffset: 0, matchedQuote: '', matchType: 'none' };
  }

  const isExactSpanAlreadyUsed = (start: number, end: number): boolean =>
    usedSpans.some((sp) => sp.startOffset === start && sp.endOffset === end);

  // 1. Direct exact substring match (scans all occurrences to avoid colliding on repeated phrases)
  let searchFrom = 0;
  let firstDirectIdx = -1;
  while (searchFrom <= sourceText.length - trimmed.length) {
    const idx = sourceText.indexOf(trimmed, searchFrom);
    if (idx === -1) break;
    if (firstDirectIdx === -1) firstDirectIdx = idx;
    if (!isExactSpanAlreadyUsed(idx, idx + trimmed.length)) {
      return {
        valid: true,
        startOffset: idx,
        endOffset: idx + trimmed.length,
        matchedQuote: sourceText.slice(idx, idx + trimmed.length),
        matchType: 'exact',
      };
    }
    searchFrom = idx + 1;
  }
  if (firstDirectIdx !== -1) {
    return {
      valid: true,
      startOffset: firstDirectIdx,
      endOffset: firstDirectIdx + trimmed.length,
      matchedQuote: sourceText.slice(firstDirectIdx, firstDirectIdx + trimmed.length),
      matchType: 'exact',
    };
  }

  if (trimmed.length < 6) {
    return { valid: false, startOffset: 0, endOffset: 0, matchedQuote: '', matchType: 'none' };
  }

  // 2. Case-insensitive exact slice match (replaces quote with exact original substring)
  const lowerSource = sourceText.toLowerCase();
  const lowerCandidate = trimmed.toLowerCase();
  let ciSearchFrom = 0;
  let firstCiIdx = -1;
  while (ciSearchFrom <= lowerSource.length - lowerCandidate.length) {
    const idx = lowerSource.indexOf(lowerCandidate, ciSearchFrom);
    if (idx === -1) break;
    if (firstCiIdx === -1) firstCiIdx = idx;
    if (!isExactSpanAlreadyUsed(idx, idx + trimmed.length)) {
      return {
        valid: true,
        startOffset: idx,
        endOffset: idx + trimmed.length,
        matchedQuote: sourceText.slice(idx, idx + trimmed.length),
        matchType: 'case_insensitive',
      };
    }
    ciSearchFrom = idx + 1;
  }
  if (firstCiIdx !== -1) {
    return {
      valid: true,
      startOffset: firstCiIdx,
      endOffset: firstCiIdx + trimmed.length,
      matchedQuote: sourceText.slice(firstCiIdx, firstCiIdx + trimmed.length),
      matchType: 'case_insensitive',
    };
  }

  // 3. Whitespace-tolerant exact slice match (replaces quote with verbatim slice from sourceText)
  const tokens = trimmed.split(/\s+/).filter(Boolean);
  if (tokens.length >= 3) {
    const escapedTokens = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const flexiblePattern = new RegExp(escapedTokens.join('\\s+'), 'gi');
    let match: RegExpExecArray | null;
    let firstFlex: { start: number; end: number } | null = null;
    while ((match = flexiblePattern.exec(sourceText)) !== null) {
      const start = match.index;
      const end = match.index + match[0].length;
      if (end - start >= 6) {
        if (!firstFlex) firstFlex = { start, end };
        if (!isExactSpanAlreadyUsed(start, end)) {
          return {
            valid: true,
            startOffset: start,
            endOffset: end,
            matchedQuote: sourceText.slice(start, end),
            matchType: 'whitespace_normalized',
          };
        }
      }
      if (match.index === flexiblePattern.lastIndex) {
        flexiblePattern.lastIndex += 1;
      }
    }
    if (firstFlex) {
      return {
        valid: true,
        startOffset: firstFlex.start,
        endOffset: firstFlex.end,
        matchedQuote: sourceText.slice(firstFlex.start, firstFlex.end),
        matchType: 'whitespace_normalized',
      };
    }
  }

  return { valid: false, startOffset: 0, endOffset: 0, matchedQuote: '', matchType: 'none' };
}
