/** In-memory synthetic preview. This module must not import an API or project store. */
export const DEMO_REQUIREMENTS = {
  'REQ-01': 'Show dietary labels on the menu',
  'REQ-02': 'Carry the label into the pre-order preview',
  'REQ-03': 'Keep the order summary consistent',
  'REQ-04': 'Show the bakery opening hours',
} as const;
type Requirement = keyof typeof DEMO_REQUIREMENTS;
const EDGES = [
  { from: 'REQ-01', to: 'REQ-02' },
  { from: 'REQ-02', to: 'REQ-03' },
] as const;
export const DEMO_EDGES = EDGES;
export const DEMO_REPLIES = [
  'Show “Dietary information pending” until the bakery verifies the label.',
  'Hide the unverified label until the bakery verifies it.',
] as const;
type ReplyIndex = 0 | 1;
export interface DemoState {
  reply: ReplyIndex | null;
  signed: boolean;
  approved: boolean;
  edges: number;
  plan: 'none' | 'draft' | 'reviewed';
}
export const INITIAL_DEMO: DemoState = { reply: null, signed: false, approved: false, edges: 0, plan: 'none' };
export type DemoAction =
  | { type: 'reply'; choice: ReplyIndex }
  | { type: 'sign' | 'approve' | 'edge' | 'generate' | 'review' | 'reset' };

export function advanceDemo(state: DemoState, action: DemoAction): DemoState {
  switch (action.type) {
    case 'reset': return INITIAL_DEMO;
    case 'reply': return !state.signed ? { ...state, reply: action.choice } : state;
    case 'sign': return state.reply !== null && !state.signed ? { ...state, signed: true } : state;
    case 'approve': return state.signed && !state.approved ? { ...state, approved: true } : state;
    case 'edge': return state.approved && state.edges < EDGES.length ? { ...state, edges: state.edges + 1 } : state;
    case 'generate': return state.edges === EDGES.length && state.plan === 'none' ? { ...state, plan: 'draft' } : state;
    case 'review': return state.plan === 'draft' ? { ...state, plan: 'reviewed' } : state;
  }
}

export function demoImpact(state: DemoState) {
  const approved = EDGES.slice(0, state.edges);
  const changed: Requirement = 'REQ-01';
  const direct = approved.filter(e => e.from === changed).map(e => e.to);
  const visited = new Set<Requirement>([changed, ...direct]);
  const queue: Requirement[] = [...direct];
  const indirect: Requirement[] = [];
  while (queue.length) {
    const current = queue.shift()!;
    for (const edge of approved) {
      if (edge.from !== current || visited.has(edge.to)) continue;
      visited.add(edge.to);
      indirect.push(edge.to);
      queue.push(edge.to);
    }
  }
  return { changed, direct, indirect, unaffected: (Object.keys(DEMO_REQUIREMENTS) as Requirement[]).filter(id => !visited.has(id)) };
}

export function demoPlan(state: DemoState) {
  if (state.plan === 'none' || state.reply === null) return [];
  const impact = demoImpact(state);
  const decision = DEMO_REPLIES[state.reply];
  return [impact.changed, ...impact.direct, ...impact.indirect].map(id => ({
    requirement: id,
    task: `${DEMO_REQUIREMENTS[id]}. Apply the approved synthetic decision: ${decision}`,
    test: `With an unverified item, check that ${id} follows the approved synthetic decision.`,
    review: state.plan,
    testExecution: 'Drafted, not run',
  }));
}

export function exportDemoPlan(state: DemoState, format: 'csv' | 'json') {
  const items = demoPlan(state);
  if (state.plan !== 'reviewed' || !items.length) return null;
  if (format === 'json') return JSON.stringify({ provenance: 'Synthetic simulation; no live AI or private workspace', scenario: 'Crumb & Hearth Bakery', items }, null, 2);
  const cell = (value: string) => `"${value.replace(/"/g, '""')}"`;
  return [
    ['provenance', 'requirement', 'task', 'drafted_test', 'review', 'test_execution'],
    ...items.map(i => ['Synthetic simulation', i.requirement, i.task, i.test, i.review, i.testExecution]),
  ].map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
