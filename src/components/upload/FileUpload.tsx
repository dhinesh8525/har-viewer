'use client';

import React, { useCallback, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, FileJson, AlertCircle, Loader2, X } from 'lucide-react';
import { useHarStore } from '@/store/har-store';
import { parseHarString, parseHarFileStreaming } from '@/lib/har-parser';
import { cn } from '@/utils/cn';
import { formatBytes } from '@/utils/format';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

// Large file threshold (50MB)
const LARGE_FILE_THRESHOLD = 50 * 1024 * 1024;

export function FileUpload() {
  const [isDragging, setIsDragging] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { setHarFile, setLoading, isLoading, loadingProgress, setError } =
    useHarStore();

  const handleFile = useCallback(
    async (file: File) => {
      setParseError(null);
      setLoading(true, 0);

      const startTime = performance.now();

      try {
        let result;

        // Use streaming parser for large files
        if (file.size > LARGE_FILE_THRESHOLD) {
          result = await parseHarFileStreaming(file, (progress) => {
            setLoading(true, progress * 0.8); // Reserve 20% for processing
          });
        } else {
          setLoading(true, 30);
          const text = await file.text();
          setLoading(true, 60);
          result = parseHarString(text);
        }

        setLoading(true, 90);

        if (!result.success || !result.data) {
          setParseError(result.error || 'Failed to parse HAR file');
          setLoading(false);
          return;
        }

        const parseTime = performance.now() - startTime;

        setHarFile(
          result.data,
          file.name,
          file.size,
          parseTime,
          result.warnings
        );
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error occurred';
        setParseError(errorMessage);
        setError(errorMessage);
      }
    },
    [setHarFile, setLoading, setError]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      const files = Array.from(e.dataTransfer.files);
      const harFile = files.find(
        (f) => f.name.endsWith('.har') || f.name.endsWith('.json')
      );

      if (harFile) {
        handleFile(harFile);
      } else {
        setParseError('Please drop a .har or .json file');
      }
    },
    [handleFile]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        handleFile(file);
      }
    },
    [handleFile]
  );

  const handlePaste = useCallback(
    async (e: React.ClipboardEvent) => {
      const text = e.clipboardData.getData('text');
      if (text) {
        setParseError(null);
        setLoading(true, 0);

        const startTime = performance.now();

        try {
          setLoading(true, 50);
          const result = parseHarString(text);

          if (!result.success || !result.data) {
            setParseError(result.error || 'Failed to parse pasted content');
            setLoading(false);
            return;
          }

          const parseTime = performance.now() - startTime;

          setHarFile(
            result.data,
            'pasted-har.json',
            text.length,
            parseTime,
            result.warnings
          );
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : 'Unknown error occurred';
          setParseError(errorMessage);
          setError(errorMessage);
        }
      }
    },
    [setHarFile, setLoading, setError]
  );

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="flex flex-col items-center justify-center min-h-[60vh] p-8"
    >
      {/* Logo and Title */}
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.2, duration: 0.5 }}
        className="mb-8 text-center"
      >
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center">
          <FileJson className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-3xl font-bold text-zinc-100 mb-2">HAR File Viewer</h1>
        <p className="text-zinc-400">
          Fast, free, and open source HAR analysis tool
        </p>
      </motion.div>

      {/* Upload Zone */}
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: 0.3, duration: 0.5 }}
        className="w-full max-w-2xl"
      >
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onPaste={handlePaste}
          onClick={openFilePicker}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              openFilePicker();
            }
          }}
          className={cn(
            'relative rounded-xl border-2 border-dashed transition-all duration-300 cursor-pointer',
            'bg-zinc-900/50 backdrop-blur-sm',
            'focus:outline-none focus:ring-2 focus:ring-green-500/50',
            isDragging
              ? 'border-green-500 bg-green-500/10 scale-[1.02]'
              : 'border-zinc-700 hover:border-zinc-600 hover:bg-zinc-800/50',
            isLoading && 'pointer-events-none'
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".har,.json"
            onChange={handleFileSelect}
            className="hidden"
            aria-label="Upload HAR file"
          />

          <div className="p-12 flex flex-col items-center">
            <AnimatePresence mode="wait">
              {isLoading ? (
                <motion.div
                  key="loading"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="flex flex-col items-center"
                >
                  <Loader2 className="w-12 h-12 text-green-500 animate-spin mb-4" />
                  <p className="text-zinc-300 mb-4">Parsing HAR file...</p>
                  <div className="w-64">
                    <Progress value={loadingProgress} />
                  </div>
                  <p className="text-zinc-500 text-sm mt-2">
                    {loadingProgress.toFixed(0)}%
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="upload"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="flex flex-col items-center"
                >
                  <motion.div
                    animate={isDragging ? { y: -8, scale: 1.1 } : { y: 0, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                    className={cn(
                      'w-16 h-16 rounded-full flex items-center justify-center mb-4',
                      isDragging ? 'bg-green-500/20' : 'bg-zinc-800'
                    )}
                  >
                    <Upload
                      className={cn(
                        'w-8 h-8 transition-colors',
                        isDragging ? 'text-green-400' : 'text-zinc-400'
                      )}
                    />
                  </motion.div>
                  <p className="text-zinc-300 text-lg mb-2">
                    Drop your .har or .json file here
                  </p>
                  <p className="text-zinc-500 text-sm">
                    or click to browse • paste HAR JSON directly
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Error Message */}
        <AnimatePresence>
          {parseError && (
            <motion.div
              initial={{ opacity: 0, y: -10, height: 0 }}
              animate={{ opacity: 1, y: 0, height: 'auto' }}
              exit={{ opacity: 0, y: -10, height: 0 }}
              className="mt-4 p-4 rounded-lg bg-red-500/10 border border-red-500/30 flex items-start gap-3"
            >
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-red-400 font-medium">Error parsing file</p>
                <p className="text-red-300/80 text-sm mt-1">{parseError}</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setParseError(null)}
                className="shrink-0 hover:bg-red-500/20"
              >
                <X className="w-4 h-4 text-red-400" />
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Features */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5, duration: 0.5 }}
        className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl w-full"
      >
        {[
          {
            title: 'Waterfall View',
            description: 'Visualize request timing like Chrome DevTools',
          },
          {
            title: 'Privacy First',
            description: 'Sensitive data is redacted by default',
          },
          {
            title: 'Large File Support',
            description: 'Handle HAR files up to 200MB efficiently',
          },
        ].map((feature, index) => (
          <motion.div
            key={feature.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 + index * 0.1, duration: 0.5 }}
            className="p-4 rounded-lg bg-zinc-800/50 border border-zinc-700/50"
          >
            <h3 className="text-zinc-200 font-medium mb-1">{feature.title}</h3>
            <p className="text-zinc-500 text-sm">{feature.description}</p>
          </motion.div>
        ))}
      </motion.div>
    </motion.div>
  );
}
