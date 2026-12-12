export interface ServerConfig {
  demoOnly?: boolean;
  port: number;
  geminiApiKey: string | undefined;
  geminiModel: string;
  modelAllowlisted: boolean;
  modelValidationError?: string;
  requestTimeoutMs: number;
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
  dailyGeminiRequestLimit: number;
}

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

/**
 * Explicit allowlist of verified free-tier text/JSON models.
 * Paid-only, multimodal-billed, and deprecated models are rejected safely.
 */
export const VERIFIED_FREE_TIER_MODELS: ReadonlySet<string> = new Set([
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
]);

export interface FreeTierModelResolution {
  model: string;
  allowlisted: boolean;
  error?: string;
}

export function resolveAllowlistedFreeTierModel(
  requestedModel: string | undefined
): FreeTierModelResolution {
  const candidate = (requestedModel ?? '').trim();
  if (!candidate) {
    return {
      model: DEFAULT_GEMINI_MODEL,
      allowlisted: true,
    };
  }

  if (VERIFIED_FREE_TIER_MODELS.has(candidate)) {
    return {
      model: candidate,
      allowlisted: true,
    };
  }

  return {
    model: candidate,
    allowlisted: false,
    error: `Configured model "${candidate}" is not in the verified free-tier allowlist (${Array.from(
      VERIFIED_FREE_TIER_MODELS
    ).join(', ')}). Refusing to invoke unverified or paid-tier models.`,
  };
}

export function getServerConfig(): ServerConfig {
  const demoOnly = process.env.BRIEFREADY_DEMO_ONLY === 'true';
  const rawKey = demoOnly ? undefined : process.env.GEMINI_API_KEY?.trim();
  const geminiApiKey =
    rawKey && rawKey !== 'MY_GEMINI_API_KEY' && rawKey.length > 0 ? rawKey : undefined;

  const port = Number(process.env.PORT) || 3000;
  // GEMINI_DAILY_REQUEST_LIMIT (or legacy alias GEMINI_DAILY_BUDGET) is strictly a daily request count cap, not financial spend.
  const rawDailyLimit =
    process.env.GEMINI_DAILY_REQUEST_LIMIT ?? process.env.GEMINI_DAILY_BUDGET;
  const dailyGeminiRequestLimit = rawDailyLimit === undefined ? (process.env.NODE_ENV === 'production' ? 0 : 250) :
    /^\d+$/.test(rawDailyLimit) && Number.isSafeInteger(Number(rawDailyLimit)) ? Number(rawDailyLimit) : 0;

  const modelResolution = resolveAllowlistedFreeTierModel(process.env.GEMINI_MODEL);

  return {
    demoOnly,
    port,
    geminiApiKey,
    geminiModel: modelResolution.model,
    modelAllowlisted: modelResolution.allowlisted,
    modelValidationError: modelResolution.error,
    requestTimeoutMs: 25_000,
    rateLimitWindowMs: 60_000,
    rateLimitMaxRequests: 30,
    dailyGeminiRequestLimit: demoOnly ? 0 : dailyGeminiRequestLimit,
  };
}
