'use client';

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  AlertTriangle,
  AlertCircle,
  Info,
  CheckCircle,
  Globe,
  Clock,
  HardDrive,
  Activity,
  TrendingUp,
  Layers,
  Download,
} from 'lucide-react';
import { useHarStore } from '@/store/har-store';
import type { PerformanceInsight, HarAnalysis } from '@/types/har';
import { cn } from '@/utils/cn';
import { formatBytes, formatDuration } from '@/utils/format';
import { exportToCSV, exportFilteredHar, generateAnalysisReport } from '@/lib/analysis/export';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';

// Colors for charts
const COLORS = [
  '#10B981', // green
  '#3B82F6', // blue
  '#F59E0B', // amber
  '#EF4444', // red
  '#8B5CF6', // purple
  '#EC4899', // pink
  '#06B6D4', // cyan
  '#84CC16', // lime
];

const STATUS_COLORS: Record<string, string> = {
  '2xx Success': '#10B981',
  '3xx Redirect': '#3B82F6',
  '4xx Client Error': '#F59E0B',
  '5xx Server Error': '#EF4444',
  Other: '#6B7280',
};

// Insight icon component
function InsightIcon({ type }: { type: PerformanceInsight['type'] }) {
  switch (type) {
    case 'error':
      return <AlertCircle className="w-4 h-4 text-red-400" />;
    case 'warning':
      return <AlertTriangle className="w-4 h-4 text-yellow-400" />;
    case 'info':
      return <Info className="w-4 h-4 text-blue-400" />;
    case 'success':
      return <CheckCircle className="w-4 h-4 text-green-400" />;
  }
}

// Stats card component
function StatsCard({
  icon: Icon,
  label,
  value,
  subValue,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  subValue?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 rounded-lg bg-zinc-800/50 border border-zinc-700/50"
    >
      <div className="flex items-center gap-2 text-zinc-500 text-sm mb-2">
        <Icon className="w-4 h-4" />
        {label}
      </div>
      <div className="text-2xl font-bold text-zinc-100">{value}</div>
      {subValue && <div className="text-sm text-zinc-500 mt-1">{subValue}</div>}
    </motion.div>
  );
}

// Custom tooltip for charts
function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value: number; name: string; payload: { color: string } }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="bg-zinc-800 border border-zinc-700 rounded-lg p-3 shadow-lg">
      <p className="text-zinc-300 font-medium mb-1">{label}</p>
      {payload.map((entry, index) => (
        <p
          key={index}
          className="text-sm"
          style={{ color: entry.payload.color || COLORS[index % COLORS.length] }}
        >
          {entry.name}: {entry.value}
        </p>
      ))}
    </div>
  );
}

export function AnalysisPanel() {
  const { analysis, entries, filteredEntries, harFile, fileName } = useHarStore();

  // Prepare chart data
  const statusData = useMemo(() => {
    if (!analysis) return [];
    return Object.entries(analysis.statusDistribution).map(([name, value]) => ({
      name,
      value,
      color: STATUS_COLORS[name] || COLORS[0],
    }));
  }, [analysis]);

  const domainData = useMemo(() => {
    if (!analysis) return [];
    return Object.entries(analysis.domainDistribution)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, value], index) => ({
        name: name.length > 20 ? name.slice(0, 20) + '...' : name,
        fullName: name,
        value,
        color: COLORS[index % COLORS.length],
      }));
  }, [analysis]);

  const typeData = useMemo(() => {
    if (!analysis) return [];
    return Object.entries(analysis.typeDistribution).map(([name, value], index) => ({
      name: name.toUpperCase(),
      value,
      color: COLORS[index % COLORS.length],
    }));
  }, [analysis]);

  // Export handlers
  const handleExportCSV = () => {
    const csv = exportToCSV(filteredEntries);
    downloadFile(csv, `${fileName || 'har'}-export.csv`, 'text/csv');
  };

  const handleExportHar = () => {
    if (!harFile) return;
    const har = exportFilteredHar(harFile, filteredEntries);
    downloadFile(har, `${fileName || 'har'}-filtered.har`, 'application/json');
  };

  const handleExportReport = () => {
    if (!analysis) return;
    const report = generateAnalysisReport(entries, analysis);
    downloadFile(report, `${fileName || 'har'}-report.md`, 'text/markdown');
  };

  const downloadFile = (content: string, filename: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!analysis) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-zinc-500">
        <Activity className="w-12 h-12 mb-4 text-zinc-600" />
        <p className="text-lg">No analysis data</p>
        <p className="text-sm text-zinc-600 mt-1">Upload a HAR file to see analysis</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-zinc-100">Performance Analysis</h2>
            <p className="text-sm text-zinc-500">{fileName}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCSV}>
              <Download className="w-4 h-4 mr-1" />
              CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportHar}>
              <Download className="w-4 h-4 mr-1" />
              HAR
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportReport}>
              <Download className="w-4 h-4 mr-1" />
              Report
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatsCard
            icon={Activity}
            label="Total Requests"
            value={analysis.totalRequests.toLocaleString()}
          />
          <StatsCard
            icon={HardDrive}
            label="Total Size"
            value={formatBytes(analysis.totalSize)}
            subValue={`${formatBytes(analysis.totalTransferredSize)} transferred`}
          />
          <StatsCard
            icon={Clock}
            label="Total Time"
            value={formatDuration(analysis.totalTime)}
          />
          <StatsCard
            icon={AlertTriangle}
            label="Errors"
            value={analysis.errors.length.toString()}
            subValue={
              analysis.errors.length > 0
                ? `${((analysis.errors.length / analysis.totalRequests) * 100).toFixed(1)}% error rate`
                : 'All requests successful'
            }
          />
        </div>

        {/* Insights */}
        {analysis.insights.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-medium text-zinc-400 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Performance Insights
            </h3>
            <div className="space-y-2">
              {analysis.insights.map((insight, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className={cn(
                    'p-3 rounded-lg border flex items-start gap-3',
                    insight.type === 'error' && 'bg-red-500/5 border-red-500/20',
                    insight.type === 'warning' &&
                      'bg-yellow-500/5 border-yellow-500/20',
                    insight.type === 'info' && 'bg-blue-500/5 border-blue-500/20',
                    insight.type === 'success' &&
                      'bg-green-500/5 border-green-500/20'
                  )}
                >
                  <InsightIcon type={insight.type} />
                  <div>
                    <p className="text-sm font-medium text-zinc-200">
                      {insight.title}
                    </p>
                    <p className="text-sm text-zinc-500 mt-0.5">
                      {insight.description}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        <Separator />

        {/* Charts Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Status Distribution */}
          <div className="p-4 rounded-lg bg-zinc-800/30 border border-zinc-700/50">
            <h3 className="text-sm font-medium text-zinc-400 mb-4">
              Status Distribution
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    formatter={(value) => (
                      <span className="text-xs text-zinc-400">{value}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Resource Type Distribution */}
          <div className="p-4 rounded-lg bg-zinc-800/30 border border-zinc-700/50">
            <h3 className="text-sm font-medium text-zinc-400 mb-4">
              Resource Types
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={typeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {typeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    formatter={(value) => (
                      <span className="text-xs text-zinc-400">{value}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Domain Distribution */}
          <div className="p-4 rounded-lg bg-zinc-800/30 border border-zinc-700/50 md:col-span-2">
            <h3 className="text-sm font-medium text-zinc-400 mb-4 flex items-center gap-2">
              <Globe className="w-4 h-4" />
              Top Domains
            </h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={domainData} layout="vertical">
                  <XAxis type="number" stroke="#71717a" fontSize={12} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="#71717a"
                    fontSize={12}
                    width={150}
                    tick={{ fill: '#a1a1aa' }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const data = payload[0].payload;
                      return (
                        <div className="bg-zinc-800 border border-zinc-700 rounded-lg p-3 shadow-lg">
                          <p className="text-zinc-300 font-medium text-sm mb-1">
                            {data.fullName}
                          </p>
                          <p className="text-sm text-zinc-400">
                            {data.value} requests
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                    {domainData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Largest and Slowest Requests */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {analysis.largestRequest && (
            <div className="p-4 rounded-lg bg-zinc-800/30 border border-zinc-700/50">
              <h3 className="text-sm font-medium text-zinc-400 mb-3 flex items-center gap-2">
                <Layers className="w-4 h-4" />
                Largest Request
              </h3>
              <div className="space-y-2">
                <p className="text-zinc-200 text-sm font-mono truncate">
                  {analysis.largestRequest.request.url}
                </p>
                <div className="flex items-center gap-4">
                  <Badge variant="secondary">
                    {formatBytes(
                      analysis.largestRequest.response._transferSize ||
                        analysis.largestRequest.response.content.size ||
                        0
                    )}
                  </Badge>
                  <span className="text-zinc-500 text-sm">
                    {analysis.largestRequest.response.content.mimeType}
                  </span>
                </div>
              </div>
            </div>
          )}

          {analysis.slowestRequest && (
            <div className="p-4 rounded-lg bg-zinc-800/30 border border-zinc-700/50">
              <h3 className="text-sm font-medium text-zinc-400 mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Slowest Request
              </h3>
              <div className="space-y-2">
                <p className="text-zinc-200 text-sm font-mono truncate">
                  {analysis.slowestRequest.request.url}
                </p>
                <div className="flex items-center gap-4">
                  <Badge
                    variant={
                      analysis.slowestRequest.time >= 3000
                        ? 'destructive'
                        : 'warning'
                    }
                  >
                    {formatDuration(analysis.slowestRequest.time)}
                  </Badge>
                  <span className="text-zinc-500 text-sm">
                    {analysis.slowestRequest.request.method}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </ScrollArea>
  );
}
