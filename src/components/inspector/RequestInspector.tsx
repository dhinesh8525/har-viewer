'use client';

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Copy,
  Check,
  ExternalLink,
  ChevronUp,
  ChevronDown,
  Clock,
  Globe,
  Lock,
  Unlock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useHarStore } from '@/store/har-store';
import type { HarEntry, HarHeader, HarCookie } from '@/types/har';
import { cn } from '@/utils/cn';
import {
  formatBytes,
  formatDuration,
  formatTime,
  formatDateTime,
  getDomain,
  getPath,
  getStatusColor,
  getStatusBgColor,
  getMethodColor,
} from '@/utils/format';
import { getResourceTypeLabel } from '@/utils/resource-type';
import { redactEntry, isSensitiveHeader } from '@/lib/analysis/privacy';
import { generateCurlCommand, generateFetchCode, generateAxiosCode } from '@/lib/analysis/export';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

// Timing phase colors
const TIMING_PHASES = [
  { key: 'blocked', color: '#A8A8A8', label: 'Blocked' },
  { key: 'dns', color: '#009688', label: 'DNS Lookup' },
  { key: 'connect', color: '#FF9800', label: 'Initial Connection' },
  { key: 'ssl', color: '#9C27B0', label: 'SSL/TLS' },
  { key: 'send', color: '#4CAF50', label: 'Request Sent' },
  { key: 'wait', color: '#2196F3', label: 'Waiting (TTFB)' },
  { key: 'receive', color: '#03A9F4', label: 'Content Download' },
];

// Copy button with feedback
function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-7 gap-1"
      onClick={handleCopy}
    >
      {copied ? (
        <Check className="w-3 h-3 text-green-400" />
      ) : (
        <Copy className="w-3 h-3" />
      )}
      {label}
    </Button>
  );
}

// Headers table component
function HeadersTable({
  headers,
  showSensitive,
}: {
  headers: HarHeader[];
  showSensitive: boolean;
}) {
  if (headers.length === 0) {
    return (
      <div className="p-4 text-zinc-500 text-sm">No headers</div>
    );
  }

  return (
    <div className="divide-y divide-zinc-800">
      {headers.map((header, index) => {
        const isSensitive = isSensitiveHeader(header.name, header.value);
        const displayValue =
          isSensitive && !showSensitive ? '[REDACTED]' : header.value;

        return (
          <div
            key={`${header.name}-${index}`}
            className={cn(
              'flex py-2 px-4 hover:bg-zinc-800/50',
              index % 2 === 0 && 'bg-zinc-900/50'
            )}
          >
            <div className="w-1/3 text-zinc-400 text-sm font-mono pr-4 break-all">
              {header.name}
              {isSensitive && (
                <Lock className="inline w-3 h-3 ml-1 text-yellow-500" />
              )}
            </div>
            <div className="w-2/3 text-zinc-200 text-sm font-mono break-all">
              {displayValue}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Cookies table component
function CookiesTable({
  cookies,
  showSensitive,
}: {
  cookies: HarCookie[];
  showSensitive: boolean;
}) {
  if (cookies.length === 0) {
    return (
      <div className="p-4 text-zinc-500 text-sm">No cookies</div>
    );
  }

  return (
    <div className="divide-y divide-zinc-800">
      {cookies.map((cookie, index) => (
        <div
          key={`${cookie.name}-${index}`}
          className={cn(
            'py-2 px-4 hover:bg-zinc-800/50',
            index % 2 === 0 && 'bg-zinc-900/50'
          )}
        >
          <div className="flex items-center gap-2 mb-1">
            <span className="text-zinc-300 font-medium">{cookie.name}</span>
            {cookie.httpOnly && (
              <Badge variant="secondary" className="text-[10px]">
                HttpOnly
              </Badge>
            )}
            {cookie.secure && (
              <Badge variant="secondary" className="text-[10px]">
                Secure
              </Badge>
            )}
          </div>
          <div className="text-zinc-400 text-sm font-mono break-all">
            {showSensitive ? cookie.value : '[REDACTED]'}
          </div>
          {cookie.path && (
            <div className="text-zinc-500 text-xs mt-1">Path: {cookie.path}</div>
          )}
          {cookie.domain && (
            <div className="text-zinc-500 text-xs">Domain: {cookie.domain}</div>
          )}
        </div>
      ))}
    </div>
  );
}

// JSON viewer component
function JsonViewer({ data }: { data: string }) {
  const [isExpanded, setIsExpanded] = useState(true);

  // Try to parse and format JSON
  let formatted = data;
  let isJson = false;
  try {
    const parsed = JSON.parse(data);
    formatted = JSON.stringify(parsed, null, 2);
    isJson = true;
  } catch {
    // Not JSON, use as-is
  }

  return (
    <div className="relative">
      <div className="absolute top-2 right-2 flex gap-1">
        <CopyButton text={data} label="Copy" />
      </div>
      <pre className="p-4 text-sm font-mono text-zinc-300 whitespace-pre-wrap break-all overflow-auto max-h-[400px]">
        {formatted}
      </pre>
    </div>
  );
}

// Timing breakdown component
function TimingBreakdown({ entry }: { entry: HarEntry }) {
  const timings = entry.timings;
  const total = entry.time || 0;

  const phases = TIMING_PHASES.map((phase) => {
    const value = (timings as unknown as Record<string, number | undefined>)[phase.key];
    return {
      ...phase,
      value: value && value > 0 ? value : 0,
      percentage: value && value > 0 && total > 0 ? (value / total) * 100 : 0,
    };
  }).filter((p) => p.value > 0);

  return (
    <div className="p-4 space-y-4">
      {/* Visual bar */}
      <div className="flex h-6 rounded-md overflow-hidden bg-zinc-800">
        {phases.map((phase, index) => (
          <motion.div
            key={phase.key}
            initial={{ width: 0 }}
            animate={{ width: `${phase.percentage}%` }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            className="h-full"
            style={{ backgroundColor: phase.color }}
          />
        ))}
      </div>

      {/* Timing list */}
      <div className="space-y-2">
        {phases.map((phase) => (
          <div
            key={phase.key}
            className="flex items-center justify-between py-1"
          >
            <div className="flex items-center gap-2">
              <div
                className="w-3 h-3 rounded-sm"
                style={{ backgroundColor: phase.color }}
              />
              <span className="text-zinc-400 text-sm">{phase.label}</span>
            </div>
            <span className="text-zinc-200 font-mono text-sm">
              {formatDuration(phase.value)}
            </span>
          </div>
        ))}
        <Separator className="my-2" />
        <div className="flex items-center justify-between py-1">
          <span className="text-zinc-200 font-medium">Total</span>
          <span className="text-zinc-100 font-mono font-medium">
            {formatDuration(total)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function RequestInspector() {
  const { selectedEntry, setSelectedEntry, showSensitiveData, toggleSensitiveData } =
    useHarStore();
  const [activeTab, setActiveTab] = useState('overview');
  const [copyFormat, setCopyFormat] = useState<'curl' | 'fetch' | 'axios'>('curl');

  if (!selectedEntry) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-zinc-500">
        <Globe className="w-12 h-12 mb-4 text-zinc-600" />
        <p className="text-lg">No request selected</p>
        <p className="text-sm text-zinc-600 mt-1">
          Click on a request to view details
        </p>
      </div>
    );
  }

  const entry = showSensitiveData
    ? selectedEntry
    : redactEntry(selectedEntry, false);

  // Generate copy code
  const getCopyCode = () => {
    switch (copyFormat) {
      case 'curl':
        return generateCurlCommand(entry);
      case 'fetch':
        return generateFetchCode(entry);
      case 'axios':
        return generateAxiosCode(entry);
    }
  };

  return (
    <TooltipProvider>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 20 }}
        className="flex flex-col h-full bg-zinc-900 border-t border-zinc-800"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-3 border-b border-zinc-800">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={cn(
                'px-2 py-0.5 rounded text-xs font-medium',
                getStatusBgColor(entry.response.status),
                getStatusColor(entry.response.status)
              )}
            >
              {entry.response.status}
            </span>
            <span
              className={cn(
                'text-sm font-mono',
                getMethodColor(entry.request.method)
              )}
            >
              {entry.request.method}
            </span>
            <span className="text-zinc-400 text-sm">
              {entry.request.httpVersion}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Privacy toggle */}
            <div className="flex items-center gap-2 px-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={toggleSensitiveData}
                    className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                  >
                    {showSensitiveData ? (
                      <Eye className="w-3.5 h-3.5" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5" />
                    )}
                    {showSensitiveData ? 'Hide' : 'Show'} sensitive
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  Toggle visibility of sensitive data like auth headers and cookies
                </TooltipContent>
              </Tooltip>
            </div>

            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setSelectedEntry(null)}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* URL bar */}
        <div className="px-4 py-2 bg-zinc-800/50 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <span className="text-zinc-500 text-sm flex-shrink-0">
              {getDomain(entry.request.url)}
            </span>
            <span className="text-zinc-300 text-sm font-mono truncate">
              {getPath(entry.request.url)}
            </span>
            <CopyButton text={entry.request.url} label="Copy URL" />
          </div>
        </div>

        {/* Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex-1 flex flex-col"
        >
          <TabsList className="mx-4 mt-3 bg-zinc-800 self-start">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="headers">Headers</TabsTrigger>
            <TabsTrigger value="payload">Payload</TabsTrigger>
            <TabsTrigger value="response">Response</TabsTrigger>
            <TabsTrigger value="cookies">Cookies</TabsTrigger>
            <TabsTrigger value="timing">Timing</TabsTrigger>
            <TabsTrigger value="copy">Copy As</TabsTrigger>
          </TabsList>

          <ScrollArea className="flex-1">
            {/* Overview Tab */}
            <TabsContent value="overview" className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 rounded-lg bg-zinc-800/50">
                  <div className="text-zinc-500 text-xs mb-1">URL</div>
                  <div className="text-zinc-200 text-sm font-mono break-all">
                    {entry.request.url}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-zinc-800/50">
                  <div className="text-zinc-500 text-xs mb-1">Status</div>
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'text-lg font-medium',
                        getStatusColor(entry.response.status)
                      )}
                    >
                      {entry.response.status}
                    </span>
                    <span className="text-zinc-400">
                      {entry.response.statusText}
                    </span>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-zinc-800/50">
                  <div className="text-zinc-500 text-xs mb-1">Size</div>
                  <div className="text-zinc-200 text-lg font-medium">
                    {formatBytes(
                      entry.response._transferSize ||
                        entry.response.content.size ||
                        0
                    )}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-zinc-800/50">
                  <div className="text-zinc-500 text-xs mb-1">Total Time</div>
                  <div className="text-zinc-200 text-lg font-medium">
                    {formatDuration(entry.time)}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-zinc-800/50">
                  <div className="text-zinc-500 text-xs mb-1">Type</div>
                  <div className="text-zinc-200 text-sm">
                    {entry.response.content.mimeType || 'Unknown'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-zinc-800/50">
                  <div className="text-zinc-500 text-xs mb-1">Started</div>
                  <div className="text-zinc-200 text-sm">
                    {formatDateTime(entry.startedDateTime)}
                  </div>
                </div>
                {entry.serverIPAddress && (
                  <div className="p-3 rounded-lg bg-zinc-800/50">
                    <div className="text-zinc-500 text-xs mb-1">Server IP</div>
                    <div className="text-zinc-200 text-sm font-mono">
                      {entry.serverIPAddress}
                    </div>
                  </div>
                )}
                <div className="p-3 rounded-lg bg-zinc-800/50">
                  <div className="text-zinc-500 text-xs mb-1">Protocol</div>
                  <div className="text-zinc-200 text-sm font-mono">
                    {entry.request.httpVersion}
                  </div>
                </div>
              </div>

              {/* Quick timing breakdown */}
              <div className="p-3 rounded-lg bg-zinc-800/50">
                <div className="text-zinc-500 text-xs mb-3 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Timing Breakdown
                </div>
                <TimingBreakdown entry={entry} />
              </div>
            </TabsContent>

            {/* Headers Tab */}
            <TabsContent value="headers" className="p-0">
              <div className="p-4 border-b border-zinc-800">
                <h3 className="text-sm font-medium text-zinc-300 mb-2">
                  Request Headers ({entry.request.headers.length})
                </h3>
                <div className="rounded-lg border border-zinc-800 overflow-hidden">
                  <HeadersTable
                    headers={entry.request.headers}
                    showSensitive={showSensitiveData}
                  />
                </div>
              </div>
              <div className="p-4">
                <h3 className="text-sm font-medium text-zinc-300 mb-2">
                  Response Headers ({entry.response.headers.length})
                </h3>
                <div className="rounded-lg border border-zinc-800 overflow-hidden">
                  <HeadersTable
                    headers={entry.response.headers}
                    showSensitive={showSensitiveData}
                  />
                </div>
              </div>
            </TabsContent>

            {/* Payload Tab */}
            <TabsContent value="payload" className="p-4">
              {entry.request.postData?.text ? (
                <div className="rounded-lg border border-zinc-800 overflow-hidden">
                  <div className="flex items-center justify-between p-3 bg-zinc-800/50 border-b border-zinc-800">
                    <span className="text-sm text-zinc-400">
                      {entry.request.postData.mimeType || 'Request Body'}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {formatBytes(entry.request.postData.text.length)}
                    </span>
                  </div>
                  <JsonViewer
                    data={
                      showSensitiveData
                        ? entry.request.postData.text
                        : '[REDACTED - Enable "Show sensitive" to view]'
                    }
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-zinc-500">
                  <p>No request payload</p>
                </div>
              )}

              {entry.request.queryString.length > 0 && (
                <div className="mt-4 rounded-lg border border-zinc-800 overflow-hidden">
                  <div className="p-3 bg-zinc-800/50 border-b border-zinc-800">
                    <span className="text-sm text-zinc-400">
                      Query Parameters ({entry.request.queryString.length})
                    </span>
                  </div>
                  <div className="divide-y divide-zinc-800">
                    {entry.request.queryString.map((param, index) => (
                      <div
                        key={index}
                        className="flex py-2 px-4 hover:bg-zinc-800/50"
                      >
                        <div className="w-1/3 text-zinc-400 text-sm font-mono pr-4">
                          {param.name}
                        </div>
                        <div className="w-2/3 text-zinc-200 text-sm font-mono break-all">
                          {param.value}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TabsContent>

            {/* Response Tab */}
            <TabsContent value="response" className="p-4">
              {entry.response.content.text ? (
                <div className="rounded-lg border border-zinc-800 overflow-hidden">
                  <div className="flex items-center justify-between p-3 bg-zinc-800/50 border-b border-zinc-800">
                    <span className="text-sm text-zinc-400">
                      {entry.response.content.mimeType || 'Response Body'}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {formatBytes(entry.response.content.size)}
                    </span>
                  </div>
                  <JsonViewer data={entry.response.content.text} />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-zinc-500">
                  <p>No response body</p>
                  <p className="text-sm text-zinc-600 mt-1">
                    Response body may not have been captured in the HAR file
                  </p>
                </div>
              )}
            </TabsContent>

            {/* Cookies Tab */}
            <TabsContent value="cookies" className="p-4 space-y-4">
              <div>
                <h3 className="text-sm font-medium text-zinc-300 mb-2">
                  Request Cookies ({entry.request.cookies.length})
                </h3>
                <div className="rounded-lg border border-zinc-800 overflow-hidden">
                  <CookiesTable
                    cookies={entry.request.cookies}
                    showSensitive={showSensitiveData}
                  />
                </div>
              </div>
              <div>
                <h3 className="text-sm font-medium text-zinc-300 mb-2">
                  Response Cookies ({entry.response.cookies.length})
                </h3>
                <div className="rounded-lg border border-zinc-800 overflow-hidden">
                  <CookiesTable
                    cookies={entry.response.cookies}
                    showSensitive={showSensitiveData}
                  />
                </div>
              </div>
            </TabsContent>

            {/* Timing Tab */}
            <TabsContent value="timing" className="p-4">
              <TimingBreakdown entry={entry} />
            </TabsContent>

            {/* Copy As Tab */}
            <TabsContent value="copy" className="p-4 space-y-4">
              <div className="flex gap-2">
                {(['curl', 'fetch', 'axios'] as const).map((format) => (
                  <Button
                    key={format}
                    variant={copyFormat === format ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setCopyFormat(format)}
                  >
                    {format.charAt(0).toUpperCase() + format.slice(1)}
                  </Button>
                ))}
              </div>
              <div className="rounded-lg border border-zinc-800 overflow-hidden">
                <div className="flex items-center justify-between p-3 bg-zinc-800/50 border-b border-zinc-800">
                  <span className="text-sm text-zinc-400">
                    {copyFormat === 'curl' && 'cURL Command'}
                    {copyFormat === 'fetch' && 'Fetch API'}
                    {copyFormat === 'axios' && 'Axios'}
                  </span>
                  <CopyButton text={getCopyCode()} label="Copy" />
                </div>
                <pre className="p-4 text-sm font-mono text-zinc-300 whitespace-pre-wrap overflow-auto max-h-[400px]">
                  {getCopyCode()}
                </pre>
              </div>
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </motion.div>
    </TooltipProvider>
  );
}
