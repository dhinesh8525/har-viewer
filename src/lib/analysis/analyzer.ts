import type {
  HarEntry,
  HarAnalysis,
  PerformanceInsight,
  ResourceType,
} from '@/types/har';
import { getDomain } from '@/utils/format';
import { getResourceType } from '@/utils/resource-type';

// Thresholds for performance insights
const SLOW_REQUEST_THRESHOLD = 3000; // 3 seconds
const LARGE_REQUEST_THRESHOLD = 500 * 1024; // 500KB
const REPEATED_REQUEST_THRESHOLD = 3;

// Analyze HAR entries
export function analyzeHarEntries(entries: HarEntry[]): HarAnalysis {
  if (entries.length === 0) {
    return {
      totalRequests: 0,
      totalSize: 0,
      totalTransferredSize: 0,
      totalTime: 0,
      largestRequest: null,
      slowestRequest: null,
      domainDistribution: {},
      statusDistribution: {},
      typeDistribution: {},
      errors: [],
      slowRequests: [],
      largeRequests: [],
      insights: [],
    };
  }

  // Calculate totals
  const totalRequests = entries.length;

  let totalSize = 0;
  let totalTransferredSize = 0;
  let largestRequest: HarEntry | null = null;
  let slowestRequest: HarEntry | null = null;

  const domainDistribution: Record<string, number> = {};
  const statusDistribution: Record<string, number> = {};
  const typeDistribution: Record<string, number> = {};
  const urlCounts: Record<string, number> = {};

  const errors: HarEntry[] = [];
  const slowRequests: HarEntry[] = [];
  const largeRequests: HarEntry[] = [];

  entries.forEach((entry) => {
    // Calculate sizes
    const responseSize =
      entry.response._transferSize ||
      entry.response.bodySize ||
      entry.response.content.size ||
      0;
    const contentSize = entry.response.content.size || 0;

    totalSize += Math.max(0, contentSize);
    totalTransferredSize += Math.max(0, responseSize);

    // Track largest request
    if (!largestRequest || responseSize > getResponseSize(largestRequest)) {
      largestRequest = entry;
    }

    // Track slowest request
    if (!slowestRequest || entry.time > slowestRequest.time) {
      slowestRequest = entry;
    }

    // Domain distribution
    const domain = getDomain(entry.request.url);
    domainDistribution[domain] = (domainDistribution[domain] || 0) + 1;

    // Status distribution
    const statusGroup = getStatusGroup(entry.response.status);
    statusDistribution[statusGroup] =
      (statusDistribution[statusGroup] || 0) + 1;

    // Type distribution
    const resourceType = entry._resourceType || getResourceType(entry);
    typeDistribution[resourceType] = (typeDistribution[resourceType] || 0) + 1;

    // URL counts for repeated request detection
    const urlWithoutQuery = entry.request.url.split('?')[0];
    urlCounts[urlWithoutQuery] = (urlCounts[urlWithoutQuery] || 0) + 1;

    // Errors
    if (entry.response.status >= 400) {
      errors.push(entry);
    }

    // Slow requests
    if (entry.time >= SLOW_REQUEST_THRESHOLD) {
      slowRequests.push(entry);
    }

    // Large requests
    if (responseSize >= LARGE_REQUEST_THRESHOLD) {
      largeRequests.push(entry);
    }
  });

  // Calculate total time
  const startTimes = entries.map((e) => new Date(e.startedDateTime).getTime());
  const endTimes = entries.map(
    (e) => new Date(e.startedDateTime).getTime() + (e.time || 0)
  );
  const totalTime = Math.max(...endTimes) - Math.min(...startTimes);

  // Generate insights
  const insights = generateInsights({
    entries,
    errors,
    slowRequests,
    largeRequests,
    urlCounts,
    domainDistribution,
    totalTime,
    totalSize,
  });

  return {
    totalRequests,
    totalSize,
    totalTransferredSize,
    totalTime,
    largestRequest,
    slowestRequest,
    domainDistribution,
    statusDistribution,
    typeDistribution,
    errors,
    slowRequests,
    largeRequests,
    insights,
  };
}

// Get response size from entry
function getResponseSize(entry: HarEntry): number {
  return (
    entry.response._transferSize ||
    entry.response.bodySize ||
    entry.response.content.size ||
    0
  );
}

// Get status group label
function getStatusGroup(status: number): string {
  if (status >= 200 && status < 300) return '2xx Success';
  if (status >= 300 && status < 400) return '3xx Redirect';
  if (status >= 400 && status < 500) return '4xx Client Error';
  if (status >= 500) return '5xx Server Error';
  return 'Other';
}

// Generate performance insights
function generateInsights(params: {
  entries: HarEntry[];
  errors: HarEntry[];
  slowRequests: HarEntry[];
  largeRequests: HarEntry[];
  urlCounts: Record<string, number>;
  domainDistribution: Record<string, number>;
  totalTime: number;
  totalSize: number;
}): PerformanceInsight[] {
  const insights: PerformanceInsight[] = [];

  // Error insights
  if (params.errors.length > 0) {
    insights.push({
      type: 'error',
      title: `${params.errors.length} Failed Request${params.errors.length > 1 ? 's' : ''}`,
      description: `Found ${params.errors.length} request${params.errors.length > 1 ? 's' : ''} with 4xx or 5xx status codes that may indicate issues.`,
      affectedEntries: params.errors.map((e) => e._id!),
    });
  }

  // Slow requests insights
  if (params.slowRequests.length > 0) {
    insights.push({
      type: 'warning',
      title: `${params.slowRequests.length} Slow Request${params.slowRequests.length > 1 ? 's' : ''}`,
      description: `Found ${params.slowRequests.length} request${params.slowRequests.length > 1 ? 's' : ''} taking longer than ${SLOW_REQUEST_THRESHOLD / 1000} seconds.`,
      affectedEntries: params.slowRequests.map((e) => e._id!),
    });
  }

  // Large requests insights
  if (params.largeRequests.length > 0) {
    insights.push({
      type: 'warning',
      title: `${params.largeRequests.length} Large Payload${params.largeRequests.length > 1 ? 's' : ''}`,
      description: `Found ${params.largeRequests.length} response${params.largeRequests.length > 1 ? 's' : ''} larger than ${LARGE_REQUEST_THRESHOLD / 1024}KB that may impact performance.`,
      affectedEntries: params.largeRequests.map((e) => e._id!),
    });
  }

  // Repeated requests
  const repeatedUrls = Object.entries(params.urlCounts).filter(
    ([, count]) => count >= REPEATED_REQUEST_THRESHOLD
  );
  if (repeatedUrls.length > 0) {
    insights.push({
      type: 'info',
      title: `${repeatedUrls.length} Repeated Request Pattern${repeatedUrls.length > 1 ? 's' : ''}`,
      description: `Found ${repeatedUrls.length} URL${repeatedUrls.length > 1 ? 's' : ''} requested ${REPEATED_REQUEST_THRESHOLD}+ times. Consider caching or deduplication.`,
    });
  }

  // Many domains
  const domainCount = Object.keys(params.domainDistribution).length;
  if (domainCount > 10) {
    insights.push({
      type: 'info',
      title: `${domainCount} Different Domains`,
      description: `Requests are distributed across ${domainCount} domains. Consider consolidating requests or using a CDN.`,
    });
  }

  // Check for potential caching issues
  const cacheableTypes: ResourceType[] = ['stylesheet', 'script', 'image', 'font'];
  const uncachedStaticResources = params.entries.filter((entry) => {
    const type = entry._resourceType || getResourceType(entry);
    if (!cacheableTypes.includes(type)) return false;

    const cacheControl = entry.response.headers.find(
      (h) => h.name.toLowerCase() === 'cache-control'
    );
    return !cacheControl || cacheControl.value.includes('no-cache');
  });

  if (uncachedStaticResources.length > 5) {
    insights.push({
      type: 'info',
      title: `${uncachedStaticResources.length} Uncached Static Resources`,
      description: `Found static resources without proper caching headers. Adding cache headers could improve repeat visit performance.`,
      affectedEntries: uncachedStaticResources.map((e) => e._id!),
    });
  }

  // Check for TTFB issues
  const highTTFB = params.entries.filter((entry) => {
    return entry.timings.wait >= 1000; // 1 second TTFB
  });

  if (highTTFB.length > 0) {
    insights.push({
      type: 'warning',
      title: `${highTTFB.length} Request${highTTFB.length > 1 ? 's' : ''} with High TTFB`,
      description: `Found requests with Time To First Byte > 1s. This may indicate server-side performance issues.`,
      affectedEntries: highTTFB.map((e) => e._id!),
    });
  }

  // Success message if no major issues
  if (
    params.errors.length === 0 &&
    params.slowRequests.length === 0 &&
    params.largeRequests.length === 0
  ) {
    insights.push({
      type: 'success',
      title: 'No Major Issues Detected',
      description:
        'All requests completed successfully with acceptable response times and payload sizes.',
    });
  }

  return insights;
}

// Calculate waterfall data for a single entry
export function calculateWaterfallTiming(
  entry: HarEntry,
  timelineStart: number
): {
  offset: number;
  segments: Array<{
    phase: string;
    start: number;
    duration: number;
    color: string;
  }>;
} {
  const entryStart = new Date(entry.startedDateTime).getTime();
  const offset = entryStart - timelineStart;

  const timings = entry.timings;
  const segments: Array<{
    phase: string;
    start: number;
    duration: number;
    color: string;
  }> = [];

  let currentOffset = 0;

  const phases = [
    { key: 'blocked', color: '#A8A8A8', label: 'Blocked' },
    { key: 'dns', color: '#009688', label: 'DNS' },
    { key: 'connect', color: '#FF9800', label: 'Connect' },
    { key: 'ssl', color: '#9C27B0', label: 'SSL' },
    { key: 'send', color: '#4CAF50', label: 'Send' },
    { key: 'wait', color: '#2196F3', label: 'Wait' },
    { key: 'receive', color: '#03A9F4', label: 'Receive' },
  ];

  phases.forEach(({ key, color, label }) => {
    const duration = (timings as unknown as Record<string, number | undefined>)[key];
    if (duration && duration > 0) {
      segments.push({
        phase: label,
        start: currentOffset,
        duration,
        color,
      });
      currentOffset += duration;
    }
  });

  return { offset, segments };
}
