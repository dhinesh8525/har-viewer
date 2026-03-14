// HAR 1.2 Specification Types
// Reference: http://www.softwareishard.com/blog/har-12-spec/

export interface HarFile {
  log: HarLog;
}

export interface HarLog {
  version: string;
  creator: HarCreator;
  browser?: HarBrowser;
  pages?: HarPage[];
  entries: HarEntry[];
  comment?: string;
}

export interface HarCreator {
  name: string;
  version: string;
  comment?: string;
}

export interface HarBrowser {
  name: string;
  version: string;
  comment?: string;
}

export interface HarPage {
  startedDateTime: string;
  id: string;
  title: string;
  pageTimings: HarPageTimings;
  comment?: string;
}

export interface HarPageTimings {
  onContentLoad?: number;
  onLoad?: number;
  comment?: string;
}

export interface HarEntry {
  pageref?: string;
  startedDateTime: string;
  time: number;
  request: HarRequest;
  response: HarResponse;
  cache: HarCache;
  timings: HarTimings;
  serverIPAddress?: string;
  connection?: string;
  comment?: string;
  // Extended for internal use
  _id?: string;
  _resourceType?: ResourceType;
}

export interface HarRequest {
  method: string;
  url: string;
  httpVersion: string;
  cookies: HarCookie[];
  headers: HarHeader[];
  queryString: HarQueryString[];
  postData?: HarPostData;
  headersSize: number;
  bodySize: number;
  comment?: string;
}

export interface HarResponse {
  status: number;
  statusText: string;
  httpVersion: string;
  cookies: HarCookie[];
  headers: HarHeader[];
  content: HarContent;
  redirectURL: string;
  headersSize: number;
  bodySize: number;
  comment?: string;
  _transferSize?: number;
}

export interface HarCookie {
  name: string;
  value: string;
  path?: string;
  domain?: string;
  expires?: string;
  httpOnly?: boolean;
  secure?: boolean;
  comment?: string;
}

export interface HarHeader {
  name: string;
  value: string;
  comment?: string;
}

export interface HarQueryString {
  name: string;
  value: string;
  comment?: string;
}

export interface HarPostData {
  mimeType: string;
  params?: HarParam[];
  text?: string;
  comment?: string;
}

export interface HarParam {
  name: string;
  value?: string;
  fileName?: string;
  contentType?: string;
  comment?: string;
}

export interface HarContent {
  size: number;
  compression?: number;
  mimeType: string;
  text?: string;
  encoding?: string;
  comment?: string;
}

export interface HarCache {
  beforeRequest?: HarCacheState;
  afterRequest?: HarCacheState;
  comment?: string;
}

export interface HarCacheState {
  expires?: string;
  lastAccess: string;
  eTag: string;
  hitCount: number;
  comment?: string;
}

export interface HarTimings {
  blocked?: number;
  dns?: number;
  connect?: number;
  send: number;
  wait: number;
  receive: number;
  ssl?: number;
  comment?: string;
}

// Resource types for filtering
export type ResourceType =
  | 'document'
  | 'stylesheet'
  | 'script'
  | 'image'
  | 'font'
  | 'xhr'
  | 'fetch'
  | 'websocket'
  | 'media'
  | 'other';

// Timing phase colors
export interface TimingPhase {
  name: string;
  key: keyof HarTimings;
  color: string;
  label: string;
}

export const TIMING_PHASES: TimingPhase[] = [
  { name: 'blocked', key: 'blocked', color: '#A8A8A8', label: 'Blocked' },
  { name: 'dns', key: 'dns', color: '#009688', label: 'DNS Lookup' },
  { name: 'connect', key: 'connect', color: '#FF9800', label: 'Initial Connection' },
  { name: 'ssl', key: 'ssl', color: '#9C27B0', label: 'SSL/TLS' },
  { name: 'send', key: 'send', color: '#4CAF50', label: 'Request Sent' },
  { name: 'wait', key: 'wait', color: '#2196F3', label: 'Waiting (TTFB)' },
  { name: 'receive', key: 'receive', color: '#03A9F4', label: 'Content Download' },
];

// Analysis types
export interface HarAnalysis {
  totalRequests: number;
  totalSize: number;
  totalTransferredSize: number;
  totalTime: number;
  largestRequest: HarEntry | null;
  slowestRequest: HarEntry | null;
  domainDistribution: Record<string, number>;
  statusDistribution: Record<string, number>;
  typeDistribution: Record<string, number>;
  errors: HarEntry[];
  slowRequests: HarEntry[];
  largeRequests: HarEntry[];
  insights: PerformanceInsight[];
}

export interface PerformanceInsight {
  type: 'warning' | 'error' | 'info' | 'success';
  title: string;
  description: string;
  affectedEntries?: string[];
}

// Filter types
export interface HarFilter {
  search: string;
  methods: string[];
  statusCodes: string[];
  resourceTypes: ResourceType[];
  domains: string[];
  minTime?: number;
  maxTime?: number;
  minSize?: number;
  maxSize?: number;
  showOnlyErrors: boolean;
}

// Parsed HAR result
export interface ParsedHarResult {
  success: boolean;
  data?: HarFile;
  error?: string;
  warnings?: string[];
}
