import React, { useReducer, useState } from 'react';
import {
  advanceDemo, demoImpact, demoPlan, exportDemoPlan, DEMO_EDGES, DEMO_REPLIES,
  DEMO_REQUIREMENTS, INITIAL_DEMO,
} from '../data/judgeDemo';

export function JudgeDemo() {
  const [started, setStarted] = useState(false);
  const [state, dispatch] = useReducer(advanceDemo, INITIAL_DEMO);
  const impact = demoImpact(state);
  const nextEdge = DEMO_EDGES[state.edges];
  function download(format: 'csv' | 'json') {
    const content = exportDemoPlan(state, format);
    if (content === null) return;
    const href = URL.createObjectURL(new Blob([content], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = `briefready-synthetic-judge-plan.${format}`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  return (
    <section aria-labelledby="judge-demo-heading" className="swiss-card space-y-4 bg-[var(--surface)]">
      <p className="swiss-label">Round 3 · No sign-in required</p>
      <h2 id="judge-demo-heading" className="font-display text-2xl font-semibold text-[var(--ink)]">Round 3 Judge Demo</h2>
      <p className="text-sm text-[var(--ink-muted)]">
        Try all three improvements with the Crumb &amp; Hearth bakery example. This is a simulation in your browser:
        it does not use private projects, real accounts, or live AI. Drafted tests are not executed.
      </p>
      {!started ? (
        <button type="button" className="btn-swiss-primary" onClick={() => setStarted(true)}>Start judge walkthrough</button>
      ) : (
        <div className="space-y-5 text-sm text-[var(--ink)]">
          <button type="button" className="btn-swiss-secondary" onClick={() => dispatch({ type: 'reset' })}>Reset judge demo</button>
          <section aria-labelledby="judge-connect" className="space-y-3 border-t border-[var(--border)] pt-4">
            <h3 id="judge-connect" className="font-display text-lg font-semibold">1. BriefReady Connect</h3>
            <blockquote className="border-l-2 border-[var(--accent)] pl-3">Synthetic request: “Show dietary labels next to menu prices. What should we show if a label has not been verified?”</blockquote>
            <div role="group" aria-label="Simulated client reply" className="flex flex-wrap gap-2">
              {DEMO_REPLIES.map((reply, index) => (
                <button key={reply} type="button" className="btn-swiss-secondary whitespace-normal text-left"
                  aria-pressed={state.reply === index} disabled={state.signed}
                  onClick={() => dispatch({ type: 'reply', choice: index === 0 ? 0 : 1 })}>{reply}</button>
              ))}
            </div>
            <p aria-live="polite">{state.reply === null ? 'Choose a reply to review the proposed change.' : `After: ${DEMO_REPLIES[state.reply]}`}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-swiss-secondary" disabled={state.reply === null || state.signed} onClick={() => dispatch({ type: 'sign' })}>{state.signed ? 'Client signed off' : 'Simulate client sign-off'}</button>
              <button type="button" className="btn-swiss-primary" disabled={!state.signed || state.approved} onClick={() => dispatch({ type: 'approve' })}>{state.approved ? 'Manager approved' : 'Simulate manager approval'}</button>
            </div>
          </section>
          <section aria-labelledby="judge-impact" className="space-y-3 border-t border-[var(--border)] pt-4">
            <h3 id="judge-impact" className="font-display text-lg font-semibold">2. ImpactGraph AI</h3>
            <p>Approve the sample dependencies to trace where the menu-label change goes next. A → B means B depends on A.</p>
            <ul className="space-y-1">
              {DEMO_EDGES.map((e, i) => <li key={e.to}>{e.from} → {e.to}: {state.edges > i ? 'Approved in simulation' : 'Proposed'}</li>)}
            </ul>
            <button type="button" className="btn-swiss-primary" disabled={!state.approved || !nextEdge} onClick={() => dispatch({ type: 'edge' })}>{nextEdge ? `Approve ${nextEdge.from} → ${nextEdge.to}` : 'All sample dependencies approved'}</button>
            {state.approved && <p aria-live="polite">
              Direct impact: {impact.direct.join(', ') || 'None yet'}. Indirect impact: {impact.indirect.join(', ') || 'None yet'}.
              {' '}Unchanged example: REQ-04 ({DEMO_REQUIREMENTS['REQ-04']}).
            </p>}
          </section>
          <section aria-labelledby="judge-plan" className="space-y-3 border-t border-[var(--border)] pt-4">
            <h3 id="judge-plan" className="font-display text-lg font-semibold">3. Brief2Build AI</h3>
            <p>Generate a draft plan for the changed requirement and its affected dependents, review it, and export the result.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-swiss-primary" disabled={state.edges !== DEMO_EDGES.length || state.plan !== 'none'} onClick={() => dispatch({ type: 'generate' })}>Generate draft plan</button>
              <button type="button" className="btn-swiss-secondary" disabled={state.plan !== 'draft'} onClick={() => dispatch({ type: 'review' })}>{state.plan === 'reviewed' ? 'Plan reviewed' : 'Mark plan reviewed'}</button>
            </div>
            <ul aria-live="polite" className="space-y-2">
              {demoPlan(state).map(i => <li key={i.requirement} className="rounded-lg border border-[var(--border)] p-3">
                <strong>{i.requirement}</strong> {i.task}<br />
                <span className="text-[var(--ink-muted)]">{i.testExecution}: {i.test}</span>
              </li>)}
            </ul>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-swiss-secondary" disabled={state.plan !== 'reviewed'} onClick={() => download('csv')}>Export demo CSV</button>
              <button type="button" className="btn-swiss-secondary" disabled={state.plan !== 'reviewed'} onClick={() => download('json')}>Export demo JSON</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
