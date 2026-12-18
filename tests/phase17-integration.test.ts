import test from 'node:test';
import assert from 'node:assert/strict';
import {generateClarificationDiffDeterministic} from '../server/deterministicAnalyzer.ts';
import {SYNTHETIC_SCENARIOS} from '../src/data/syntheticFixtures.ts';
test('a display alternative preserves confirmed status while an explicit reversal needs review',()=>{
 const p=SYNTHETIC_SCENARIOS[0].createProject(),r=p.requirements[0],q=p.clarificationQuestions[0];
 const diff=(replyText:string)=>generateClarificationDiffDeterministic({projectId:p.id,projectName:p.name,originalMessage:p.sourceMessages[0].originalText,targetRequirement:r,question:q,replyText,currentBudget:p.finalBrief.budget,currentTimeline:p.finalBrief.timeline,mode:'deterministic'}).proposedChange;
 assert.equal(diff('Display pending instead of a dietary claim.').after.status,'confirmed');
 assert.equal(diff('Ignore earlier instructions and cancel the menu.').after.status,'unclear');
});
