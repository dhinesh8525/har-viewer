import { describe, it, expect } from 'vitest';
import {
  isSensitiveHeader,
  redactHeaders,
  redactCookies,
  redactRequestBody,
  countSensitiveItems,
} from './privacy';
import type { HarHeader, HarCookie, HarEntry } from '@/types/har';

describe('Privacy Module', () => {
  describe('isSensitiveHeader', () => {
    it('should detect Authorization header', () => {
      expect(isSensitiveHeader('Authorization', 'Bearer token123')).toBe(true);
    });

    it('should detect Cookie header', () => {
      expect(isSensitiveHeader('Cookie', 'session=abc123')).toBe(true);
    });

    it('should detect API key headers', () => {
      expect(isSensitiveHeader('X-API-Key', 'key123')).toBe(true);
      expect(isSensitiveHeader('api-key', 'key123')).toBe(true);
    });

    it('should detect token headers', () => {
      expect(isSensitiveHeader('X-Auth-Token', 'token123')).toBe(true);
      expect(isSensitiveHeader('X-Access-Token', 'token123')).toBe(true);
    });

    it('should not flag regular headers', () => {
      expect(isSensitiveHeader('Content-Type', 'application/json')).toBe(false);
      expect(isSensitiveHeader('Accept', '*/*')).toBe(false);
      expect(isSensitiveHeader('User-Agent', 'Mozilla/5.0')).toBe(false);
    });

    it('should detect Bearer token values', () => {
      expect(isSensitiveHeader('Custom-Header', 'Bearer abc123')).toBe(true);
    });

    it('should detect Basic auth values', () => {
      expect(isSensitiveHeader('Custom-Header', 'Basic dXNlcjpwYXNz')).toBe(true);
    });
  });

  describe('redactHeaders', () => {
    it('should redact sensitive headers', () => {
      const headers: HarHeader[] = [
        { name: 'Authorization', value: 'Bearer secret-token' },
        { name: 'Content-Type', value: 'application/json' },
        { name: 'Cookie', value: 'session=abc123' },
      ];

      const redacted = redactHeaders(headers);

      expect(redacted[0].value).toBe('[REDACTED]');
      expect(redacted[1].value).toBe('application/json');
      expect(redacted[2].value).toBe('[REDACTED]');
    });

    it('should preserve header names', () => {
      const headers: HarHeader[] = [
        { name: 'Authorization', value: 'Bearer token' },
      ];

      const redacted = redactHeaders(headers);

      expect(redacted[0].name).toBe('Authorization');
    });
  });

  describe('redactCookies', () => {
    it('should redact all cookie values', () => {
      const cookies: HarCookie[] = [
        { name: 'session', value: 'secret123' },
        { name: 'tracking', value: 'user456' },
      ];

      const redacted = redactCookies(cookies);

      expect(redacted[0].value).toBe('[REDACTED]');
      expect(redacted[1].value).toBe('[REDACTED]');
    });

    it('should preserve cookie metadata', () => {
      const cookies: HarCookie[] = [
        {
          name: 'session',
          value: 'secret123',
          path: '/',
          domain: 'example.com',
          httpOnly: true,
          secure: true,
        },
      ];

      const redacted = redactCookies(cookies);

      expect(redacted[0].name).toBe('session');
      expect(redacted[0].path).toBe('/');
      expect(redacted[0].domain).toBe('example.com');
      expect(redacted[0].httpOnly).toBe(true);
      expect(redacted[0].secure).toBe(true);
    });
  });

  describe('redactRequestBody', () => {
    it('should redact password fields in JSON', () => {
      const body = JSON.stringify({ username: 'user', password: 'secret123' });
      const redacted = redactRequestBody(body, 'application/json');

      const parsed = JSON.parse(redacted!);
      expect(parsed.username).toBe('user');
      expect(parsed.password).toBe('[REDACTED]');
    });

    it('should redact nested sensitive fields', () => {
      const body = JSON.stringify({
        user: {
          name: 'John',
          credentials: {
            password: 'secret',
            apiKey: 'key123',
          },
        },
      });

      const redacted = redactRequestBody(body, 'application/json');
      const parsed = JSON.parse(redacted!);

      expect(parsed.user.name).toBe('John');
      expect(parsed.user.credentials.password).toBe('[REDACTED]');
      expect(parsed.user.credentials.apiKey).toBe('[REDACTED]');
    });

    it('should redact form data fields', () => {
      const body = 'username=user&password=secret&token=abc123';
      const redacted = redactRequestBody(body, 'application/x-www-form-urlencoded');

      expect(redacted).toContain('username=user');
      expect(redacted).toContain('password=[REDACTED]');
      expect(redacted).toContain('token=[REDACTED]');
    });

    it('should return undefined for undefined input', () => {
      expect(redactRequestBody(undefined, 'application/json')).toBeUndefined();
    });

    it('should preserve non-JSON content', () => {
      const body = 'plain text content';
      const result = redactRequestBody(body, 'text/plain');

      expect(result).toBe('plain text content');
    });
  });

  describe('countSensitiveItems', () => {
    it('should count sensitive headers and cookies', () => {
      const entries: HarEntry[] = [
        {
          startedDateTime: '2024-01-01T12:00:00.000Z',
          time: 100,
          request: {
            method: 'GET',
            url: 'https://example.com',
            httpVersion: 'HTTP/1.1',
            cookies: [{ name: 'session', value: 'abc' }],
            headers: [{ name: 'Authorization', value: 'Bearer token' }],
            queryString: [],
            headersSize: 0,
            bodySize: 0,
          },
          response: {
            status: 200,
            statusText: 'OK',
            httpVersion: 'HTTP/1.1',
            cookies: [{ name: 'auth', value: 'xyz' }],
            headers: [{ name: 'Set-Cookie', value: 'session=abc' }],
            content: { size: 0, mimeType: '' },
            redirectURL: '',
            headersSize: 0,
            bodySize: 0,
          },
          cache: {},
          timings: { send: 0, wait: 0, receive: 0 },
        },
      ];

      const counts = countSensitiveItems(entries);

      expect(counts.headers).toBe(2); // Authorization + Set-Cookie
      expect(counts.cookies).toBe(2); // request cookie + response cookie
    });

    it('should return zeros for empty entries', () => {
      const counts = countSensitiveItems([]);

      expect(counts.headers).toBe(0);
      expect(counts.cookies).toBe(0);
      expect(counts.bodies).toBe(0);
    });
  });
});
