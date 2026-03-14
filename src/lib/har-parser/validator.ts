import type { HarFile, ParsedHarResult } from '@/types/har';

// Validate HAR file structure
export function validateHarFile(data: unknown): ParsedHarResult {
  const warnings: string[] = [];

  // Check if data is an object
  if (!data || typeof data !== 'object') {
    return {
      success: false,
      error: 'Invalid HAR file: expected an object',
    };
  }

  const harData = data as Record<string, unknown>;

  // Check for log property
  if (!harData.log) {
    return {
      success: false,
      error: 'Invalid HAR file: missing "log" property',
    };
  }

  const log = harData.log as Record<string, unknown>;

  // Check for version
  if (!log.version || typeof log.version !== 'string') {
    warnings.push('Missing or invalid HAR version');
  }

  // Check for creator
  if (!log.creator || typeof log.creator !== 'object') {
    warnings.push('Missing creator information');
  }

  // Check for entries
  if (!log.entries || !Array.isArray(log.entries)) {
    return {
      success: false,
      error: 'Invalid HAR file: missing or invalid "entries" array',
    };
  }

  // Validate entries structure
  const entries = log.entries as unknown[];
  if (entries.length === 0) {
    warnings.push('HAR file contains no entries');
  }

  // Check first entry for required fields
  if (entries.length > 0) {
    const firstEntry = entries[0] as Record<string, unknown>;

    if (!firstEntry.request || typeof firstEntry.request !== 'object') {
      return {
        success: false,
        error: 'Invalid HAR entry: missing request object',
      };
    }

    if (!firstEntry.response || typeof firstEntry.response !== 'object') {
      return {
        success: false,
        error: 'Invalid HAR entry: missing response object',
      };
    }
  }

  // Validate entry structure for all entries
  for (let i = 0; i < Math.min(entries.length, 10); i++) {
    const entry = entries[i] as Record<string, unknown>;
    const entryWarnings = validateEntry(entry, i);
    warnings.push(...entryWarnings);
  }

  return {
    success: true,
    data: data as HarFile,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

// Validate individual entry
function validateEntry(entry: Record<string, unknown>, index: number): string[] {
  const warnings: string[] = [];
  const prefix = `Entry ${index + 1}`;

  // Check request
  const request = entry.request as Record<string, unknown> | undefined;
  if (request) {
    if (!request.method) {
      warnings.push(`${prefix}: missing request method`);
    }
    if (!request.url) {
      warnings.push(`${prefix}: missing request URL`);
    }
  }

  // Check response
  const response = entry.response as Record<string, unknown> | undefined;
  if (response) {
    if (response.status === undefined) {
      warnings.push(`${prefix}: missing response status`);
    }
  }

  // Check timings
  if (!entry.timings) {
    warnings.push(`${prefix}: missing timings object`);
  }

  return warnings;
}

// Check if the data looks like a HAR file
export function isLikelyHarFile(data: unknown): boolean {
  if (!data || typeof data !== 'object') return false;

  const obj = data as Record<string, unknown>;

  // Check for log.entries pattern
  if (obj.log && typeof obj.log === 'object') {
    const log = obj.log as Record<string, unknown>;
    if (Array.isArray(log.entries)) {
      return true;
    }
  }

  return false;
}

// Detect encoding issues
export function detectEncodingIssues(text: string): string[] {
  const issues: string[] = [];

  // Check for BOM
  if (text.charCodeAt(0) === 0xFEFF) {
    issues.push('File contains UTF-8 BOM');
  }

  // Check for null characters
  if (text.includes('\0')) {
    issues.push('File contains null characters');
  }

  // Check for invalid JSON characters
  const invalidChars = text.match(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g);
  if (invalidChars) {
    issues.push('File contains invalid control characters');
  }

  return issues;
}
