/**
 * Lightweight string-level sanitizer for redacting secrets before sending content to external APIs.
 * Handles Bearer tokens, API key patterns, JWTs, and basic auth in URLs.
 */

const VALUE_SANITIZATION_PATTERNS: Array<{
  pattern: RegExp;
  replace: (substring: string, ...args: unknown[]) => string;
}> = [
  // Bearer tokens
  {
    pattern: /\b(Bearer\s+)[A-Za-z0-9\-_.]+/gi,
    replace: (match: string) => match.split(/\s+/)[0] + " [REDACTED]",
  },
  // Common API key patterns: sk-xxx, pk-xxx, api-xxx, key-xxx
  {
    pattern: /\b(sk|pk|api|key)[-_][A-Za-z0-9\-_]{8,}\b/gi,
    replace: (match: string) => match.substring(0, 3) + "[REDACTED]",
  },
  // JWT-like tokens
  {
    pattern: /\beyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\b/g,
    replace: () => "[JWT-REDACTED]",
  },
  // Basic auth in URLs: user:pass@host
  {
    pattern: /:\/\/([^:@\s]+):([^@\s]+)@/g,
    replace: (_match: string, ...args: unknown[]) => `://${args[0]}:[REDACTED]@`,
  },
];

export const sanitizeStringValue = (value: string): string => {
  let result = value;
  for (const { pattern, replace } of VALUE_SANITIZATION_PATTERNS) {
    pattern.lastIndex = 0;
    result = result.replace(pattern, replace);
  }
  return result;
};
