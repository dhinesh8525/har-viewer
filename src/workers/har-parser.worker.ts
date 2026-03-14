// HAR Parser Web Worker
// This worker handles parsing of large HAR files without blocking the main thread

import type { HarFile, HarEntry, ParsedHarResult, ResourceType } from '@/types/har';

// Message types
interface ParseMessage {
  type: 'parse';
  payload: string;
}

interface ProgressMessage {
  type: 'progress';
  progress: number;
}

interface ResultMessage {
  type: 'result';
  result: ParsedHarResult;
}

interface ErrorMessage {
  type: 'error';
  error: string;
}

type WorkerMessage = ParseMessage;
type WorkerResponse = ProgressMessage | ResultMessage | ErrorMessage;

// Determine resource type from MIME type and URL
function getResourceType(entry: HarEntry): ResourceType {
  const mimeType = entry.response?.content?.mimeType?.toLowerCase() || '';
  const url = entry.request?.url?.toLowerCase() || '';

  if (mimeType.includes('text/html') || mimeType.includes('application/xhtml')) {
    return 'document';
  }
  if (mimeType.includes('text/css')) {
    return 'stylesheet';
  }
  if (mimeType.includes('javascript')) {
    return 'script';
  }
  if (mimeType.includes('application/json') || mimeType.includes('text/json')) {
    return 'xhr';
  }
  if (mimeType.includes('image/') || url.match(/\.(png|jpg|jpeg|gif|webp|svg|ico|bmp)(\?|$)/i)) {
    return 'image';
  }
  if (mimeType.includes('font/') || mimeType.includes('application/font') ||
      url.match(/\.(woff2?|ttf|otf|eot)(\?|$)/i)) {
    return 'font';
  }
  if (mimeType.includes('video/') || mimeType.includes('audio/') ||
      url.match(/\.(mp4|webm|ogg|mp3|wav|m4a)(\?|$)/i)) {
    return 'media';
  }
  if (url.startsWith('ws://') || url.startsWith('wss://')) {
    return 'websocket';
  }
  if (mimeType.includes('application/')) {
    return 'xhr';
  }
  return 'other';
}

// Generate unique ID
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Validate and parse HAR data
function parseHarData(text: string): ParsedHarResult {
  const warnings: string[] = [];

  // Clean up text
  let cleanText = text;
  if (cleanText.charCodeAt(0) === 0xFEFF) {
    cleanText = cleanText.slice(1);
    warnings.push('Removed UTF-8 BOM');
  }

  // Parse JSON
  let data: unknown;
  try {
    data = JSON.parse(cleanText);
  } catch (error) {
    // Try to fix common issues
    try {
      const fixedText = cleanText
        .replace(/,\s*}/g, '}')
        .replace(/,\s*]/g, ']');
      data = JSON.parse(fixedText);
      warnings.push('Fixed trailing commas in JSON');
    } catch {
      return {
        success: false,
        error: `Failed to parse JSON: ${error instanceof Error ? error.message : 'Invalid JSON'}`,
      };
    }
  }

  // Validate structure
  if (!data || typeof data !== 'object') {
    return {
      success: false,
      error: 'Invalid HAR file: expected an object',
    };
  }

  const harData = data as Record<string, unknown>;

  if (!harData.log) {
    return {
      success: false,
      error: 'Invalid HAR file: missing "log" property',
    };
  }

  const log = harData.log as Record<string, unknown>;

  if (!log.entries || !Array.isArray(log.entries)) {
    return {
      success: false,
      error: 'Invalid HAR file: missing or invalid "entries" array',
    };
  }

  // Process entries
  const entries = log.entries as HarEntry[];
  const processedEntries = entries.map((entry) => {
    const processed: HarEntry = {
      ...entry,
      _id: generateId(),
      _resourceType: getResourceType(entry),
    };

    // Ensure required fields have defaults
    if (!processed.timings) {
      processed.timings = { send: 0, wait: 0, receive: 0 };
    }
    if (!processed.cache) {
      processed.cache = {};
    }
    if (!Array.isArray(processed.request?.headers)) {
      processed.request = { ...processed.request, headers: [] };
    }
    if (!Array.isArray(processed.response?.headers)) {
      processed.response = { ...processed.response, headers: [] };
    }
    if (!Array.isArray(processed.request?.cookies)) {
      processed.request = { ...processed.request, cookies: [] };
    }
    if (!Array.isArray(processed.response?.cookies)) {
      processed.response = { ...processed.response, cookies: [] };
    }

    return processed;
  });

  const harFile: HarFile = {
    log: {
      ...(harData.log as Record<string, unknown>),
      entries: processedEntries,
    } as HarFile['log'],
  };

  return {
    success: true,
    data: harFile,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

// Handle incoming messages
self.onmessage = (event: MessageEvent<WorkerMessage>) => {
  const { type, payload } = event.data;

  if (type === 'parse') {
    try {
      // Report initial progress
      self.postMessage({ type: 'progress', progress: 10 } as ProgressMessage);

      // Parse the HAR data
      const result = parseHarData(payload);

      // Report completion
      self.postMessage({ type: 'progress', progress: 100 } as ProgressMessage);
      self.postMessage({ type: 'result', result } as ResultMessage);
    } catch (error) {
      self.postMessage({
        type: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      } as ErrorMessage);
    }
  }
};

// Export for TypeScript
export {};
