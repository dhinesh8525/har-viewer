import { create } from 'zustand';
import type {
  HarFile,
  HarEntry,
  HarFilter,
  HarAnalysis,
  ResourceType,
} from '@/types/har';
import { analyzeHarEntries } from '@/lib/analysis';
import { getDomain } from '@/utils/format';

// View mode types
export type ViewMode = 'table' | 'waterfall';

// Sort configuration
export interface SortConfig {
  column: 'status' | 'method' | 'url' | 'size' | 'time' | 'startedDateTime';
  direction: 'asc' | 'desc';
}

// Store state interface
interface HarStoreState {
  // HAR data
  harFile: HarFile | null;
  entries: HarEntry[];
  filteredEntries: HarEntry[];
  selectedEntry: HarEntry | null;

  // Derived data (cached)
  availableDomains: string[];
  availableMethods: string[];
  availableResourceTypes: ResourceType[];

  // File info
  fileName: string | null;
  fileSize: number;
  parseTime: number;
  parseWarnings: string[];

  // Loading state
  isLoading: boolean;
  loadingProgress: number;
  error: string | null;

  // Analysis
  analysis: HarAnalysis | null;

  // Filters
  filter: HarFilter;

  // UI state
  viewMode: ViewMode;
  sortConfig: SortConfig;
  showSensitiveData: boolean;
  sidebarCollapsed: boolean;
  inspectorCollapsed: boolean;

  // Timeline
  timelineRange: {
    startTime: number;
    endTime: number;
    duration: number;
  };

  // Actions
  setHarFile: (
    harFile: HarFile,
    fileName: string,
    fileSize: number,
    parseTime: number,
    warnings?: string[]
  ) => void;
  clearHarFile: () => void;
  setSelectedEntry: (entry: HarEntry | null) => void;
  setFilter: (filter: Partial<HarFilter>) => void;
  resetFilter: () => void;
  setViewMode: (mode: ViewMode) => void;
  setSortConfig: (config: SortConfig) => void;
  toggleSensitiveData: () => void;
  toggleSidebar: () => void;
  toggleInspector: () => void;
  setLoading: (loading: boolean, progress?: number) => void;
  setError: (error: string | null) => void;
}

// Default filter
const defaultFilter: HarFilter = {
  search: '',
  methods: [],
  statusCodes: [],
  resourceTypes: [],
  domains: [],
  showOnlyErrors: false,
};

// Filter entries based on current filter
function filterEntries(entries: HarEntry[], filter: HarFilter): HarEntry[] {
  return entries.filter((entry) => {
    // Search filter
    if (filter.search) {
      const searchLower = filter.search.toLowerCase();
      const url = entry.request.url.toLowerCase();
      const method = entry.request.method.toLowerCase();
      const status = entry.response.status.toString();

      // Check for special search syntax
      if (filter.search.includes(':')) {
        const [key, value] = filter.search.split(':');
        const valueLower = value.toLowerCase();

        switch (key.toLowerCase()) {
          case 'status':
            if (!status.startsWith(valueLower)) return false;
            break;
          case 'method':
            if (!method.includes(valueLower)) return false;
            break;
          case 'domain':
            if (!getDomain(entry.request.url).toLowerCase().includes(valueLower))
              return false;
            break;
          case 'type':
            if (!(entry._resourceType || '').toLowerCase().includes(valueLower))
              return false;
            break;
          default:
            if (!url.includes(searchLower)) return false;
        }
      } else {
        // General search
        if (!url.includes(searchLower) && !status.includes(searchLower)) {
          // Also search in headers
          const hasMatchingHeader = [
            ...entry.request.headers,
            ...entry.response.headers,
          ].some(
            (h) =>
              h.name.toLowerCase().includes(searchLower) ||
              h.value.toLowerCase().includes(searchLower)
          );

          if (!hasMatchingHeader) return false;
        }
      }
    }

    // Method filter
    if (
      filter.methods.length > 0 &&
      !filter.methods.includes(entry.request.method)
    ) {
      return false;
    }

    // Status code filter
    if (filter.statusCodes.length > 0) {
      const statusMatch = filter.statusCodes.some((code) => {
        if (code.endsWith('xx')) {
          const prefix = code.charAt(0);
          return entry.response.status.toString().startsWith(prefix);
        }
        return entry.response.status.toString() === code;
      });
      if (!statusMatch) return false;
    }

    // Resource type filter
    if (
      filter.resourceTypes.length > 0 &&
      entry._resourceType &&
      !filter.resourceTypes.includes(entry._resourceType)
    ) {
      return false;
    }

    // Domain filter
    if (filter.domains.length > 0) {
      const domain = getDomain(entry.request.url);
      if (!filter.domains.includes(domain)) return false;
    }

    // Time filter
    if (filter.minTime !== undefined && entry.time < filter.minTime) {
      return false;
    }
    if (filter.maxTime !== undefined && entry.time > filter.maxTime) {
      return false;
    }

    // Size filter
    const size = entry.response.content.size || 0;
    if (filter.minSize !== undefined && size < filter.minSize) {
      return false;
    }
    if (filter.maxSize !== undefined && size > filter.maxSize) {
      return false;
    }

    // Errors only filter
    if (filter.showOnlyErrors && entry.response.status < 400) {
      return false;
    }

    return true;
  });
}

// Sort entries
function sortEntries(entries: HarEntry[], config: SortConfig): HarEntry[] {
  return [...entries].sort((a, b) => {
    let comparison = 0;

    switch (config.column) {
      case 'status':
        comparison = a.response.status - b.response.status;
        break;
      case 'method':
        comparison = a.request.method.localeCompare(b.request.method);
        break;
      case 'url':
        comparison = a.request.url.localeCompare(b.request.url);
        break;
      case 'size':
        comparison =
          (a.response.content.size || 0) - (b.response.content.size || 0);
        break;
      case 'time':
        comparison = a.time - b.time;
        break;
      case 'startedDateTime':
        comparison =
          new Date(a.startedDateTime).getTime() -
          new Date(b.startedDateTime).getTime();
        break;
    }

    return config.direction === 'asc' ? comparison : -comparison;
  });
}

// Calculate timeline range
function calculateTimelineRange(entries: HarEntry[]): {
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

// Extract unique domains from entries
function extractDomains(entries: HarEntry[]): string[] {
  const domains = new Set<string>();
  entries.forEach((entry) => {
    domains.add(getDomain(entry.request.url));
  });
  return Array.from(domains).sort();
}

// Extract unique methods from entries
function extractMethods(entries: HarEntry[]): string[] {
  const methods = new Set<string>();
  entries.forEach((entry) => {
    methods.add(entry.request.method);
  });
  return Array.from(methods).sort();
}

// Extract unique resource types from entries
function extractResourceTypes(entries: HarEntry[]): ResourceType[] {
  const types = new Set<ResourceType>();
  entries.forEach((entry) => {
    if (entry._resourceType) {
      types.add(entry._resourceType);
    }
  });
  return Array.from(types);
}

// Create the store
export const useHarStore = create<HarStoreState>()((set, get) => ({
  // Initial state
  harFile: null,
  entries: [],
  filteredEntries: [],
  selectedEntry: null,
  availableDomains: [],
  availableMethods: [],
  availableResourceTypes: [],
  fileName: null,
  fileSize: 0,
  parseTime: 0,
  parseWarnings: [],
  isLoading: false,
  loadingProgress: 0,
  error: null,
  analysis: null,
  filter: defaultFilter,
  viewMode: 'waterfall',
  sortConfig: { column: 'startedDateTime', direction: 'asc' },
  showSensitiveData: false,
  sidebarCollapsed: false,
  inspectorCollapsed: false,
  timelineRange: { startTime: 0, endTime: 0, duration: 0 },

  // Actions
  setHarFile: (harFile, fileName, fileSize, parseTime, warnings = []) => {
    const entries = harFile.log.entries;
    const filter = get().filter;
    const sortConfig = get().sortConfig;
    const filteredEntries = sortEntries(
      filterEntries(entries, filter),
      sortConfig
    );
    const analysis = analyzeHarEntries(entries);
    const timelineRange = calculateTimelineRange(entries);

    // Extract derived data
    const availableDomains = extractDomains(entries);
    const availableMethods = extractMethods(entries);
    const availableResourceTypes = extractResourceTypes(entries);

    set({
      harFile,
      entries,
      filteredEntries,
      fileName,
      fileSize,
      parseTime,
      parseWarnings: warnings,
      analysis,
      timelineRange,
      availableDomains,
      availableMethods,
      availableResourceTypes,
      isLoading: false,
      loadingProgress: 100,
      error: null,
      selectedEntry: null,
    });
  },

  clearHarFile: () => {
    set({
      harFile: null,
      entries: [],
      filteredEntries: [],
      selectedEntry: null,
      availableDomains: [],
      availableMethods: [],
      availableResourceTypes: [],
      fileName: null,
      fileSize: 0,
      parseTime: 0,
      parseWarnings: [],
      analysis: null,
      timelineRange: { startTime: 0, endTime: 0, duration: 0 },
      filter: defaultFilter,
      error: null,
    });
  },

  setSelectedEntry: (entry) => {
    set({ selectedEntry: entry });
  },

  setFilter: (filterUpdate) => {
    const newFilter = { ...get().filter, ...filterUpdate };
    const entries = get().entries;
    const sortConfig = get().sortConfig;
    const filteredEntries = sortEntries(
      filterEntries(entries, newFilter),
      sortConfig
    );

    set({ filter: newFilter, filteredEntries });
  },

  resetFilter: () => {
    const entries = get().entries;
    const sortConfig = get().sortConfig;
    const filteredEntries = sortEntries(
      filterEntries(entries, defaultFilter),
      sortConfig
    );

    set({ filter: defaultFilter, filteredEntries });
  },

  setViewMode: (mode) => {
    set({ viewMode: mode });
  },

  setSortConfig: (config) => {
    const filter = get().filter;
    const entries = get().entries;
    const filteredEntries = sortEntries(filterEntries(entries, filter), config);

    set({ sortConfig: config, filteredEntries });
  },

  toggleSensitiveData: () => {
    set((state) => ({ showSensitiveData: !state.showSensitiveData }));
  },

  toggleSidebar: () => {
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed }));
  },

  toggleInspector: () => {
    set((state) => ({ inspectorCollapsed: !state.inspectorCollapsed }));
  },

  setLoading: (loading, progress = 0) => {
    set({ isLoading: loading, loadingProgress: progress });
  },

  setError: (error) => {
    set({ error, isLoading: false });
  },
}));
