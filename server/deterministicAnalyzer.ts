import { isExplicitExclusion } from '../src/utils/briefReview';
import type { z } from 'zod';
import type {
  AcceptanceCriterion,
  ClarificationQuestion,
  ClarificationReply,
  Conflict,
  EvidenceReference,
  Project,
  ProposedChange,
  Requirement,
  ScopeChange,
} from '../src/types/briefready.ts';
import {
  jaccardTokenSimilarity,
  normalizeSemanticTokens,
  rankAndDeduplicateQuestions,
} from '../src/utils/clarificationRanking.ts';
import { type TextSpan, validateAndLocateQuote } from './evidenceValidator.ts';
import type {
  AcceptanceCriteriaRequestSchema,
  AnalyzeProjectRequestSchema,
  ClarificationDiffRequestSchema,
  ScopeCreepRequestSchema,
} from './schemas.ts';

function createServerId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const VAGUE_TERMS = [
  'super fast',
  'very fast',
  'fast and reliable',
  'modern',
  'clean',
  'simple',
  'might',
  'maybe',
  'if possible',
  'soon',
  'scalable',
  'amazon-level',
  'seamless',
  'effortless',
  'flexible',
  'etc',
  'nice',
  'secure',
];

/**
 * Covers all 7 requirement conflict dimensions:
 * 1. Budget
 * 2. Delivery dates
 * 3. Included vs excluded features
 * 4. Technology constraints
 * 5. Ownership
 * 6. Deliverables
 * 7. Functional requirements
 */
const CONFLICT_PAIRS: Array<{
  dimension: string;
  patternA: RegExp;
  patternB: RegExp;
  excludeFalsePositive?: (textA: string, textB: string) => boolean;
  title: string;
  explanation: string;
  severity: Conflict['severity'];
}> = [
  {
    dimension: 'Budget',
    patternA:
      /(?:budget.*(?:tight|₹|rs|\$|cap|around|1,20,000|85,000|12,000)|(?:tight|₹|rs|\$|cap|1,20,000|85,000|12,000).*budget)/i,
    patternB: /(3d|tele-dentistry|insurance claims|live gps|real-time tracking|marketplace|multi-currency)/i,
    title: 'Lean budget cap vs high-complexity feature scope',
    explanation:
      'The stated Phase 1 budget cap conflicts with complex real-time, compliance, or 3D engineering modules mentioned in the same request.',
    severity: 'high',
  },
  {
    dimension: 'Delivery Dates',
    patternA:
      /(?:launch|ship|deliver|ready|go live)\s+(?:in|within|by)\s+(?:2 weeks|3 weeks|next month|(?:january|february|march|april|may|june|july|august|september|october|november|december)(?:\s+\d+)?)/i,
    patternB:
      /(?:full enterprise|native ios and android|custom erp|wait,\s*actually.*(?:months?|q[1-4]|january|march)|start development only in\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)|push launch|delay)/i,
    title: 'Conflicting delivery timeline commitments',
    explanation:
      'Stated launch target conflicts with a competing delivery timeline or heavy milestone scope in the same brief.',
    severity: 'high',
  },
  {
    dimension: 'Included vs Excluded Features',
    patternA:
      /(?:single-currency|usd only|simple brochure|no login|no admin|without accounts|no mobile app|exclude|out of scope)/i,
    patternB:
      /(?:multi-currency|cad|gbp|custom.*builder|automated tax|admin dashboard|role-based login|native ios|automated pdf invoices)/i,
    excludeFalsePositive: (a, b) =>
      /no mobile app/i.test(a) && /mobile-responsive|mobile toggle|from their phones/i.test(b) && !/native ios|native android/i.test(b),
    title: 'Explicitly excluded feature vs included capability',
    explanation:
      'Client sets a narrow exclusion boundary and introduces a capability that violates that exclusion.',
    severity: 'high',
  },
  {
    dimension: 'Technology Constraints',
    patternA: /(?:static html|no backend|no database|wordpress only|single codebase|no-code|webflow)/i,
    patternB: /(?:real-time sync|custom postgres|two separate native|swift and kotlin|custom websocket|live backend api)/i,
    title: 'Contradictory technology & architecture constraints',
    explanation:
      'Client mandates incompatible technical constraints (e.g., static/single-codebase vs custom multi-native/real-time backend).',
    severity: 'high',
  },
  {
    dimension: 'Ownership',
    patternA: /(?:client will provide|we will write|we already supply|in-house team handles)\s+(?:all\s+)?(?:copy|content|photos|hosting|design)/i,
    patternB: /(?:agency must write|you need to create|deliver all photography|full copywriting and brand|manage hosting setup from scratch)/i,
    title: 'Conflicting responsibility & asset ownership',
    explanation:
      'Conflicting statements assign the same copy, photography, or infrastructure responsibility to both client and vendor.',
    severity: 'medium',
  },
  {
    dimension: 'Deliverables',
    patternA: /(?:design-only|figma prototype only|clickable mockup only|mvp landing page only)/i,
    patternB: /(?:production deployment|live payment processing|full e-commerce checkout|production ios app store release)/i,
    title: 'Conflicting deliverable scope (prototype vs production)',
    explanation:
      'Brief specifies design/prototype-only deliverables alongside full production deployment requirements.',
    severity: 'high',
  },
  {
    dimension: 'Functional Requirements',
    patternA: /offline/i,
    patternB: /(real-time|live|instant)/i,
    title: 'Offline-first availability vs instant real-time updates',
    explanation:
      'Offline operation requires local queuing and eventual synchronization, which conflicts with instant real-time state expectations.',
    severity: 'medium',
  },
];

function splitIntoSentences(
  text: string
): Array<{ sentence: string; startOffset: number; endOffset: number }> {
  const results: Array<{ sentence: string; startOffset: number; endOffset: number }> = [];
  const regex = /[^.!?\n]+[.!?]?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const trimmed = raw.trim();
    if (trimmed.length >= 16) {
      const leadingSpaces = raw.indexOf(trimmed);
      const startOffset = match.index + leadingSpaces;
      const endOffset = startOffset + trimmed.length;
      results.push({ sentence: trimmed, startOffset, endOffset });
    }
  }
  return results;
}

function inferCategory(sentence: string): string {
  const s = sentence.toLowerCase();
  if (/pay|card|stripe|razorpay|checkout|budget|₹|\$|claims|tax|currency/.test(s))
    return 'Budget & Payments';
  if (/\b(?:weeks?|months?|deadlines?|timeline|launch|dates?|rush)\b/.test(s)) return 'Timeline & Delivery';
  if (/login|auth|otp|sign-in|account|security|secure|privacy/.test(s)) return 'Auth & Security';
  if (/admin|staff|baker|dashboard|calendar|portal|manage/.test(s)) return 'Operations & Admin';
  if (/sms|reminder|email|notification|push/.test(s)) return 'Notifications';
  if (/book|slot|appointment|order|pickup|cart|catalog|menu|walk|track/.test(s))
    return 'Core Workflow';
  return 'General Scope';
}

function buildSmartTitle(sentence: string): string {
  const cleaned = sentence
    .replace(
      /^(hi|hello|hey|we also|also|actually|keep|make sure|patients must be able to|users should|customers must be able to)\s+/i,
      ''
    )
    .replace(/[.!?]+$/, '')
    .trim();
  if (cleaned.length <= 58) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  return cleaned.slice(0, 55).trim() + '...';
}

export function analyzeProjectDeterministic(
  input: z.infer<typeof AnalyzeProjectRequestSchema>
): Project {
  const trimmed = input.requestText.trim();
  const projectId = createServerId('proj');
  const msgId = createServerId('msg');
  const nowIso = new Date().toISOString();
  const sentences = splitIntoSentences(trimmed);

  const requirements: Requirement[] = [];
  const rawQuestions: ClarificationQuestion[] = [];
  const conflicts: Conflict[] = [];
  const scopeChanges: ScopeChange[] = [];
  const usedSpans: TextSpan[] = [];

  sentences.slice(0, 10).forEach((seg, idx) => {
    const lower = seg.sentence.toLowerCase();
    const matchedVague = VAGUE_TERMS.filter((term) => lower.includes(term));
    const isConditional = /(might also|maybe|if possible|would prefer|actually)/i.test(lower);
    const unresolved = /\b(?:not (?:yet )?(?:finali[sz]ed|decided|specified|confirmed|defined)|(?:is|are|remain|remains|still) (?:unresolved|undecided|unspecified|pending)|(?:requirements?|scope|budget|timeline|deadline|details?)\s*[:=-]?\s*(?:undecided|unresolved|unspecified|pending|tbd))\b/i.test(lower);
    const isUnclear = matchedVague.length > 0 || isConditional || unresolved;
    const code = `REQ-${String(idx + 1).padStart(2, '0')}`;
    const reqId = createServerId('req');

    const validated = validateAndLocateQuote(trimmed, seg.sentence, usedSpans);
    if (validated.valid) {
      usedSpans.push({ startOffset: validated.startOffset, endOffset: validated.endOffset });
    }
    const evidence: EvidenceReference = {
      id: createServerId('ev'),
      sourceMessageId: msgId,
      quote: validated.valid ? validated.matchedQuote : seg.sentence,
      startOffset: validated.valid ? validated.startOffset : seg.startOffset,
      endOffset: validated.valid ? validated.endOffset : seg.endOffset,
      confidenceLabel: 'exact_quote',
    };

    requirements.push({
      id: reqId,
      projectId,
      code,
      title: buildSmartTitle(seg.sentence),
      description: seg.sentence,
      category: inferCategory(seg.sentence),
      status: isUnclear ? 'unclear' : 'confirmed',
      provenance: 'source_backed',
      evidenceRefs: [evidence],
      uncertaintyReason: isUnclear
        ? `Contains ambiguous or conditional phrasing (${
            matchedVague.length > 0 ? matchedVague.join(', ') : unresolved ? 'unresolved specification' : 'tentative add-on'
          }) requiring concrete criteria.`
        : undefined,
      updatedAt: nowIso,
    });

    if (isUnclear) {
      rawQuestions.push({
        id: createServerId('cq'),
        projectId,
        code: `Q-${String(rawQuestions.length + 1).padStart(2, '0')}`,
        question: `Regarding "${buildSmartTitle(seg.sentence)}": can you specify concrete scope boundaries, measurable targets, or whether this belongs in Phase 1 vs Phase 2?`,
        priority: isConditional ? 'critical' : 'high',
        category: inferCategory(seg.sentence),
        impactExplanation:
          'Eliminates ambiguous expectations before estimation and locks verifiable acceptance criteria.',
        linkedRequirementIds: [reqId],
        status: 'open',
      });
    }

    if (isConditional) {
      scopeChanges.push({
        id: createServerId('sc'),
        projectId,
        code: `SCP-${String(scopeChanges.length + 1).padStart(2, '0')}`,
        title: `Tentative add-on: ${buildSmartTitle(seg.sentence)}`,
        description: 'Detected mid-request conditional expansion outside primary deliverables.',
        sourceQuote: evidence.quote,
        detectedAt: nowIso.slice(0, 16).replace('T', ' '),
        impactEstimate: 'Qualitative impact: High potential workload & budget expansion — human sizing required',
        riskLevel: 'high',
        decision: 'pending',
        analysisMode: 'deterministic_fallback',
      });
    }
  });

  if (requirements.length === 0) {
    const reqId = createServerId('req');
    const validated = validateAndLocateQuote(trimmed, trimmed, usedSpans);
    requirements.push({
      id: reqId,
      projectId,
      code: 'REQ-01',
      title: buildSmartTitle(trimmed),
      description: trimmed,
      category: inferCategory(trimmed),
      status: 'unclear',
      provenance: 'source_backed',
      evidenceRefs: validated.valid
        ? [
            {
              id: createServerId('ev'),
              sourceMessageId: msgId,
              quote: validated.matchedQuote,
              startOffset: validated.startOffset,
              endOffset: validated.endOffset,
              confidenceLabel: 'exact_quote',
            },
          ]
        : [],
      uncertaintyReason: 'Single-block client message requires structured scope breakdown.',
      updatedAt: nowIso,
    });
  }

  const fullLower = trimmed.toLowerCase();
  const gapChecks: Array<{
    regex: RegExp;
    title: string;
    cat: string;
    desc: string;
    q: string;
    prio: ClarificationQuestion['priority'];
  }> = [
    {
      regex: /(₹|\$|budget|cost|price|usd|inr)/i,
      title: 'Approved budget range & payment milestones',
      cat: 'Budget & Commercials',
      desc: 'Client request does not state a target budget or commercial cap.',
      q: 'What is your target budget range and preferred milestone payment schedule for Phase 1?',
      prio: 'critical',
    },
    {
      regex: /\b(weeks?|months?|dates?|deadline|timeline|launch|friday|q[1-4])\b/i,
      title: 'Target launch date & review milestones',
      cat: 'Timeline & Delivery',
      desc: 'No target launch date or milestone review cadence found in source message.',
      q: 'What target launch date are you aiming for, and are there external events driving that deadline?',
      prio: 'high',
    },
    {
      regex: /(auth|login|sign-in|role|admin|staff|permission|account|otp)/i,
      title: 'User roles & authentication requirements',
      cat: 'Auth & Security',
      desc: 'Missing specification of user roles, login method, and administrative permissions.',
      q: 'Which user roles need accounts (e.g., public users vs staff admins), and how should they authenticate?',
      prio: 'medium',
    },
  ];

  gapChecks.forEach((gap) => {
    if (!gap.regex.test(fullLower)) {
      const reqId = createServerId('req');
      const code = `REQ-${String(requirements.length + 1).padStart(2, '0')}`;
      requirements.push({
        id: reqId,
        projectId,
        code,
        title: gap.title,
        description: gap.desc,
        category: gap.cat,
        status: 'missing',
        provenance: 'synthetic_gap',
        evidenceRefs: [],
        uncertaintyReason: 'Dimension absent from original client message.',
        updatedAt: nowIso,
      });
      rawQuestions.push({
        id: createServerId('cq'),
        projectId,
        code: `Q-${String(rawQuestions.length + 1).padStart(2, '0')}`,
        question: gap.q,
        priority: gap.prio,
        category: gap.cat,
        impactExplanation: 'Missing baseline parameter needed for accurate project scoping.',
        linkedRequirementIds: [reqId],
        status: 'open',
      });
    }
  });

  // Compare explicit total commitments only within the same currency.
  const budgetCaps = new Map<string, { amount: number; requirement: Requirement }>();
  for (const req of requirements) {
    const match = /\btotal budget (?:is capped at|must be|is)\s+(INR|USD|₹|\$)\s*([\d,]+(?:\.\d+)?)/i.exec(req.description);
    if (!match || !req.evidenceRefs[0]) continue;
    const currency = match[1].toUpperCase().replace('₹', 'INR').replace('$', 'USD');
    const amount = Number(match[2].replaceAll(',', ''));
    const previous = budgetCaps.get(currency);
    if (previous && previous.amount !== amount) {
      conflicts.push({
        id: createServerId('conf'), projectId,
        code: `CNF-${String(conflicts.length + 1).padStart(2, '0')}`,
        title: 'Conflicting total budget commitments', severity: 'high',
        explanation: 'The request gives different total budgets in the same currency. Confirm which amount applies.',
        requirementAId: previous.requirement.id, requirementBId: req.id,
        evidenceA: previous.requirement.evidenceRefs[0], evidenceB: req.evidenceRefs[0], status: 'open',
      });
    }
    budgetCaps.set(currency, { amount, requirement: req });
  }

  CONFLICT_PAIRS.forEach((pair) => {
    const reqA = requirements.find((r) => pair.patternA.test(r.description));
    const reqB =
      requirements.find((r) => r.id !== reqA?.id && pair.patternB.test(r.description)) ??
      requirements.find((r) => pair.patternB.test(r.description));
    if (reqA && reqB && reqA.evidenceRefs[0] && reqB.evidenceRefs[0]) {
      if (pair.excludeFalsePositive?.(reqA.description, reqB.description)) {
        return;
      }
      conflicts.push({
        id: createServerId('conf'),
        projectId,
        code: `CNF-${String(conflicts.length + 1).padStart(2, '0')}`,
        title: pair.title,
        severity: pair.severity,
        explanation: pair.explanation,
        requirementAId: reqA.id,
        requirementBId: reqB.id,
        evidenceA: reqA.evidenceRefs[0],
        evidenceB: reqB.evidenceRefs[0],
        status: 'open',
      });
    }
  });

  const clarificationQuestions = rankAndDeduplicateQuestions(
    rawQuestions,
    requirements,
    conflicts
  ).map((q, idx) => ({
    ...q,
    code: `Q-${String(idx + 1).padStart(2, '0')}`,
  }));

  const excluded = requirements.filter(r => isExplicitExclusion(r.description));
  const confirmedReqs = requirements.filter(r => r.status === 'confirmed' && !excluded.includes(r));
  const seenCriteriaFingerprints = new Set<string>();
  const acceptanceCriteria: AcceptanceCriterion[] = [];
  confirmedReqs
    .slice(0, 4)
    .forEach((req) => {
      const fp = `${req.code}::${req.title.toLowerCase().trim()}`;
      if (seenCriteriaFingerprints.has(fp)) return;
      seenCriteriaFingerprints.add(fp);
      acceptanceCriteria.push({
        id: createServerId('ac'),
        projectId,
        code: `AC-${String(acceptanceCriteria.length + 1).padStart(2, '0')}`,
        requirementId: req.id,
        requirementCode: req.code,
        given: `A verified user interacts with ${req.category.toLowerCase()} functionality`,
        when: `They execute "${req.title}"`,
        then: 'The system records the action accurately and displays immediate confirmation',
        verificationMethod: 'Functional verification (Deterministic Draft Suggestion)',
        provenance: 'deterministic_suggestion',
        approved: false,
      });
    });

  const budgetMatch = trimmed.match(/(₹[\d,]+|\$[\d,]+(?:k)?(?:\s*[–-]\s*\$[\d,]+k?)?)/i);
  const timelineMatch = trimmed.match(/\b(?:launch|deliver(?:y)?|deadline|timeline|go live|complete|ship|finish|ready)\b[\s:,-]*(?:(?:target|is|the|site|project|website|app)\s+)*(?:in\s+|within\s+|by\s+)?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:weeks?|months?|days?)\b|\b(?:launch|deliver|go live|ship)\s+next month\b/i);

  return {
    id: projectId,
    name: input.projectName.trim(),
    clientName: input.clientName.trim() || 'Client Stakeholder',
    domainTag: input.domainTag.trim() || 'Custom Request',
    createdAt: nowIso,
    isSyntheticFixture: false,
    analysisMode: 'deterministic_fallback',
    sourceMessages: [
      {
        id: msgId,
        projectId,
        senderLabel: input.clientName.trim() || 'Client Request',
        channel: 'form',
        receivedAt: nowIso.slice(0, 16).replace('T', ' '),
        originalText: trimmed,
        isPrimary: true,
        isSyntheticFixture: false,
      },
    ],
    requirements,
    clarificationQuestions,
    clarificationReplies: [],
    proposedChanges: [],
    approvedBaseline: null,
    conflicts,
    scopeChanges,
    acceptanceCriteria,
    finalBrief: {
      overview: `Project brief for ${input.projectName.trim()} extracted deterministically (${confirmedReqs.length} confirmed, ${requirements.filter((r) => r.status === 'unclear').length} unclear, ${requirements.filter((r) => r.status === 'missing').length} missing items).`,
      overviewProvenance: 'deterministic_suggestion',
      objectives: confirmedReqs.slice(0, 4).map((req) => ({
        id: createServerId('obj'),
        text: req.title,
        derivedFrom: 'title',
        provenance: 'source_backed',
        sourceEvidenceCode: req.code,
      })),
      deliverables: confirmedReqs.slice(0, 4).map((req) => ({
        id: createServerId('del'),
        text: `${req.category}: ${req.title}`,
        derivedFrom: 'category-title',
        provenance: 'source_backed',
        sourceEvidenceCode: req.code,
      })),
      inScope: confirmedReqs.map((req) => ({
        id: createServerId('in'),
        text: req.title,
        derivedFrom: 'title',
        provenance: 'source_backed',
        sourceEvidenceCode: req.code,
      })),
      outOfScope: [
        ...excluded.map(r => ({
          id: createServerId('out'), text: r.description, provenance: 'source_backed' as const, sourceEvidenceCode: r.code,
        })),
        {
          id: createServerId('out'),
          text: 'Unconfirmed add-ons or Phase 2 enhancements pending clarification sign-off',
          provenance: 'deterministic_suggestion',
        },
      ],
      timeline: timelineMatch ? 'Requested target: ' + timelineMatch[0] : 'Pending client confirmation',
      timelineProvenance: timelineMatch ? 'source_backed' : 'deterministic_suggestion',
      budget: budgetMatch ? budgetMatch[0].replace(/,+$/, '') : 'Pending client confirmation',
      budgetProvenance: budgetMatch ? 'source_backed' : 'deterministic_suggestion',
      dependencies: [
        {
          id: createServerId('dep'),
          text: 'Client sign-off on open clarification questions prior to sprint kickoff',
          provenance: 'deterministic_suggestion',
        },
      ],
    },
    activityLog: [
      {
        id: createServerId('act'),
        projectId,
        timestamp: nowIso.slice(0, 16).replace('T', ' '),
        actor: 'Deterministic Fallback Engine',
        summary: `Extracted ${requirements.length} requirements, ${clarificationQuestions.length} ranked questions, and ${conflicts.length} potential conflicts.`,
        targetPage: 'workspace',
        kind: 'analysis',
      },
    ],
  };
}

export function generateClarificationDiffDeterministic(
  input: z.infer<typeof ClarificationDiffRequestSchema>
): { proposedChange: ProposedChange; reply: ClarificationReply } {
  const replyText = input.replyText.trim();
  const reply: ClarificationReply = {
    id: createServerId('rep'),
    projectId: input.projectId,
    questionId: input.question.id,
    replyText,
    receivedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    isSyntheticFixture: false,
  };

  const isDeferring = /(phase 2|defer|postpone|exclude|out of scope|keep.*simple|stick to)/i.test(
    replyText
  );
  const contradicts = /(contradict|actually no|ignore earlier|instead of (?:the |our )?(?:previous|original|agreed|approved)|cancel)/i.test(replyText);

  const budgetMatch = replyText.match(/(₹[\d,]+|\$[\d,]+k?)/i);
  const timelineMatch = replyText.match(
    /(december\s+\d+|\d+\s+weeks?|\d+\s+days?|january\s+\d+|by\s+[a-z]+\s+\d+)/i
  );

  const briefFieldUpdates: ProposedChange['briefFieldUpdates'] = {};
  const previousBriefFieldValues: ProposedChange['previousBriefFieldValues'] = {};

  if (budgetMatch) {
    previousBriefFieldValues.budget = input.currentBudget;
    briefFieldUpdates.budget = `${budgetMatch[0]} (Confirmed via ${input.question.code} reply)`;
  }
  if (timelineMatch) {
    previousBriefFieldValues.timeline = input.currentTimeline;
    briefFieldUpdates.timeline = `${timelineMatch[0]} (Confirmed via ${input.question.code} reply)`;
  }
  if (isDeferring) {
    briefFieldUpdates.outOfScope = [
      {
        id: createServerId('out'),
        text: `Deferred via ${input.question.code}: ${replyText}`,
        provenance: 'source_backed',
      },
    ];
  }

  const updatedDescription = isDeferring
    ? `${input.targetRequirement.description} — Clarified: Deferred optional scope; Phase 1 constrained to "${replyText}"`
    : `${input.targetRequirement.description} — Clarified: "${replyText}"`;

  const proposedChange: ProposedChange = {
    id: createServerId('diff'),
    projectId: input.projectId,
    questionId: input.question.id,
    replyId: reply.id,
    requirementId: input.targetRequirement.id,
    requirementCode: input.targetRequirement.code,
    before: {
      title: input.targetRequirement.title,
      description: input.targetRequirement.description,
      status: input.targetRequirement.status,
      category: input.targetRequirement.category,
      uncertaintyReason: input.targetRequirement.uncertaintyReason,
    },
    after: {
      title: input.targetRequirement.title,
      description: updatedDescription,
      status: contradicts ? 'unclear' : 'confirmed',
      category: input.targetRequirement.category,
      uncertaintyReason: contradicts
        ? 'Client reply introduces a potential contradiction requiring human confirmation.'
        : undefined,
    },
    newEvidenceQuote: replyText,
    briefFieldUpdates,
    previousBriefFieldValues,
    status: 'pending',
    createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    contradictsOriginal: contradicts,
    contradictionNote: contradicts
      ? 'Client reply contradicts earlier scope commitment and needs conflict review.'
      : undefined,
    analysisMode: 'deterministic_fallback',
  };

  return { proposedChange, reply };
}

const SYNONYM_EQUIVALENCE: Array<[RegExp, string]> = [
  [/\b(?:bread|loaf|loaves|pastries|items|dishes|products)\b/g, 'menu_item'],
  [/\b(?:label|tags?|badges?|markers?)\b/g, 'tag'],
  [/\b(?:dietary|vegan|vegetarian|gluten[- ]free|allergen)\b/g, 'dietary'],
  [/\b(?:prices?|pricing|cost|rates?)\b/g, 'price'],
  [/\b(?:customers?|buyers?|shoppers?|users?|visitors?)\b/g, 'user'],
  [/\b(?:browse|see|view|display|show|list)\b/g, 'browse'],
  [/\b(?:catalog|menu|storefront|inventory)\b/g, 'catalog'],
  [/\b(?:pre-?orders?|reserve|bookings?|appointments?)\b/g, 'preorder'],
  [/\b(?:card|stripe|razorpay|credit|debit|payment)\b/g, 'payment'],
  [/\b(?:bakers?|staff|admins?|employees?)\b/g, 'staff'],
  [/\b(?:sold out|out of stock|unavailable|inventory toggle)\b/g, 'soldout'],
];

function canonicalConceptSet(text: string): Set<string> {
  let normalized = text.toLowerCase();
  for (const [pattern, replacement] of SYNONYM_EQUIVALENCE) {
    normalized = normalized.replace(pattern, ` ${replacement} `);
  }
  return normalizeSemanticTokens(normalized);
}

export function detectScopeCreepDeterministic(
  input: z.infer<typeof ScopeCreepRequestSchema>
): ScopeChange {
  const trimmed = input.followUpText.trim();
  const followUpConcepts = canonicalConceptSet(trimmed);

  let bestReq: (typeof input.existingRequirements)[number] | null = null;
  let bestSimilarity = 0;

  let exactMatch = false;
  for (const req of input.approvedBaseline?.approvedRequirements ?? input.existingRequirements) {
    if (input.approvedBaseline && !input.approvedBaseline.approvedRequirementIds.includes(req.id)) continue;
    if ([req.description, req.title].some(text => text.trim().toLowerCase() === trimmed.toLowerCase())) {
      bestReq = req;
      exactMatch = true;
      break;
    }
    const reqConcepts = canonicalConceptSet(`${req.title} ${req.description}`);
    const sim = jaccardTokenSimilarity(followUpConcepts, reqConcepts);
    // Also count overlap ratio relative to followUpConcepts
    let overlapCount = 0;
    for (const c of followUpConcepts) {
      if (reqConcepts.has(c)) overlapCount += 1;
    }
    const followUpCoverage =
      followUpConcepts.size > 0 ? overlapCount / followUpConcepts.size : 0;
    const combined = Math.max(sim, followUpCoverage * 0.85);
    if (combined > bestSimilarity) {
      bestSimilarity = combined;
      bestReq = req;
    }
  }

  const isModificationVerb = /(?:instead|replace|change|expand|also support|additionally|also add|plus)/i.test(
    trimmed
  );
  const isHighRiskKeyword =
    /(3d|mobile app|ios app|android app|marketplace|video|multi-language|translation|ai chatbot|erp|sap|sso|analytics|gps|real-time|native)/i.test(
      trimmed
    );

  // Equivalent paraphrase of an existing requirement without introducing net-new high-risk expansion
  if (bestReq && (exactMatch || (bestSimilarity >= 0.45 && !isHighRiskKeyword))) {
    if (!exactMatch && isModificationVerb && bestSimilarity < 0.72) {
      return {
        id: createServerId('sc'),
        projectId: input.projectId,
        code: `SCP-${String(input.existingScopeChangeCount + 1).padStart(2, '0')}`,
        title: `Modification to ${bestReq.code}: ${buildSmartTitle(trimmed)}`,
        description: `Follow-up modifies existing baseline requirement ${bestReq.code} ("${bestReq.title}") and requires human sign-off.`,
        sourceQuote: trimmed,
        detectedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        impactEstimate:
          'Qualitative impact: Modifies existing baseline requirement — verify acceptance impact',
        riskLevel: 'medium',
        decision: 'pending',
        classification: 'modified',
        relatedRequirementCodes: [bestReq.code],
        analysisMode: 'deterministic_fallback',
      };
    }

    return {
      id: createServerId('sc'),
      projectId: input.projectId,
      code: `SCP-${String(input.existingScopeChangeCount + 1).padStart(2, '0')}`,
      title: `Equivalent to ${bestReq.code}: ${buildSmartTitle(trimmed)}`,
      description: `Follow-up is an equivalent rewording of existing requirement ${bestReq.code} ("${bestReq.title}") — no scope expansion detected.`,
      sourceQuote: trimmed,
      detectedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      impactEstimate: 'Qualitative impact: Minimal / covered by existing baseline scope',
      riskLevel: 'low',
      decision: 'pending',
      classification: 'existing',
      relatedRequirementCodes: [bestReq.code],
      analysisMode: 'deterministic_fallback',
    };
  }

  return {
    id: createServerId('sc'),
    projectId: input.projectId,
    code: `SCP-${String(input.existingScopeChangeCount + 1).padStart(2, '0')}`,
    title: buildSmartTitle(trimmed),
    description:
      'Follow-up client request introduces capabilities outside the locked Approved Scope Baseline and requires human triage.',
    sourceQuote: trimmed,
    detectedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    impactEstimate: isHighRiskKeyword
      ? 'Qualitative impact: High architectural & engineering workload expansion — requires human schedule/cost review'
      : 'Qualitative impact: Moderate incremental feature scope — requires human sizing',
    riskLevel: isHighRiskKeyword ? 'high' : 'medium',
    decision: 'pending',
    classification: isHighRiskKeyword ? 'scope_creep' : 'new_feature',
    relatedRequirementCodes: bestReq ? [bestReq.code] : [],
    analysisMode: 'deterministic_fallback',
  };
}

export function generateAcceptanceCriteriaDeterministic(
  input: z.infer<typeof AcceptanceCriteriaRequestSchema>
): AcceptanceCriterion[] {
  const existingSet = new Set(input.existingRequirementIds);
  const missingForConfirmed = input.requirements.filter(
    (r) => r.status === 'confirmed' && !existingSet.has(r.id)
  );
  const candidates =
    missingForConfirmed.length > 0
      ? missingForConfirmed.slice(0, 4)
      : input.requirements.filter((r) => r.status === 'confirmed').slice(0, 2);

  return candidates.map((req, index) => ({
    id: createServerId('ac'),
    projectId: input.projectId,
    code: `AC-${String(input.existingCriteriaCount + index + 1).padStart(2, '0')}`,
    requirementId: req.id,
    requirementCode: req.code,
    given: `Preconditions for "${req.title}" are met in a staging environment`,
    when: `The target user completes the primary ${req.category.toLowerCase()} action`,
    then: `The outcome matches "${req.description.slice(0, 85)}" with persisted state and clear user feedback`,
    verificationMethod: 'QA checklist verification (Deterministic Draft Suggestion)',
    provenance: 'deterministic_suggestion',
    approved: false,
  }));
}
