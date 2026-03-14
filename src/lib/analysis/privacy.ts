import type { HarEntry, HarHeader, HarCookie } from '@/types/har';

// Sensitive header names (case-insensitive)
const SENSITIVE_HEADERS = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-auth-token',
  'x-csrf-token',
  'x-xsrf-token',
  'api-key',
  'apikey',
  'access-token',
  'refresh-token',
  'bearer',
  'x-access-token',
  'x-refresh-token',
  'x-session-id',
  'session-id',
  'x-session-token',
  'proxy-authorization',
  'www-authenticate',
]);

// Patterns to detect sensitive values
const SENSITIVE_PATTERNS = [
  /^Bearer\s+.+$/i,
  /^Basic\s+.+$/i,
  /^api[-_]?key[=:]\s*.+$/i,
  /^token[=:]\s*.+$/i,
  /password/i,
  /secret/i,
  /private[-_]?key/i,
];

// Redaction placeholder
const REDACTED = '[REDACTED]';

// Check if a header is sensitive
export function isSensitiveHeader(name: string, value: string): boolean {
  const lowerName = name.toLowerCase();

  // Check header name
  if (SENSITIVE_HEADERS.has(lowerName)) {
    return true;
  }

  // Check for partial matches
  if (
    lowerName.includes('auth') ||
    lowerName.includes('token') ||
    lowerName.includes('secret') ||
    lowerName.includes('key') ||
    lowerName.includes('password') ||
    lowerName.includes('credential')
  ) {
    return true;
  }

  // Check value patterns
  for (const pattern of SENSITIVE_PATTERNS) {
    if (pattern.test(value)) {
      return true;
    }
  }

  return false;
}

// Redact sensitive headers
export function redactHeaders(headers: HarHeader[]): HarHeader[] {
  return headers.map((header) => {
    if (isSensitiveHeader(header.name, header.value)) {
      return { ...header, value: REDACTED };
    }
    return header;
  });
}

// Redact cookies
export function redactCookies(cookies: HarCookie[]): HarCookie[] {
  return cookies.map((cookie) => ({
    ...cookie,
    value: REDACTED,
  }));
}

// Redact sensitive data in request body
export function redactRequestBody(text: string | undefined, mimeType: string): string | undefined {
  if (!text) return text;

  // Try to parse as JSON and redact sensitive fields
  if (mimeType.includes('json')) {
    try {
      const parsed = JSON.parse(text);
      const redacted = redactJsonObject(parsed);
      return JSON.stringify(redacted, null, 2);
    } catch {
      // If not valid JSON, return as-is
      return text;
    }
  }

  // For form data, redact password fields
  if (mimeType.includes('form')) {
    return text.replace(
      /(password|secret|token|key|auth)=[^&]*/gi,
      `$1=${REDACTED}`
    );
  }

  return text;
}

// Redact sensitive fields in JSON object
function redactJsonObject(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;

  if (Array.isArray(obj)) {
    return obj.map(redactJsonObject);
  }

  if (typeof obj === 'object') {
    const result: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      const lowerKey = key.toLowerCase();

      // Check if key suggests sensitive data
      if (
        lowerKey.includes('password') ||
        lowerKey.includes('secret') ||
        lowerKey.includes('token') ||
        lowerKey.includes('key') ||
        lowerKey.includes('auth') ||
        lowerKey.includes('credential') ||
        lowerKey === 'apikey' ||
        lowerKey === 'api_key'
      ) {
        result[key] = REDACTED;
      } else {
        result[key] = redactJsonObject(value);
      }
    }

    return result;
  }

  return obj;
}

// Redact entire entry
export function redactEntry(entry: HarEntry, showSensitive: boolean): HarEntry {
  if (showSensitive) {
    return entry;
  }

  return {
    ...entry,
    request: {
      ...entry.request,
      headers: redactHeaders(entry.request.headers),
      cookies: redactCookies(entry.request.cookies),
      postData: entry.request.postData
        ? {
            ...entry.request.postData,
            text: redactRequestBody(
              entry.request.postData.text,
              entry.request.postData.mimeType
            ),
          }
        : undefined,
    },
    response: {
      ...entry.response,
      headers: redactHeaders(entry.response.headers),
      cookies: redactCookies(entry.response.cookies),
    },
  };
}

// Get list of sensitive headers found in entry
export function getSensitiveHeadersInEntry(entry: HarEntry): string[] {
  const sensitiveHeaders: string[] = [];

  entry.request.headers.forEach((header) => {
    if (isSensitiveHeader(header.name, header.value)) {
      sensitiveHeaders.push(`Request: ${header.name}`);
    }
  });

  entry.response.headers.forEach((header) => {
    if (isSensitiveHeader(header.name, header.value)) {
      sensitiveHeaders.push(`Response: ${header.name}`);
    }
  });

  return sensitiveHeaders;
}

// Count sensitive items in HAR
export function countSensitiveItems(entries: HarEntry[]): {
  headers: number;
  cookies: number;
  bodies: number;
} {
  let headers = 0;
  let cookies = 0;
  let bodies = 0;

  entries.forEach((entry) => {
    // Count request headers
    entry.request.headers.forEach((header) => {
      if (isSensitiveHeader(header.name, header.value)) {
        headers++;
      }
    });

    // Count response headers
    entry.response.headers.forEach((header) => {
      if (isSensitiveHeader(header.name, header.value)) {
        headers++;
      }
    });

    // Count cookies
    cookies += entry.request.cookies.length;
    cookies += entry.response.cookies.length;

    // Check for sensitive body content
    if (entry.request.postData?.text) {
      const bodyLower = entry.request.postData.text.toLowerCase();
      if (
        bodyLower.includes('password') ||
        bodyLower.includes('secret') ||
        bodyLower.includes('token')
      ) {
        bodies++;
      }
    }
  });

  return { headers, cookies, bodies };
}
