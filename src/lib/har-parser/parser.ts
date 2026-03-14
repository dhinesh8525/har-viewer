import type { HarFile, HarEntry, ParsedHarResult } from '@/types/har';
import { validateHarFile, detectEncodingIssues } from './validator';
import { getResourceType } from '@/utils/resource-type';

// Generate unique ID for entries
function generateId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Parse HAR file from string
export function parseHarString(text: string): ParsedHarResult {
  // Detect encoding issues
  const encodingIssues = detectEncodingIssues(text);

  // Clean up the text
  let cleanText = text;

  // Remove BOM if present
  if (cleanText.charCodeAt(0) === 0xFEFF) {
    cleanText = cleanText.slice(1);
  }

  // Try to parse JSON
  let data: unknown;
  try {
    data = JSON.parse(cleanText);
  } catch (error) {
    // Try to fix common JSON issues
    try {
      // Remove trailing commas
      const fixedText = cleanText
        .replace(/,\s*}/g, '}')
        .replace(/,\s*]/g, ']');
      data = JSON.parse(fixedText);
    } catch {
      return {
        success: false,
        error: `Failed to parse HAR file: ${error instanceof Error ? error.message : 'Invalid JSON'}`,
        warnings: encodingIssues,
      };
    }
  }

  // Validate HAR structure
  const validationResult = validateHarFile(data);

  if (!validationResult.success) {
    return {
      ...validationResult,
      warnings: [...(validationResult.warnings || []), ...encodingIssues],
    };
  }

  // Process and enrich entries
  const harFile = validationResult.data as HarFile;
  harFile.log.entries = processEntries(harFile.log.entries);

  return {
    success: true,
    data: harFile,
    warnings:
      encodingIssues.length > 0 || validationResult.warnings
        ? [...encodingIssues, ...(validationResult.warnings || [])]
        : undefined,
  };
}

// Process entries: add IDs, resource types, etc.
function processEntries(entries: HarEntry[]): HarEntry[] {
  return entries.map((entry, index) => {
    // Add unique ID
    const processedEntry: HarEntry = {
      ...entry,
      _id: generateId(),
    };

    // Determine resource type
    processedEntry._resourceType = getResourceType(processedEntry);

    // Ensure required fields have defaults
    if (!processedEntry.timings) {
      processedEntry.timings = {
        send: 0,
        wait: 0,
        receive: 0,
      };
    }

    if (!processedEntry.cache) {
      processedEntry.cache = {};
    }

    // Ensure headers are arrays
    if (!Array.isArray(processedEntry.request.headers)) {
      processedEntry.request.headers = [];
    }
    if (!Array.isArray(processedEntry.response.headers)) {
      processedEntry.response.headers = [];
    }

    // Ensure cookies are arrays
    if (!Array.isArray(processedEntry.request.cookies)) {
      processedEntry.request.cookies = [];
    }
    if (!Array.isArray(processedEntry.response.cookies)) {
      processedEntry.response.cookies = [];
    }

    return processedEntry;
  });
}

// Parse HAR file from File object
export async function parseHarFile(file: File): Promise<ParsedHarResult> {
  try {
    const text = await file.text();
    return parseHarString(text);
  } catch (error) {
    return {
      success: false,
      error: `Failed to read file: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

// Parse HAR file in chunks for large files (streaming)
export async function parseHarFileStreaming(
  file: File,
  onProgress?: (progress: number) => void
): Promise<ParsedHarResult> {
  const fileSize = file.size;
  const chunkSize = 1024 * 1024; // 1MB chunks
  let offset = 0;
  let text = '';

  const reader = file.stream().getReader();
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      text += decoder.decode(value, { stream: true });
      offset += value.length;

      if (onProgress) {
        onProgress(Math.min(100, (offset / fileSize) * 100));
      }
    }

    // Final decode
    text += decoder.decode();

    return parseHarString(text);
  } catch (error) {
    return {
      success: false,
      error: `Failed to read file: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

// Calculate total size of entries
export function calculateTotalSize(entries: HarEntry[]): number {
  return entries.reduce((total, entry) => {
    const responseSize =
      entry.response._transferSize ||
      entry.response.bodySize ||
      entry.response.content.size ||
      0;
    const requestSize = entry.request.bodySize || 0;
    return total + Math.max(0, responseSize) + Math.max(0, requestSize);
  }, 0);
}

// Calculate total time
export function calculateTotalTime(entries: HarEntry[]): number {
  if (entries.length === 0) return 0;

  const startTimes = entries.map((e) => new Date(e.startedDateTime).getTime());
  const endTimes = entries.map(
    (e) => new Date(e.startedDateTime).getTime() + (e.time || 0)
  );

  const minStart = Math.min(...startTimes);
  const maxEnd = Math.max(...endTimes);

  return maxEnd - minStart;
}

// Get timeline range
export function getTimelineRange(entries: HarEntry[]): {
  startTime: number;
  endTime: number;
  duration: number;
} {
  if (entries.length === 0) {
    return { startTime: 0, endTime: 0, duration: 0 };
  }

  const startTimes = entries.map((e) => new Date(e.startedDateTime).getTime());
  const endTimes = entries.map(
    (e) => new Date(e.startedDateTime).getTime() + (e.time || 0)
  );

  const startTime = Math.min(...startTimes);
  const endTime = Math.max(...endTimes);

  return {
    startTime,
    endTime,
    duration: endTime - startTime,
  };
}
