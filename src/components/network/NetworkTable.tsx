'use client';

import React, { useMemo, useCallback, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowUp,
  ArrowDown,
  ChevronRight,
  AlertCircle,
  Globe,
  Clock,
  HardDrive,
} from 'lucide-react';
import { useHarStore, type SortConfig } from '@/store/har-store';
import type { HarEntry } from '@/types/har';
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
import {
  getResourceTypeLabel,
  getResourceTypeColor,
} from '@/utils/resource-type';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

// Column definitions
type ColumnKey = 'status' | 'method' | 'url' | 'type' | 'size' | 'time';

interface Column {
  key: ColumnKey;
  label: string;
  width: string;
  sortable: boolean;
  align?: 'left' | 'center' | 'right';
}

const columns: Column[] = [
  { key: 'status', label: 'STATUS', width: 'w-20', sortable: true, align: 'center' },
  { key: 'method', label: 'METHOD', width: 'w-20', sortable: true },
  { key: 'type', label: 'TYPE', width: 'w-16', sortable: false, align: 'center' },
  { key: 'url', label: 'REQUEST', width: 'flex-1', sortable: true },
  { key: 'size', label: 'SIZE', width: 'w-24', sortable: true, align: 'right' },
  { key: 'time', label: 'TIME', width: 'w-24', sortable: true, align: 'right' },
];

// Row height for virtualization
const ROW_HEIGHT = 44;

export function NetworkTable() {
  const parentRef = useRef<HTMLDivElement>(null);

  const {
    filteredEntries,
    selectedEntry,
    setSelectedEntry,
    sortConfig,
    setSortConfig,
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

  // Handle column sort
  const handleSort = useCallback(
    (column: ColumnKey) => {
      if (column === 'type') return; // Type is not sortable

      const sortableColumn = column === 'url' ? 'url' : column;
      setSortConfig({
        column: sortableColumn as SortConfig['column'],
        direction:
          sortConfig.column === sortableColumn && sortConfig.direction === 'asc'
            ? 'desc'
            : 'asc',
      });
    },
    [sortConfig, setSortConfig]
  );

  // Handle row click
  const handleRowClick = useCallback(
    (entry: HarEntry) => {
      setSelectedEntry(entry._id === selectedEntry?._id ? null : entry);
    },
    [selectedEntry, setSelectedEntry]
  );

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, index: number) => {
      if (e.key === 'ArrowDown' && index < filteredEntries.length - 1) {
        e.preventDefault();
        setSelectedEntry(filteredEntries[index + 1]);
      } else if (e.key === 'ArrowUp' && index > 0) {
        e.preventDefault();
        setSelectedEntry(filteredEntries[index - 1]);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setSelectedEntry(filteredEntries[index]);
      }
    },
    [filteredEntries, setSelectedEntry]
  );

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
    <TooltipProvider delayDuration={300}>
      <div className="flex flex-col h-full">
        {/* Table Header */}
        <div className="flex items-center border-b border-zinc-800 bg-zinc-900/80 backdrop-blur-sm sticky top-0 z-10">
          {columns.map((column) => (
            <div
              key={column.key}
              className={cn(
                'px-3 py-2 text-xs font-medium text-zinc-500 select-none',
                column.width,
                column.align === 'center' && 'text-center',
                column.align === 'right' && 'text-right',
                column.sortable && 'cursor-pointer hover:text-zinc-300'
              )}
              onClick={() => column.sortable && handleSort(column.key)}
            >
              <span className="inline-flex items-center gap-1">
                {column.label}
                {column.sortable && sortConfig.column === column.key && (
                  <motion.span
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    {sortConfig.direction === 'asc' ? (
                      <ArrowUp className="w-3 h-3" />
                    ) : (
                      <ArrowDown className="w-3 h-3" />
                    )}
                  </motion.span>
                )}
              </span>
            </div>
          ))}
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

              return (
                <motion.div
                  key={entry._id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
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
                      : 'hover:bg-zinc-800/50',
                    isError && 'border-l-2 border-l-red-500'
                  )}
                  onClick={() => handleRowClick(entry)}
                  onKeyDown={(e) => handleKeyDown(e, virtualRow.index)}
                  tabIndex={0}
                  role="row"
                  aria-selected={isSelected}
                >
                  {/* Status */}
                  <div className="w-20 px-3 flex items-center justify-center">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium',
                        getStatusBgColor(entry.response.status),
                        getStatusColor(entry.response.status)
                      )}
                    >
                      {isError && (
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      )}
                      {entry.response.status}
                    </span>
                  </div>

                  {/* Method */}
                  <div className="w-20 px-3">
                    <span
                      className={cn(
                        'text-xs font-mono',
                        getMethodColor(entry.request.method)
                      )}
                    >
                      {entry.request.method}
                    </span>
                  </div>

                  {/* Type */}
                  <div className="w-16 px-3 flex justify-center">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded text-[10px] font-medium text-white',
                            getResourceTypeColor(entry._resourceType || 'other')
                          )}
                        >
                          {getResourceTypeLabel(entry._resourceType || 'other')}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>{entry.response.content.mimeType || 'Unknown type'}</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>

                  {/* URL */}
                  <div className="flex-1 px-3 min-w-0">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-zinc-500 text-xs truncate flex-shrink-0 max-w-[120px]">
                            {getDomain(entry.request.url)}
                          </span>
                          <span className="text-zinc-300 text-sm truncate">
                            {getPath(entry.request.url)}
                          </span>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="max-w-md">
                        <p className="break-all">{entry.request.url}</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>

                  {/* Size */}
                  <div className="w-24 px-3 text-right">
                    <span className="text-zinc-400 text-xs">
                      {formatBytes(
                        entry.response._transferSize ||
                          entry.response.content.size ||
                          0
                      )}
                    </span>
                  </div>

                  {/* Time */}
                  <div className="w-24 px-3 text-right">
                    <span
                      className={cn(
                        'text-xs',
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
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* Footer Stats */}
        <div className="flex items-center justify-between px-4 py-2 border-t border-zinc-800 bg-zinc-900/80 text-xs text-zinc-500">
          <span>
            {filteredEntries.length} request{filteredEntries.length !== 1 && 's'}
          </span>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <HardDrive className="w-3 h-3" />
              {formatBytes(
                filteredEntries.reduce(
                  (acc, e) =>
                    acc +
                    (e.response._transferSize || e.response.content.size || 0),
                  0
                )
              )}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {formatDuration(timelineRange.duration)}
            </span>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
