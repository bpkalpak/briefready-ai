# BriefReady AI — Phase 2 Engineering Report

**Project**: BriefReady AI (We Code Coders Hackathon 2026)  
**Target Budget**: ₹0 additional spending

---

## 1. Existing Codebase Audit Summary
- Inspected `package.json`, `.env.example`, `.gitignore`, `vite.config.ts`, `src/types/briefready.ts`, `src/context/ProjectStoreContext.tsx`, `src/services/briefApiService.ts`, `src/utils/scoring.ts`, `src/utils/exportBrief.ts`, `src/data/syntheticFixtures.ts`, and all 7 frontend pages.
- Confirmed Phase 1 baseline compiled cleanly (`tsc --noEmit` and `vite build`) with complete in-memory project state (`ProjectStoreContext.tsx`) and deterministic client-side parsing inside `src/services/briefApiService.ts`.
- Verified runtime `@google/genai` SDK (`2.32.0` resolved) and Node.js (`v22.23.5`) support for native TypeScript execution.

## 2. Backend Endpoints Implemented
- `GET /api/health`
- `POST /api/projects/analyze`
- `POST /api/clarifications/diff`
- `POST /api/scope/detect-creep`
- `POST /api/brief/acceptance-criteria`

## 3. Gemini SDK & Model Configuration
- Integrated official `@google/genai` (`GoogleGenAI`, `Type`) with `httpOptions.headers['User-Agent'] = 'aistudio-build'`.
- Default free-tier Flash-class model: `gemini-4-hydrogen`, configurable via `GEMINI_MODEL` with automatic blocklist guard (`PAID_ONLY_MODELS`) preventing accidental use of paid-only models.

## 4. Genuine AI Capabilities & Deterministic Guardrails
- **Project Intake Analysis**: Structured extraction of requirements, ambiguity flags, missing gaps, ranked clarification questions, conflicts, scope add-ons, brief summary, and draft acceptance criteria.
- **Clarification Diff Engine**: Target-requirement isolation, contradiction flagging, and brief field delta extraction requiring explicit human approval.
- **Scope Creep Detector**: Evaluates follow-up requests against `ApprovedScopeBaseline` with qualitative impact guidance (no invented numerical costs/days) and `pending` human triage.
- **Smart Acceptance Criteria Generator**: Drafts Given/When/Then criteria always initialized as `approved: false` (`synthetic_suggestion`).
- **Evidence Validator (`server/evidenceValidator.ts`)**: Server-side substring & whitespace-normalized offset resolver verifying every model quote against source text and downgrading unsupported claims.

## 5. Security Safeguards
- Server-only `GEMINI_API_KEY` read inside `server/config.ts` (never exposed in client bundle, logs, or `/api/health`).
- Zod input/output schema validation (`server/schemas.ts` & `src/services/briefApiService.ts`).
- `64kb` Express JSON limit, `25s` timeout middleware, security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Cache-Control: no-store`), `30 req/min` sliding-window IP rate limiter, `GEMINI_DAILY_BUDGET=250` cap, XML prompt-injection tag escaping (`sanitizeUntrustedText`), and metadata-only API request logging.
