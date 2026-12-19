import "server-only";

type LogLevel = "info" | "warn" | "error";

const SENSITIVE_KEY_PATTERN =
  /(password|secret|token|key|authorization|cookie|email)/i;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      output[key] = SENSITIVE_KEY_PATTERN.test(key) ? "[redacted]" : redact(nested);
    }
    return output;
  }
  return value;
}

/**
 * Emits one structured JSON log line for server-side observability.
 * Never pass raw request bodies, credentials or user secrets.
 */
export function logEvent(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown> = {},
): void {
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(redact(fields) as Record<string, unknown>),
  };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}
