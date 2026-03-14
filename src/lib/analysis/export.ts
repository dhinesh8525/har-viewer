import type { HarEntry, HarHeader } from '@/types/har';

// Generate cURL command from entry
export function generateCurlCommand(entry: HarEntry): string {
  const { request } = entry;
  const lines: string[] = [];

  lines.push(`curl '${request.url}'`);

  // Add method if not GET
  if (request.method !== 'GET') {
    lines.push(`  -X ${request.method}`);
  }

  // Add headers
  const skipHeaders = new Set([
    'host',
    'content-length',
    'connection',
    ':authority',
    ':method',
    ':path',
    ':scheme',
  ]);

  request.headers.forEach((header) => {
    const name = header.name.toLowerCase();
    if (!skipHeaders.has(name)) {
      lines.push(`  -H '${header.name}: ${escapeShell(header.value)}'`);
    }
  });

  // Add body data
  if (request.postData?.text) {
    const body = request.postData.text;
    if (body.length < 1000) {
      lines.push(`  -d '${escapeShell(body)}'`);
    } else {
      lines.push(`  -d '<body truncated>'`);
    }
  }

  return lines.join(' \\\n');
}

// Generate Fetch code from entry
export function generateFetchCode(entry: HarEntry): string {
  const { request } = entry;
  const skipHeaders = new Set([
    'host',
    'content-length',
    'connection',
    ':authority',
    ':method',
    ':path',
    ':scheme',
  ]);

  const headers = request.headers
    .filter((h) => !skipHeaders.has(h.name.toLowerCase()))
    .reduce(
      (acc, h) => {
        acc[h.name] = h.value;
        return acc;
      },
      {} as Record<string, string>
    );

  const options: Record<string, unknown> = {
    method: request.method,
    headers,
  };

  if (request.postData?.text) {
    options.body = request.postData.text;
  }

  const optionsStr = JSON.stringify(options, null, 2);

  return `fetch('${request.url}', ${optionsStr})
  .then(response => response.json())
  .then(data => console.log(data))
  .catch(error => console.error('Error:', error));`;
}

// Generate Axios code from entry
export function generateAxiosCode(entry: HarEntry): string {
  const { request } = entry;
  const skipHeaders = new Set([
    'host',
    'content-length',
    'connection',
    ':authority',
    ':method',
    ':path',
    ':scheme',
  ]);

  const headers = request.headers
    .filter((h) => !skipHeaders.has(h.name.toLowerCase()))
    .reduce(
      (acc, h) => {
        acc[h.name] = h.value;
        return acc;
      },
      {} as Record<string, string>
    );

  const config: Record<string, unknown> = {
    method: request.method.toLowerCase(),
    url: request.url,
    headers,
  };

  if (request.postData?.text) {
    try {
      config.data = JSON.parse(request.postData.text);
    } catch {
      config.data = request.postData.text;
    }
  }

  const configStr = JSON.stringify(config, null, 2);

  return `import axios from 'axios';

axios(${configStr})
  .then(response => console.log(response.data))
  .catch(error => console.error('Error:', error));`;
}

// Escape shell special characters
function escapeShell(str: string): string {
  return str.replace(/'/g, "'\\''");
}

// Export entries to CSV
export function exportToCSV(entries: HarEntry[]): string {
  const headers = [
    'URL',
    'Method',
    'Status',
    'Status Text',
    'Type',
    'Size (bytes)',
    'Time (ms)',
    'Started',
    'Server IP',
    'Protocol',
  ];

  const rows = entries.map((entry) => [
    `"${entry.request.url.replace(/"/g, '""')}"`,
    entry.request.method,
    entry.response.status,
    `"${entry.response.statusText}"`,
    entry._resourceType || 'other',
    entry.response.content.size || 0,
    Math.round(entry.time),
    entry.startedDateTime,
    entry.serverIPAddress || '',
    entry.request.httpVersion,
  ]);

  return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
}

// Export single entry as JSON
export function exportEntryAsJSON(entry: HarEntry): string {
  return JSON.stringify(entry, null, 2);
}

// Export filtered HAR
export function exportFilteredHar(
  originalHar: { log: { version: string; creator: { name: string; version: string } } },
  entries: HarEntry[]
): string {
  const filteredHar = {
    log: {
      version: originalHar.log.version || '1.2',
      creator: {
        name: 'HAR Viewer Export',
        version: '1.0',
      },
      entries: entries.map((entry) => {
        // Remove internal fields
        const { _id, _resourceType, ...cleanEntry } = entry;
        return cleanEntry;
      }),
    },
  };

  return JSON.stringify(filteredHar, null, 2);
}

// Generate analysis report as markdown
export function generateAnalysisReport(
  entries: HarEntry[],
  analysis: {
    totalRequests: number;
    totalSize: number;
    totalTime: number;
    errors: HarEntry[];
    slowRequests: HarEntry[];
    largeRequests: HarEntry[];
    domainDistribution: Record<string, number>;
    statusDistribution: Record<string, number>;
  }
): string {
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${Math.round(ms)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  let report = `# HAR Analysis Report

Generated: ${new Date().toISOString()}

## Summary

- **Total Requests:** ${analysis.totalRequests}
- **Total Size:** ${formatBytes(analysis.totalSize)}
- **Total Time:** ${formatDuration(analysis.totalTime)}
- **Errors:** ${analysis.errors.length}
- **Slow Requests (>3s):** ${analysis.slowRequests.length}
- **Large Payloads (>500KB):** ${analysis.largeRequests.length}

## Status Distribution

| Status | Count |
|--------|-------|
`;

  Object.entries(analysis.statusDistribution)
    .sort((a, b) => b[1] - a[1])
    .forEach(([status, count]) => {
      report += `| ${status} | ${count} |\n`;
    });

  report += `
## Domain Distribution

| Domain | Requests |
|--------|----------|
`;

  Object.entries(analysis.domainDistribution)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .forEach(([domain, count]) => {
      report += `| ${domain} | ${count} |\n`;
    });

  if (analysis.errors.length > 0) {
    report += `
## Failed Requests

| URL | Status | Method |
|-----|--------|--------|
`;
    analysis.errors.slice(0, 20).forEach((entry) => {
      report += `| ${entry.request.url.slice(0, 60)}... | ${entry.response.status} | ${entry.request.method} |\n`;
    });
  }

  if (analysis.slowRequests.length > 0) {
    report += `
## Slow Requests

| URL | Time | Method |
|-----|------|--------|
`;
    analysis.slowRequests
      .sort((a, b) => b.time - a.time)
      .slice(0, 10)
      .forEach((entry) => {
        report += `| ${entry.request.url.slice(0, 60)}... | ${formatDuration(entry.time)} | ${entry.request.method} |\n`;
      });
  }

  return report;
}
