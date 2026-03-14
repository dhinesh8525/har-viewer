import { describe, it, expect } from 'vitest';
import { parseHarString, calculateTotalSize, calculateTotalTime } from './parser';
import type { HarFile, HarEntry } from '@/types/har';

// Sample HAR data for testing
const validHarJson = JSON.stringify({
  log: {
    version: '1.2',
    creator: {
      name: 'Test',
      version: '1.0',
    },
    entries: [
      {
        startedDateTime: '2024-01-01T12:00:00.000Z',
        time: 100,
        request: {
          method: 'GET',
          url: 'https://example.com/api/test',
          httpVersion: 'HTTP/1.1',
          cookies: [],
          headers: [{ name: 'Accept', value: 'application/json' }],
          queryString: [],
          headersSize: 100,
          bodySize: 0,
        },
        response: {
          status: 200,
          statusText: 'OK',
          httpVersion: 'HTTP/1.1',
          cookies: [],
          headers: [{ name: 'Content-Type', value: 'application/json' }],
          content: {
            size: 1024,
            mimeType: 'application/json',
            text: '{"data": "test"}',
          },
          redirectURL: '',
          headersSize: 100,
          bodySize: 1024,
        },
        cache: {},
        timings: {
          blocked: 10,
          dns: 20,
          connect: 30,
          send: 5,
          wait: 25,
          receive: 10,
        },
      },
    ],
  },
});

describe('HAR Parser', () => {
  describe('parseHarString', () => {
    it('should parse valid HAR JSON', () => {
      const result = parseHarString(validHarJson);

      expect(result.success).toBe(true);
      expect(result.data).toBeDefined();
      expect(result.data?.log.entries).toHaveLength(1);
    });

    it('should handle HAR with BOM', () => {
      const harWithBom = '\uFEFF' + validHarJson;
      const result = parseHarString(harWithBom);

      expect(result.success).toBe(true);
      expect(result.warnings).toContain('File contains UTF-8 BOM');
    });

    it('should fail on invalid JSON', () => {
      const result = parseHarString('{ invalid json }');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Failed to parse HAR file');
    });

    it('should fail on missing log property', () => {
      const result = parseHarString('{}');

      expect(result.success).toBe(false);
      expect(result.error).toContain('missing "log" property');
    });

    it('should fail on missing entries', () => {
      const result = parseHarString(JSON.stringify({ log: {} }));

      expect(result.success).toBe(false);
      expect(result.error).toContain('missing or invalid "entries"');
    });

    it('should add _id to entries', () => {
      const result = parseHarString(validHarJson);

      expect(result.success).toBe(true);
      expect(result.data?.log.entries[0]._id).toBeDefined();
    });

    it('should detect resource type', () => {
      const result = parseHarString(validHarJson);

      expect(result.success).toBe(true);
      expect(result.data?.log.entries[0]._resourceType).toBe('xhr');
    });

    it('should handle trailing commas in JSON', () => {
      const harWithTrailingComma = validHarJson.replace('}]}', '},]}');
      const result = parseHarString(harWithTrailingComma);

      expect(result.success).toBe(true);
    });
  });

  describe('calculateTotalSize', () => {
    it('should calculate total size of entries', () => {
      const entries: HarEntry[] = [
        {
          startedDateTime: '2024-01-01T12:00:00.000Z',
          time: 100,
          request: {
            method: 'GET',
            url: 'https://example.com',
            httpVersion: 'HTTP/1.1',
            cookies: [],
            headers: [],
            queryString: [],
            headersSize: 0,
            bodySize: 100,
          },
          response: {
            status: 200,
            statusText: 'OK',
            httpVersion: 'HTTP/1.1',
            cookies: [],
            headers: [],
            content: { size: 1000, mimeType: 'text/plain' },
            redirectURL: '',
            headersSize: 0,
            bodySize: 1000,
          },
          cache: {},
          timings: { send: 0, wait: 0, receive: 0 },
        },
        {
          startedDateTime: '2024-01-01T12:00:01.000Z',
          time: 50,
          request: {
            method: 'GET',
            url: 'https://example.com',
            httpVersion: 'HTTP/1.1',
            cookies: [],
            headers: [],
            queryString: [],
            headersSize: 0,
            bodySize: 50,
          },
          response: {
            status: 200,
            statusText: 'OK',
            httpVersion: 'HTTP/1.1',
            cookies: [],
            headers: [],
            content: { size: 500, mimeType: 'text/plain' },
            redirectURL: '',
            headersSize: 0,
            bodySize: 500,
          },
          cache: {},
          timings: { send: 0, wait: 0, receive: 0 },
        },
      ];

      const total = calculateTotalSize(entries);

      expect(total).toBe(1650); // 100 + 1000 + 50 + 500
    });

    it('should return 0 for empty entries', () => {
      const total = calculateTotalSize([]);

      expect(total).toBe(0);
    });
  });

  describe('calculateTotalTime', () => {
    it('should calculate total time span', () => {
      const entries: HarEntry[] = [
        {
          startedDateTime: '2024-01-01T12:00:00.000Z',
          time: 100,
          request: {
            method: 'GET',
            url: 'https://example.com',
            httpVersion: 'HTTP/1.1',
            cookies: [],
            headers: [],
            queryString: [],
            headersSize: 0,
            bodySize: 0,
          },
          response: {
            status: 200,
            statusText: 'OK',
            httpVersion: 'HTTP/1.1',
            cookies: [],
            headers: [],
            content: { size: 0, mimeType: '' },
            redirectURL: '',
            headersSize: 0,
            bodySize: 0,
          },
          cache: {},
          timings: { send: 0, wait: 0, receive: 0 },
        },
        {
          startedDateTime: '2024-01-01T12:00:00.500Z',
          time: 200,
          request: {
            method: 'GET',
            url: 'https://example.com',
            httpVersion: 'HTTP/1.1',
            cookies: [],
            headers: [],
            queryString: [],
            headersSize: 0,
            bodySize: 0,
          },
          response: {
            status: 200,
            statusText: 'OK',
            httpVersion: 'HTTP/1.1',
            cookies: [],
            headers: [],
            content: { size: 0, mimeType: '' },
            redirectURL: '',
            headersSize: 0,
            bodySize: 0,
          },
          cache: {},
          timings: { send: 0, wait: 0, receive: 0 },
        },
      ];

      const total = calculateTotalTime(entries);

      // First entry: starts at 0ms, ends at 100ms
      // Second entry: starts at 500ms, ends at 700ms
      // Total time span: 700ms
      expect(total).toBe(700);
    });

    it('should return 0 for empty entries', () => {
      const total = calculateTotalTime([]);

      expect(total).toBe(0);
    });
  });
});
