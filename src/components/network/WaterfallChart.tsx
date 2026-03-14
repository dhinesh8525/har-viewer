'use client';

import React, { useMemo, useCallback, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertCircle, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { useHarStore } from '@/store/har-store';
import type { HarEntry, TIMING_PHASES } from '@/types/har';
import { cn } from '@/utils/cn';
import {
  formatBytes,
  formatDuration,
  formatTime,
  getDomain,
  getPath,
  getStatusColor,
  getStatusBgColor,
  getMethodColor,
} from '@/utils/format';
import { getResourceTypeLabel, getResourceTypeColor } from '@/utils/resource-type';
import { calculateWaterfallTiming } from '@/lib/analysis';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';

// Timing phase colors
const PHASES = [
  { key: 'blocked', color: '#A8A8A8', label: 'Blocked' },
  { key: 'dns', color: '#009688', label: 'DNS Lookup' },
  { key: 'connect', color: '#FF9800', label: 'Initial Connection' },
  { key: 'ssl', color: '#9C27B0', label: 'SSL/TLS' },
  { key: 'send', color: '#4CAF50', label: 'Request Sent' },
  { key: 'wait', color: '#2196F3', label: 'Waiting (TTFB)' },
  { key: 'receive', color: '#03A9F4', label: 'Content Download' },
];

// Row height
const ROW_HEIGHT = 36;

// Calculate time markers
function getTimeMarkers(duration: number): number[] {
  if (duration <= 0) return [0];

  const markers: number[] = [];
  let step = 100; // Start with 100ms

  if (duration > 60000) step = 10000;
  else if (duration > 30000) step = 5000;
  else if (duration > 10000) step = 2000;
  else if (duration > 5000) step = 1000;
  else if (duration > 2000) step = 500;
  else if (duration > 1000) step = 200;

  for (let i = 0; i <= duration; i += step) {
    markers.push(i);
  }

  return markers;
}

export function WaterfallChart() {
  const parentRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

  const {
    filteredEntries,
    selectedEntry,
    setSelectedEntry,
    timelineRange,
  } = useHarStore();

  // Virtual list setup
  const virtualizer = useVirtualizer({
    count: filteredEntries.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 20,
  });

  const virtualItems = virtualizer.getVirtualItems();

  // Calculate visible duration
  const visibleDuration = timelineRange.duration / zoom;
  const timeMarkers = useMemo(
    () => getTimeMarkers(visibleDuration),
    [visibleDuration]
  );

  // Calculate waterfall bar position and width
  const getBarStyle = useCallback(
    (entry: HarEntry) => {
      const entryStart = new Date(entry.startedDateTime).getTime();
      const offset = entryStart - timelineRange.startTime;
      const duration = entry.time || 0;

      const left = (offset / timelineRange.duration) * 100 * zoom;
      const width = Math.max(
        (duration / timelineRange.duration) * 100 * zoom,
        0.5
      );

      return {
        left: `${Math.max(0, left)}%`,
        width: `${width}%`,
      };
    },
    [timelineRange, zoom]
  );

  // Get timing segments for waterfall bar
  const getTimingSegments = useCallback(
    (entry: HarEntry) => {
      const { segments } = calculateWaterfallTiming(
        entry,
        timelineRange.startTime
      );
      const totalTime = entry.time || 1;

      return segments.map((segment) => ({
        ...segment,
        widthPercent: (segment.duration / totalTime) * 100,
      }));
    },
    [timelineRange.startTime]
  );

  // Handle row click
  const handleRowClick = useCallback(
    (entry: HarEntry) => {
      setSelectedEntry(entry._id === selectedEntry?._id ? null : entry);
    },
    [selectedEntry, setSelectedEntry]
  );

  // Zoom controls
  const handleZoomIn = () => setZoom((z) => Math.min(z * 1.5, 10));
  const handleZoomOut = () => setZoom((z) => Math.max(z / 1.5, 0.5));
  const handleResetZoom = () => setZoom(1);

  if (filteredEntries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-zinc-500">
        <AlertCircle className="w-12 h-12 mb-4 text-zinc-600" />
        <p className="text-lg">No requests found</p>
        <p className="text-sm text-zinc-600 mt-1">
          Try adjusting your filters or search query
        </p>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex flex-col h-full">
        {/* Legend and Controls */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-800 bg-zinc-900/80">
          <div className="flex items-center gap-4 text-xs">
            <span className="text-zinc-500 font-medium">LEGEND</span>
            {PHASES.map((phase) => (
              <div key={phase.key} className="flex items-center gap-1.5">
                <div
                  className="w-3 h-3 rounded-sm"
                  style={{ backgroundColor: phase.color }}
                />
                <span className="text-zinc-400">{phase.label}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-500">
              Timeline range {formatDuration(timelineRange.duration)} ·{' '}
              {filteredEntries.length} requests
            </span>
            <div className="flex items-center gap-1 ml-4">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={handleZoomOut}
                disabled={zoom <= 0.5}
              >
                <ZoomOut className="w-4 h-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={handleResetZoom}
              >
                <RotateCcw className="w-3 h-3" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={handleZoomIn}
                disabled={zoom >= 10}
              >
                <ZoomIn className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Header with time markers */}
        <div className="flex border-b border-zinc-800 bg-zinc-900/50">
          {/* Request info column */}
          <div className="w-[400px] flex-shrink-0 px-3 py-2 border-r border-zinc-800">
            <span className="text-xs font-medium text-zinc-500">REQUEST</span>
          </div>

          {/* Timeline header */}
          <div className="flex-1 relative h-8 overflow-hidden">
            <div
              className="absolute inset-0 flex"
              style={{ width: `${100 * zoom}%` }}
            >
              {timeMarkers.map((time, index) => (
                <div
                  key={time}
                  className="absolute top-0 bottom-0 border-l border-zinc-700/50"
                  style={{
                    left: `${(time / timelineRange.duration) * 100}%`,
                  }}
                >
                  <span className="absolute top-1 left-1 text-[10px] text-zinc-500">
                    {formatDuration(time)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Total column */}
          <div className="w-20 flex-shrink-0 px-3 py-2 border-l border-zinc-800 text-right">
            <span className="text-xs font-medium text-zinc-500">TOTAL</span>
          </div>
        </div>

        {/* Virtual List Container */}
        <div
          ref={parentRef}
          className="flex-1 overflow-auto"
          style={{ contain: 'strict' }}
        >
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualItems.map((virtualRow) => {
              const entry = filteredEntries[virtualRow.index];
              const isSelected = selectedEntry?._id === entry._id;
              const isError = entry.response.status >= 400;
              const barStyle = getBarStyle(entry);
              const segments = getTimingSegments(entry);

              return (
                <div
                  key={entry._id}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: `${virtualRow.size}px`,
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                  className={cn(
                    'flex items-center border-b border-zinc-800/50 cursor-pointer transition-colors',
                    isSelected
                      ? 'bg-zinc-700/50'
                      : isError
                      ? 'bg-red-500/5 hover:bg-red-500/10'
                      : 'hover:bg-zinc-800/50'
                  )}
                  onClick={() => handleRowClick(entry)}
                  tabIndex={0}
                  role="row"
                  aria-selected={isSelected}
                >
                  {/* Request info */}
                  <div className="w-[400px] flex-shrink-0 px-3 py-1 border-r border-zinc-800/50 flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        'px-1.5 py-0.5 rounded text-[10px] font-medium',
                        getStatusBgColor(entry.response.status),
                        getStatusColor(entry.response.status)
                      )}
                    >
                      {entry.response.status}
                    </span>
                    <span
                      className={cn(
                        'text-xs font-mono',
                        getMethodColor(entry.request.method)
                      )}
                    >
                      {entry.request.method}
                    </span>
                    <span className="text-xs text-zinc-500 truncate flex-shrink-0 max-w-[80px]">
                      {getDomain(entry.request.url)}
                    </span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="text-xs text-zinc-300 truncate">
                          {getPath(entry.request.url)}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-md">
                        <p className="break-all">{entry.request.url}</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>

                  {/* Waterfall bar */}
                  <div className="flex-1 relative h-full overflow-hidden">
                    <div
                      className="absolute inset-0"
                      style={{ width: `${100 * zoom}%` }}
                    >
                      {/* Grid lines */}
                      {timeMarkers.map((time) => (
                        <div
                          key={time}
                          className="absolute top-0 bottom-0 border-l border-zinc-800/30"
                          style={{
                            left: `${(time / timelineRange.duration) * 100}%`,
                          }}
                        />
                      ))}

                      {/* Waterfall bar */}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div
                            className="absolute top-1/2 -translate-y-1/2 h-4 rounded-sm overflow-hidden flex"
                            style={barStyle}
                          >
                            <motion.div
                              initial={{ scaleX: 0 }}
                              animate={{ scaleX: 1 }}
                              transition={{
                                duration: 0.3,
                                delay: virtualRow.index * 0.01,
                              }}
                              className="flex w-full origin-left"
                            >
                              {segments.map((segment, idx) => (
                                <div
                                  key={idx}
                                  className="h-full"
                                  style={{
                                    backgroundColor: segment.color,
                                    width: `${segment.widthPercent}%`,
                                  }}
                                />
                              ))}
                            </motion.div>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className="p-0">
                          <div className="p-3 space-y-2">
                            <p className="font-medium text-sm text-zinc-100">
                              {entry.request.url.split('/').pop() || '/'}
                            </p>
                            <div className="space-y-1 text-xs">
                              {segments.map((segment, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between gap-4"
                                >
                                  <span className="flex items-center gap-1.5">
                                    <span
                                      className="w-2 h-2 rounded-sm"
                                      style={{ backgroundColor: segment.color }}
                                    />
                                    <span className="text-zinc-400">
                                      {segment.phase}
                                    </span>
                                  </span>
                                  <span className="text-zinc-300 font-mono">
                                    {formatDuration(segment.duration)}
                                  </span>
                                </div>
                              ))}
                              <div className="pt-2 border-t border-zinc-700 flex items-center justify-between">
                                <span className="text-zinc-400">Total</span>
                                <span className="text-zinc-100 font-mono font-medium">
                                  {formatDuration(entry.time)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  </div>

                  {/* Total time */}
                  <div className="w-20 flex-shrink-0 px-3 border-l border-zinc-800/50 text-right">
                    <span
                      className={cn(
                        'text-xs font-mono',
                        entry.time >= 3000
                          ? 'text-yellow-400'
                          : entry.time >= 1000
                          ? 'text-zinc-400'
                          : 'text-green-400'
                      )}
                    >
                      {formatDuration(entry.time)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
