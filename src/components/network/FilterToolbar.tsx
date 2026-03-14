'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  X,
  Filter,
  LayoutGrid,
  LayoutList,
  AlertTriangle,
  ChevronDown,
} from 'lucide-react';
import { useHarStore, type ViewMode } from '@/store/har-store';
import type { ResourceType } from '@/types/har';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

// Resource type filter options
const RESOURCE_TYPES: { value: ResourceType; label: string }[] = [
  { value: 'xhr', label: 'XHR' },
  { value: 'script', label: 'JS' },
  { value: 'stylesheet', label: 'CSS' },
  { value: 'image', label: 'Img' },
  { value: 'font', label: 'Font' },
  { value: 'document', label: 'Doc' },
  { value: 'media', label: 'Media' },
  { value: 'other', label: 'Other' },
];

// HTTP methods
const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'];

// Status code groups
const STATUS_GROUPS = [
  { value: '2xx', label: '2xx Success' },
  { value: '3xx', label: '3xx Redirect' },
  { value: '4xx', label: '4xx Client Error' },
  { value: '5xx', label: '5xx Server Error' },
];

export function FilterToolbar() {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const {
    filter,
    setFilter,
    resetFilter,
    viewMode,
    setViewMode,
    entries,
    filteredEntries,
    availableDomains: domains,
    availableMethods: methods,
  } = useHarStore();

  // Count active filters
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filter.search) count++;
    if (filter.methods.length > 0) count++;
    if (filter.statusCodes.length > 0) count++;
    if (filter.resourceTypes.length > 0) count++;
    if (filter.domains.length > 0) count++;
    if (filter.showOnlyErrors) count++;
    return count;
  }, [filter]);

  // Count errors
  const errorCount = useMemo(() => {
    return entries.filter((e) => e.response.status >= 400).length;
  }, [entries]);

  // Handle type filter toggle
  const handleTypeToggle = (type: ResourceType) => {
    const types = filter.resourceTypes.includes(type)
      ? filter.resourceTypes.filter((t) => t !== type)
      : [...filter.resourceTypes, type];
    setFilter({ resourceTypes: types });
  };

  // Handle method filter toggle
  const handleMethodToggle = (method: string) => {
    const methods = filter.methods.includes(method)
      ? filter.methods.filter((m) => m !== method)
      : [...filter.methods, method];
    setFilter({ methods });
  };

  // Handle status filter toggle
  const handleStatusToggle = (status: string) => {
    const statuses = filter.statusCodes.includes(status)
      ? filter.statusCodes.filter((s) => s !== status)
      : [...filter.statusCodes, status];
    setFilter({ statusCodes: statuses });
  };

  // Handle domain filter toggle
  const handleDomainToggle = (domain: string) => {
    const selectedDomains = filter.domains.includes(domain)
      ? filter.domains.filter((d) => d !== domain)
      : [...filter.domains, domain];
    setFilter({ domains: selectedDomains });
  };

  return (
    <TooltipProvider>
      <div className="border-b border-zinc-800 bg-zinc-900/50">
        {/* Main toolbar */}
        <div className="flex items-center gap-2 p-3">
          {/* Search input */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <Input
              type="text"
              placeholder="Search in URLs, headers, requests, and responses..."
              value={filter.search}
              onChange={(e) => setFilter({ search: e.target.value })}
              className="pl-9 pr-8 bg-zinc-800 border-zinc-700"
            />
            {filter.search && (
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6"
                onClick={() => setFilter({ search: '' })}
              >
                <X className="w-3 h-3" />
              </Button>
            )}
          </div>

          {/* Filter count and results */}
          <div className="text-sm text-zinc-400">
            Showing{' '}
            <span className="text-zinc-200 font-medium">
              {filteredEntries.length}
            </span>{' '}
            of{' '}
            <span className="text-zinc-200 font-medium">{entries.length}</span>{' '}
            requests
          </div>

          <div className="flex-1" />

          {/* Quick filters */}
          <div className="flex items-center gap-1">
            {/* All button */}
            <Button
              variant={filter.resourceTypes.length === 0 ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setFilter({ resourceTypes: [] })}
              className="text-xs"
            >
              All
            </Button>

            {/* Type filters */}
            {RESOURCE_TYPES.slice(0, 5).map((type) => (
              <Button
                key={type.value}
                variant={
                  filter.resourceTypes.includes(type.value) ? 'default' : 'ghost'
                }
                size="sm"
                onClick={() => handleTypeToggle(type.value)}
                className="text-xs"
              >
                {type.label}
              </Button>
            ))}

            {/* Errors filter */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={filter.showOnlyErrors ? 'destructive' : 'ghost'}
                  size="sm"
                  onClick={() => setFilter({ showOnlyErrors: !filter.showOnlyErrors })}
                  className="text-xs gap-1"
                >
                  <AlertTriangle className="w-3 h-3" />
                  Errors
                  {errorCount > 0 && (
                    <Badge variant="destructive" className="ml-1 px-1.5 py-0 text-[10px]">
                      {errorCount}
                    </Badge>
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>Show only failed requests (4xx, 5xx)</TooltipContent>
            </Tooltip>
          </div>

          {/* View mode toggle */}
          <div className="flex items-center border-l border-zinc-700 pl-3 ml-2">
            <div className="flex items-center bg-zinc-800 rounded-md p-0.5">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant={viewMode === 'waterfall' ? 'default' : 'ghost'}
                    size="sm"
                    className="h-7 px-2"
                    onClick={() => setViewMode('waterfall')}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Waterfall view</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant={viewMode === 'table' ? 'default' : 'ghost'}
                    size="sm"
                    className="h-7 px-2"
                    onClick={() => setViewMode('table')}
                  >
                    <LayoutList className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Table view</TooltipContent>
              </Tooltip>
            </div>
          </div>

          {/* Advanced filters toggle */}
          <Button
            variant={showAdvanced || activeFilterCount > 0 ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="gap-1"
          >
            <Filter className="w-4 h-4" />
            Filters
            {activeFilterCount > 0 && (
              <Badge className="ml-1 px-1.5 py-0 text-[10px]">
                {activeFilterCount}
              </Badge>
            )}
            <ChevronDown
              className={cn(
                'w-3 h-3 transition-transform',
                showAdvanced && 'rotate-180'
              )}
            />
          </Button>
        </div>

        {/* Advanced filters */}
        <AnimatePresence>
          {showAdvanced && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap items-center gap-3 px-3 pb-3">
                {/* Method filter */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1">
                      Method
                      {filter.methods.length > 0 && (
                        <Badge className="ml-1 px-1.5 py-0 text-[10px]">
                          {filter.methods.length}
                        </Badge>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuLabel>HTTP Methods</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {HTTP_METHODS.map((method) => (
                      <DropdownMenuCheckboxItem
                        key={method}
                        checked={filter.methods.includes(method)}
                        onCheckedChange={() => handleMethodToggle(method)}
                      >
                        {method}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Status filter */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1">
                      Status
                      {filter.statusCodes.length > 0 && (
                        <Badge className="ml-1 px-1.5 py-0 text-[10px]">
                          {filter.statusCodes.length}
                        </Badge>
                      )}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuLabel>Status Codes</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {STATUS_GROUPS.map((status) => (
                      <DropdownMenuCheckboxItem
                        key={status.value}
                        checked={filter.statusCodes.includes(status.value)}
                        onCheckedChange={() => handleStatusToggle(status.value)}
                      >
                        {status.label}
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Domain filter */}
                {domains.length > 0 && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm" className="gap-1">
                        Domain
                        {filter.domains.length > 0 && (
                          <Badge className="ml-1 px-1.5 py-0 text-[10px]">
                            {filter.domains.length}
                          </Badge>
                        )}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="max-h-64 overflow-auto">
                      <DropdownMenuLabel>Domains</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      {domains.slice(0, 20).map((domain) => (
                        <DropdownMenuCheckboxItem
                          key={domain}
                          checked={filter.domains.includes(domain)}
                          onCheckedChange={() => handleDomainToggle(domain)}
                        >
                          {domain}
                        </DropdownMenuCheckboxItem>
                      ))}
                      {domains.length > 20 && (
                        <div className="px-2 py-1.5 text-xs text-zinc-500">
                          +{domains.length - 20} more...
                        </div>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}

                {/* Clear filters */}
                {activeFilterCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={resetFilter}
                    className="text-zinc-500 hover:text-zinc-300"
                  >
                    <X className="w-3 h-3 mr-1" />
                    Clear all
                  </Button>
                )}

                {/* Search syntax help */}
                <div className="text-xs text-zinc-500 ml-auto">
                  Tip: Use <code className="text-zinc-400">status:500</code>,{' '}
                  <code className="text-zinc-400">method:POST</code>, or{' '}
                  <code className="text-zinc-400">domain:api.example.com</code>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </TooltipProvider>
  );
}
