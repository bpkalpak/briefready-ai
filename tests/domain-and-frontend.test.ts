import assert from 'node:assert/strict';
import test from 'node:test';
import { validateAndLocateQuote } from '../server/evidenceValidator.ts';
import { GlobalBudgetTracker, SlidingWindowRateLimiter } from '../server/security.ts';
import { SYNTHETIC_SCENARIOS } from '../src/data/syntheticFixtures.ts';
import { BriefApiError, briefApiService } from '../src/services/briefApiService.ts';
import {
  exportProjectBriefAsMarkdown,
  exportProjectBriefAsPlainText,
} from '../src/utils/exportBrief.ts';
import { calculateScopeReadiness } from '../src/utils/scoring.ts';

test('validateAndLocateQuote computes exact offsets and rejects non-matching quotes', () => {
  const source = 'Hello team,\nWe need vegan menu tags and weekend pickup checkout.';
  const exact = validateAndLocateQuote(source, 'vegan menu tags');
  assert.equal(exact.valid, true);
  assert.equal(source.slice(exact.startOffset, exact.endOffset), 'vegan menu tags');

  const whitespaceMatch = validateAndLocateQuote(source, 'Hello team,   We need vegan menu tags');
  assert.equal(whitespaceMatch.valid, true);
  assert.equal(
    source.slice(whitespaceMatch.startOffset, whitespaceMatch.endOffset),
    'Hello team,\nWe need vegan menu tags'
  );

  const fabricated = validateAndLocateQuote(source, 'Blockchain loyalty NFT tokens');
  assert.equal(fabricated.valid, false);
});

test('SlidingWindowRateLimiter & GlobalBudgetTracker enforce free-tier limits', () => {
  const limiter = new SlidingWindowRateLimiter(60_000, 2);
  assert.equal(limiter.check('127.0.0.1', 1000).allowed, true);
  assert.equal(limiter.check('127.0.0.1', 1001).allowed, true);
  const third = limiter.check('127.0.0.1', 1002);
  assert.equal(third.allowed, false);
  assert.ok(third.retryAfterSeconds >= 1);

  const budget = new GlobalBudgetTracker(2);
  assert.equal(budget.consume(), true);
  assert.equal(budget.consume(), true);
  assert.equal(budget.consume(), false);
  assert.equal(budget.status().remaining, 0);
});

test('All three synthetic demo fixtures maintain exact character offsets and transparent scoring', () => {
  assert.equal(SYNTHETIC_SCENARIOS.length, 3);
  for (const scenario of SYNTHETIC_SCENARIOS) {
    const project = scenario.createProject();
    const origText = project.sourceMessages[0].originalText;
    for (const req of project.requirements) {
      for (const ev of req.evidenceRefs) {
        if (ev.confidenceLabel === 'exact_quote') {
          assert.equal(
            origText.slice(ev.startOffset, ev.endOffset),
            ev.quote,
            `Offset mismatch in ${scenario.key} -> ${req.code}`
          );
        }
      }
    }
    const score = calculateScopeReadiness(project);
    assert.ok(score.score >= 0 && score.score <= 100);
    assert.ok(score.factors.length > 0);
  }
});

test('Markdown and plain-text brief exports preserve confirmed evidence and provenance', () => {
  const bakery = SYNTHETIC_SCENARIOS[0].createProject();
  const md = exportProjectBriefAsMarkdown(bakery);
  const txt = exportProjectBriefAsPlainText(bakery);

  assert.match(md, /# Crumb & Hearth Bakery Web & Pre-Order — Project Brief/);
  assert.match(md, /REQ-01/);
  assert.match(md, /Smart Acceptance Criteria/);
  assert.equal(txt.includes('# '), false);
  assert.equal(txt.includes('**'), false);
});

test('briefApiService enforces client-side Zod validation and explicit BriefApiError propagation', async () => {
  const originalFetch = globalThis.fetch;
  try {
    // 1. Explicit QUOTA_EXHAUSTED propagation without silent masking
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 'QUOTA_EXHAUSTED',
            message: 'Free-tier quota reached.',
            retryable: true,
          },
        }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    await assert.rejects(
      () =>
        briefApiService.analyzeProjectRequest({
          projectName: 'Client Service Test',
          clientName: 'Ada',
          domainTag: 'SaaS',
          requestText: 'Build an invoice approval portal for finance managers.',
          mode: 'gemini',
        }),
      (err: unknown) =>
        err instanceof BriefApiError &&
        err.code === 'QUOTA_EXHAUSTED' &&
        err.httpStatus === 429 &&
        err.retryable === true
    );

    // 2. Client-side Zod validation rejects malformed 200 payload
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ project: { id: 'bad' }, meta: { mode: 'gemini_live', notice: 'ok' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await assert.rejects(
      () =>
        briefApiService.analyzeProjectRequest({
          projectName: 'Malformed Payload Test',
          clientName: 'Ada',
          domainTag: 'SaaS',
          requestText: 'Build an invoice approval portal for finance managers.',
        }),
      (err: unknown) => err instanceof BriefApiError && err.code === 'INVALID_AI_OUTPUT'
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
