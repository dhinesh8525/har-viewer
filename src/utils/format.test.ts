import { describe, it, expect } from 'vitest';
import {
  formatBytes,
  formatDuration,
  getDomain,
  getPath,
  getStatusColor,
  getMethodColor,
  truncate,
} from './format';

describe('Format Utilities', () => {
  describe('formatBytes', () => {
    it('should format zero bytes', () => {
      expect(formatBytes(0)).toBe('0 B');
    });

    it('should format bytes', () => {
      expect(formatBytes(500)).toBe('500 B');
    });

    it('should format kilobytes', () => {
      expect(formatBytes(1024)).toBe('1 KB');
      expect(formatBytes(1536)).toBe('1.5 KB');
    });

    it('should format megabytes', () => {
      expect(formatBytes(1048576)).toBe('1 MB');
      expect(formatBytes(1572864)).toBe('1.5 MB');
    });

    it('should format gigabytes', () => {
      expect(formatBytes(1073741824)).toBe('1 GB');
    });

    it('should handle negative values', () => {
      expect(formatBytes(-100)).toBe('—');
    });

    it('should respect decimal places', () => {
      expect(formatBytes(1536, 0)).toBe('2 KB');
      expect(formatBytes(1536, 1)).toBe('1.5 KB');
      expect(formatBytes(1536, 3)).toBe('1.5 KB');
    });
  });

  describe('formatDuration', () => {
    it('should format sub-millisecond values', () => {
      expect(formatDuration(0.5)).toBe('< 1ms');
    });

    it('should format milliseconds', () => {
      expect(formatDuration(100)).toBe('100ms');
      expect(formatDuration(999)).toBe('999ms');
    });

    it('should format seconds', () => {
      expect(formatDuration(1000)).toBe('1.00s');
      expect(formatDuration(2500)).toBe('2.50s');
    });

    it('should format minutes', () => {
      expect(formatDuration(60000)).toBe('1.00m');
      expect(formatDuration(90000)).toBe('1.50m');
    });

    it('should handle negative values', () => {
      expect(formatDuration(-100)).toBe('—');
    });
  });

  describe('getDomain', () => {
    it('should extract domain from URL', () => {
      expect(getDomain('https://example.com/path')).toBe('example.com');
      expect(getDomain('https://api.example.com/v1/users')).toBe('api.example.com');
    });

    it('should handle URLs with ports', () => {
      expect(getDomain('https://example.com:8080/path')).toBe('example.com');
    });

    it('should handle invalid URLs', () => {
      expect(getDomain('not-a-url')).toBe('unknown');
    });
  });

  describe('getPath', () => {
    it('should extract path from URL', () => {
      expect(getPath('https://example.com/api/users')).toBe('/api/users');
    });

    it('should include query string', () => {
      expect(getPath('https://example.com/api/users?page=1')).toBe('/api/users?page=1');
    });

    it('should handle root path', () => {
      expect(getPath('https://example.com/')).toBe('/');
    });

    it('should handle invalid URLs', () => {
      expect(getPath('not-a-url')).toBe('not-a-url');
    });
  });

  describe('getStatusColor', () => {
    it('should return green for 2xx', () => {
      expect(getStatusColor(200)).toBe('text-green-500');
      expect(getStatusColor(201)).toBe('text-green-500');
      expect(getStatusColor(299)).toBe('text-green-500');
    });

    it('should return blue for 3xx', () => {
      expect(getStatusColor(301)).toBe('text-blue-400');
      expect(getStatusColor(304)).toBe('text-blue-400');
    });

    it('should return yellow for 4xx', () => {
      expect(getStatusColor(400)).toBe('text-yellow-500');
      expect(getStatusColor(404)).toBe('text-yellow-500');
    });

    it('should return red for 5xx', () => {
      expect(getStatusColor(500)).toBe('text-red-500');
      expect(getStatusColor(503)).toBe('text-red-500');
    });

    it('should return gray for unknown', () => {
      expect(getStatusColor(100)).toBe('text-gray-400');
    });
  });

  describe('getMethodColor', () => {
    it('should return correct colors for methods', () => {
      expect(getMethodColor('GET')).toBe('text-green-400');
      expect(getMethodColor('POST')).toBe('text-blue-400');
      expect(getMethodColor('PUT')).toBe('text-yellow-400');
      expect(getMethodColor('DELETE')).toBe('text-red-400');
      expect(getMethodColor('PATCH')).toBe('text-orange-400');
      expect(getMethodColor('OPTIONS')).toBe('text-purple-400');
    });

    it('should be case insensitive', () => {
      expect(getMethodColor('get')).toBe('text-green-400');
      expect(getMethodColor('Get')).toBe('text-green-400');
    });

    it('should return gray for unknown methods', () => {
      expect(getMethodColor('UNKNOWN')).toBe('text-gray-400');
    });
  });

  describe('truncate', () => {
    it('should not truncate short strings', () => {
      expect(truncate('hello', 10)).toBe('hello');
    });

    it('should truncate long strings', () => {
      expect(truncate('hello world', 8)).toBe('hello...');
    });

    it('should handle edge cases', () => {
      expect(truncate('', 5)).toBe('');
      expect(truncate('hi', 2)).toBe('hi');
    });
  });
});
