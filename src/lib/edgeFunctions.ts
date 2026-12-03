/**
 * invokeEdgeFunction: use this for EVERY edge function call.
 *
 * Do not call fetch() against an edge function invoke URL directly -- the raw
 * envelope has three traps (see the file header) and this helper handles all of
 * them:
 *
 *   - wraps the body as { params }
 *   - unwraps the payload from the runner's { result, logs, durationMs }
 *   - treats a returned { error: ... } inside result as a failure, whether the
 *     message is a string or an object
 *   - ALWAYS throws a real Error with a readable message, never a raw object
 *     (so the UI can never render "Error [object Object]")
 */
export interface EdgeFunctionEnvelope<T = unknown> {
  result?: T | null;
  logs?: string[];
  durationMs?: number;
  /** Set by the runner only when the function THREW. */
  error?: unknown;
  status?: number;
}

/**
 * Pull a human-readable message out of whatever shape an error arrived in.
 * Handles: a bare string, { message }, { error }, { error: { message } }, and
 * a nested Error instance. Returns null when nothing readable is present.
 */
function edgeErrorMessage(candidate: unknown): string | null {
  if (typeof candidate === 'string') {
    return candidate.trim() ? candidate.trim() : null;
  }
  if (candidate && typeof candidate === 'object') {
    const asRecord = candidate as { message?: unknown; error?: unknown };
    if (typeof asRecord.message === 'string' && asRecord.message.trim()) {
      return asRecord.message.trim();
    }
    if (asRecord.error !== undefined && asRecord.error !== null) {
      return edgeErrorMessage(asRecord.error);
    }
  }
  return null;
}

/** True for a plain object we can inspect for keys. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Call an edge function and return its payload.
 *
 * Throws an Error whose message is safe to show the user. Never throws a raw
 * object, and never returns an error envelope as if it were a success.
 */
export async function invokeEdgeFunction<T = unknown>(
  name: string,
  params: Record<string, unknown> = {},
): Promise<T> {
  const rawBase = import.meta.env.VITE_FUNCTIONS_API_URL as string | undefined;
  const anonKey = import.meta.env.VITE_DB_ANON_KEY as string | undefined;

  if (!rawBase) {
    throw new Error(
      'Edge functions are not configured for this project (VITE_FUNCTIONS_API_URL is missing).',
    );
  }

  // Trim a trailing slash without a regex, so the URL never doubles up.
  const baseUrl = rawBase.endsWith('/') ? rawBase.slice(0, -1) : rawBase;
  const url = baseUrl + '/' + encodeURIComponent(name) + '/invoke';

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(anonKey ? { apikey: anonKey } : {}),
      },
      body: JSON.stringify({ params }),
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error('Could not reach ' + name + ': ' + detail);
  }

  const text = await res.text();
  let envelope: unknown = null;
  if (text.trim()) {
    try {
      envelope = JSON.parse(text);
    } catch {
      envelope = null;
    }
  }

  // HTTP-level failure (the api-gateway itself, a proxy, or a timeout page).
  if (!res.ok) {
    throw new Error(
      edgeErrorMessage(envelope) ||
        'Edge function ' + name + ' failed (HTTP ' + res.status + ').',
    );
  }

  if (envelope === null) {
    throw new Error('Edge function ' + name + ' returned no JSON body.');
  }

  const env = envelope as EdgeFunctionEnvelope<T>;

  // The runner sets a top-level error only when the function THREW.
  if (env.error !== undefined && env.error !== null) {
    throw new Error(edgeErrorMessage(env.error) || 'Edge function ' + name + ' failed.');
  }

  const payload = env.result;

  if (isRecord(payload)) {
    // A { error } the function RETURNED -- this is the case a hand-rolled
    // caller misses, because it is inside result, not at the top level.
    const returned = payload.error;
    if (returned !== undefined && returned !== null && returned !== false) {
      throw new Error(edgeErrorMessage(returned) || 'Edge function ' + name + ' failed.');
    }
    // Some functions signal failure as { ok: false } with no error field.
    if (payload.ok === false) {
      throw new Error(edgeErrorMessage(payload) || 'Edge function ' + name + ' failed.');
    }
  }

  return (payload === undefined ? null : payload) as T;
}
