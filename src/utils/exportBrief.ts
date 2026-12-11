import { reviewedBrief, clarificationSummary, criterionEligible } from './briefReview';
import { Project, SuggestionProvenance } from '../types/briefready';
import { calculateScopeReadiness } from './scoring';

function formatProvenanceTag(provenance: SuggestionProvenance): string {
  switch (provenance) {
    case 'user_authored':
      return '[Human-authored]';
    case 'source_backed':
      return '[Confirmed Source]';
    case 'gemini_suggestion':
      return '[Gemini Draft Suggestion]';
    case 'deterministic_suggestion':
      return '[Deterministic Draft]';
    default:
      return '[Suggested / Draft]';
  }
}

export function exportProjectBriefAsMarkdown(project: Project): string {
  const score = calculateScopeReadiness(project);
  const confirmedReqs = project.requirements.filter((r) => r.status === 'confirmed');
  const openQuestions = project.clarificationQuestions.filter((q) => q.status === 'open');
  const brief = reviewedBrief(project);

  const lines: string[] = [];
  lines.push(`# ${project.name} — Project Brief`);
  lines.push(
    `Client: ${project.clientName} | Scope Readiness: ${score.score}/100 (${score.band})`
  );
  lines.push(`> Indicator Note: ${score.indicatorNote}`);
  if (project.isSyntheticFixture) {
    lines.push(
      `> Note: Generated from synthetic demonstration fixture. Not live AI output.`
    );
  } else if (project.analysisMode === 'deterministic_fallback') {
    lines.push(
      `> Note: Generated using deterministic fallback rules (not genuine Gemini AI output).`
    );
  } else if (project.analysisMode === 'gemini_live') {
    lines.push(
      `> Note: Analyzed using Gemini (${project.analysisModel ?? 'server-configured model'}) with deterministic quote verification.`
    );
  }
  lines.push('');

  lines.push(`## 1. Project Overview ${formatProvenanceTag(brief.overviewProvenance)}`);
  lines.push(brief.overview);
  lines.push('');

  lines.push('## 2. Objectives');
  brief.objectives.forEach((item) => {
    lines.push(`- ${item.text} ${formatProvenanceTag(item.provenance)}`);
  });
  lines.push('');

  lines.push('## 3. Confirmed Requirements (Evidence-Backed)');
  if (confirmedReqs.length === 0) {
    lines.push('- No confirmed requirements yet.');
  } else {
    confirmedReqs.forEach((req) => {
      const quote = req.evidenceRefs[0]?.quote
        ? ` — Evidence: "${req.evidenceRefs[0].quote}"`
        : ' — [Unverified]';
      lines.push(
        `- **${req.code} (${req.category})**: ${req.title} — ${req.description}${quote}`
      );
    });
  }
  lines.push('');

  lines.push('## 4. Deliverables');
  brief.deliverables.forEach((item) => {
    lines.push(`- ${item.text} ${formatProvenanceTag(item.provenance)}`);
  });
  lines.push('');

  lines.push('## 5. Scope Boundaries');
  lines.push('### In-Scope');
  brief.inScope.forEach((item) => {
    lines.push(`- ${item.text} ${formatProvenanceTag(item.provenance)}`);
  });
  lines.push('');
  lines.push('### Out-of-Scope');
  brief.outOfScope.forEach((item) => {
    lines.push(`- ${item.text} ${formatProvenanceTag(item.provenance)}`);
  });
  lines.push('');

  lines.push(`## 6. Timeline ${formatProvenanceTag(brief.timelineProvenance)}`);
  lines.push(brief.timeline);
  lines.push('');

  lines.push(`## 7. Budget ${formatProvenanceTag(brief.budgetProvenance)}`);
  lines.push(brief.budget);
  lines.push('');

  lines.push('## 8. Dependencies');
  brief.dependencies.forEach((item) => {
    lines.push(`- ${item.text} ${formatProvenanceTag(item.provenance)}`);
  });
  lines.push('');

  lines.push('## 9. Unresolved Clarification Questions');
  lines.push('- ' + clarificationSummary(project));
  if (openQuestions.length) {
    openQuestions.forEach((q) => {
      lines.push(
        `- [${q.priority.toUpperCase()}] ${q.code}: ${q.question} (Impact: ${q.impactExplanation})`
      );
    });
  }
  lines.push('');

  lines.push('## 10. Smart Acceptance Criteria');
  project.acceptanceCriteria.forEach((ac) => {
    const status = !criterionEligible(ac, project.requirements) ? '[Blocked pending requirement review]' : ac.approved ? '[Approved]' : formatProvenanceTag(ac.provenance);
    lines.push(
      `- **${ac.code}** ${status} (${ac.requirementCode ?? 'General'}): Given ${ac.given}, when ${ac.when}, then ${ac.then}. Verification: ${ac.verificationMethod}`
    );
  });

  return lines.join('\n');
}

export function exportProjectBriefAsPlainText(project: Project): string {
  return exportProjectBriefAsMarkdown(project)
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/\*\*/g, '')
    .replace(/^>\s+/gm, '');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
