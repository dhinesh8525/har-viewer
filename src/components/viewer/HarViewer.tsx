'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelBottomClose,
  PanelBottomOpen,
  BarChart3,
  Network,
  X,
  Upload,
} from 'lucide-react';
import { useHarStore } from '@/store/har-store';
import { cn } from '@/utils/cn';
import { formatBytes, formatDuration } from '@/utils/format';
import { FilterToolbar } from '@/components/network/FilterToolbar';
import { NetworkTable } from '@/components/network/NetworkTable';
import { WaterfallChart } from '@/components/network/WaterfallChart';
import { RequestInspector } from '@/components/inspector/RequestInspector';
import { AnalysisPanel } from '@/components/charts/AnalysisPanel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

type SidebarTab = 'analysis' | 'network';

export function HarViewer() {
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('network');

  const {
    harFile,
    fileName,
    fileSize,
    parseTime,
    parseWarnings,
    entries,
    filteredEntries,
    selectedEntry,
    viewMode,
    sidebarCollapsed,
    inspectorCollapsed,
    toggleSidebar,
    toggleInspector,
    clearHarFile,
    analysis,
  } = useHarStore();

  return (
    <TooltipProvider>
      <div className="flex flex-col h-screen bg-zinc-950 text-zinc-100">
        {/* Top Header */}
        <header className="flex items-center justify-between px-4 h-12 border-b border-zinc-800 bg-zinc-900/80 backdrop-blur-sm">
          <div className="flex items-center gap-4">
            {/* Logo */}
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center">
                <Network className="w-4 h-4 text-white" />
              </div>
              <span className="font-semibold text-zinc-100">HAR Viewer</span>
            </div>

            {/* File info */}
            {fileName && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-zinc-400">{fileName}</span>
                <Badge variant="secondary" className="text-xs">
                  {formatBytes(fileSize)}
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  {entries.length} requests
                </Badge>
                {parseWarnings.length > 0 && (
                  <Tooltip>
                    <TooltipTrigger>
                      <Badge variant="warning" className="text-xs">
                        {parseWarnings.length} warning
                        {parseWarnings.length > 1 && 's'}
                      </Badge>
                    </TooltipTrigger>
                    <TooltipContent>
                      <ul className="text-xs space-y-1">
                        {parseWarnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </TooltipContent>
                  </Tooltip>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Parse time */}
            {parseTime > 0 && (
              <span className="text-xs text-zinc-500">
                Parsed in {parseTime.toFixed(0)}ms
              </span>
            )}

            {/* Load new file button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={clearHarFile}
              className="gap-1"
            >
              <Upload className="w-4 h-4" />
              Load File
            </Button>
          </div>
        </header>

        {/* Main Content */}
        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar */}
          <AnimatePresence initial={false}>
            {!sidebarCollapsed && (
              <motion.aside
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: 300, opacity: 1 }}
                exit={{ width: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="border-r border-zinc-800 bg-zinc-900/50 flex flex-col overflow-hidden"
              >
                {/* Sidebar tabs */}
                <div className="flex border-b border-zinc-800">
                  <button
                    onClick={() => setSidebarTab('network')}
                    className={cn(
                      'flex-1 px-4 py-2 text-sm font-medium transition-colors',
                      sidebarTab === 'network'
                        ? 'text-zinc-100 border-b-2 border-green-500'
                        : 'text-zinc-500 hover:text-zinc-300'
                    )}
                  >
                    <Network className="w-4 h-4 inline mr-2" />
                    Network
                  </button>
                  <button
                    onClick={() => setSidebarTab('analysis')}
                    className={cn(
                      'flex-1 px-4 py-2 text-sm font-medium transition-colors',
                      sidebarTab === 'analysis'
                        ? 'text-zinc-100 border-b-2 border-green-500'
                        : 'text-zinc-500 hover:text-zinc-300'
                    )}
                  >
                    <BarChart3 className="w-4 h-4 inline mr-2" />
                    Analysis
                  </button>
                </div>

                {/* Sidebar content */}
                <div className="flex-1 overflow-hidden">
                  {sidebarTab === 'network' && (
                    <div className="p-4 space-y-4">
                      {/* Quick stats */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-lg bg-zinc-800/50">
                          <div className="text-zinc-500 text-xs">Requests</div>
                          <div className="text-zinc-100 text-lg font-medium">
                            {filteredEntries.length}
                          </div>
                        </div>
                        <div className="p-3 rounded-lg bg-zinc-800/50">
                          <div className="text-zinc-500 text-xs">Errors</div>
                          <div className="text-red-400 text-lg font-medium">
                            {analysis?.errors.length || 0}
                          </div>
                        </div>
                        <div className="p-3 rounded-lg bg-zinc-800/50">
                          <div className="text-zinc-500 text-xs">Total Size</div>
                          <div className="text-zinc-100 text-lg font-medium">
                            {formatBytes(analysis?.totalSize || 0)}
                          </div>
                        </div>
                        <div className="p-3 rounded-lg bg-zinc-800/50">
                          <div className="text-zinc-500 text-xs">Duration</div>
                          <div className="text-zinc-100 text-lg font-medium">
                            {formatDuration(analysis?.totalTime || 0)}
                          </div>
                        </div>
                      </div>

                      {/* Quick insights */}
                      {analysis && analysis.insights.length > 0 && (
                        <div className="space-y-2">
                          <h3 className="text-xs font-medium text-zinc-500 uppercase">
                            Insights
                          </h3>
                          {analysis.insights.slice(0, 3).map((insight, i) => (
                            <div
                              key={i}
                              className={cn(
                                'p-2 rounded text-xs',
                                insight.type === 'error' && 'bg-red-500/10 text-red-400',
                                insight.type === 'warning' &&
                                  'bg-yellow-500/10 text-yellow-400',
                                insight.type === 'info' && 'bg-blue-500/10 text-blue-400',
                                insight.type === 'success' &&
                                  'bg-green-500/10 text-green-400'
                              )}
                            >
                              {insight.title}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {sidebarTab === 'analysis' && <AnalysisPanel />}
                </div>
              </motion.aside>
            )}
          </AnimatePresence>

          {/* Main panel */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Toggle sidebar button */}
            <div className="absolute left-0 top-14 z-20">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={toggleSidebar}
                    className="h-8 w-8 rounded-r-md rounded-l-none bg-zinc-800/80 hover:bg-zinc-700"
                  >
                    {sidebarCollapsed ? (
                      <PanelLeftOpen className="w-4 h-4" />
                    ) : (
                      <PanelLeftClose className="w-4 h-4" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
                </TooltipContent>
              </Tooltip>
            </div>

            {/* Filter toolbar */}
            <FilterToolbar />

            {/* Network table/waterfall */}
            <div className="flex-1 overflow-hidden">
              {viewMode === 'table' ? <NetworkTable /> : <WaterfallChart />}
            </div>

            {/* Inspector panel */}
            <AnimatePresence>
              {selectedEntry && !inspectorCollapsed && (
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: 350 }}
                  exit={{ height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="border-t border-zinc-800 overflow-hidden"
                >
                  <RequestInspector />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Toggle inspector button */}
            {selectedEntry && (
              <div className="absolute bottom-0 right-4 z-20">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={toggleInspector}
                      className="h-8 w-8 rounded-t-md rounded-b-none bg-zinc-800/80 hover:bg-zinc-700"
                    >
                      {inspectorCollapsed ? (
                        <PanelBottomOpen className="w-4 h-4" />
                      ) : (
                        <PanelBottomClose className="w-4 h-4" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    {inspectorCollapsed ? 'Show inspector' : 'Hide inspector'}
                  </TooltipContent>
                </Tooltip>
              </div>
            )}
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
