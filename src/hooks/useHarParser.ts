'use client';

import { useCallback, useState, useRef, useEffect } from 'react';
import type { ParsedHarResult } from '@/types/har';
import { parseHarString, parseHarFileStreaming } from '@/lib/har-parser';

// Large file threshold for using web worker
const WORKER_THRESHOLD = 10 * 1024 * 1024; // 10MB

interface ParseState {
  isLoading: boolean;
  progress: number;
  error: string | null;
  result: ParsedHarResult | null;
}

export function useHarParser() {
  const [state, setState] = useState<ParseState>({
    isLoading: false,
    progress: 0,
    error: null,
    result: null,
  });

  const workerRef = useRef<Worker | null>(null);

  // Cleanup worker on unmount
  useEffect(() => {
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
      }
    };
  }, []);

  const parseString = useCallback(async (text: string): Promise<ParsedHarResult> => {
    setState({ isLoading: true, progress: 0, error: null, result: null });

    try {
      // For large strings, use web worker if available
      if (text.length > WORKER_THRESHOLD && typeof Worker !== 'undefined') {
        return await parseWithWorker(text, (progress) => {
          setState((prev) => ({ ...prev, progress }));
        });
      }

      // For smaller strings, parse directly
      setState((prev) => ({ ...prev, progress: 50 }));
      const result = parseHarString(text);
      setState((prev) => ({ ...prev, progress: 100 }));

      if (!result.success) {
        setState({
          isLoading: false,
          progress: 0,
          error: result.error || 'Parse failed',
          result: null,
        });
        return result;
      }

      setState({
        isLoading: false,
        progress: 100,
        error: null,
        result,
      });

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setState({
        isLoading: false,
        progress: 0,
        error: errorMessage,
        result: null,
      });
      return { success: false, error: errorMessage };
    }
  }, []);

  const parseFile = useCallback(
    async (file: File): Promise<ParsedHarResult> => {
      setState({ isLoading: true, progress: 0, error: null, result: null });

      try {
        // Use streaming for large files
        if (file.size > WORKER_THRESHOLD) {
          const result = await parseHarFileStreaming(file, (progress) => {
            setState((prev) => ({ ...prev, progress: progress * 0.9 }));
          });

          setState((prev) => ({ ...prev, progress: 100 }));

          if (!result.success) {
            setState({
              isLoading: false,
              progress: 0,
              error: result.error || 'Parse failed',
              result: null,
            });
            return result;
          }

          setState({
            isLoading: false,
            progress: 100,
            error: null,
            result,
          });

          return result;
        }

        // For smaller files, read all at once
        setState((prev) => ({ ...prev, progress: 30 }));
        const text = await file.text();
        setState((prev) => ({ ...prev, progress: 60 }));

        const result = parseHarString(text);
        setState((prev) => ({ ...prev, progress: 100 }));

        if (!result.success) {
          setState({
            isLoading: false,
            progress: 0,
            error: result.error || 'Parse failed',
            result: null,
          });
          return result;
        }

        setState({
          isLoading: false,
          progress: 100,
          error: null,
          result,
        });

        return result;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        setState({
          isLoading: false,
          progress: 0,
          error: errorMessage,
          result: null,
        });
        return { success: false, error: errorMessage };
      }
    },
    []
  );

  const reset = useCallback(() => {
    setState({
      isLoading: false,
      progress: 0,
      error: null,
      result: null,
    });
  }, []);

  return {
    ...state,
    parseString,
    parseFile,
    reset,
  };
}

// Parse with web worker
async function parseWithWorker(
  text: string,
  onProgress: (progress: number) => void
): Promise<ParsedHarResult> {
  return new Promise((resolve, reject) => {
    try {
      // Create worker from blob to avoid issues with Next.js
      const workerCode = `
        self.onmessage = function(e) {
          const { type, payload } = e.data;

          if (type === 'parse') {
            try {
              self.postMessage({ type: 'progress', progress: 10 });

              let text = payload;
              if (text.charCodeAt(0) === 0xFEFF) {
                text = text.slice(1);
              }

              self.postMessage({ type: 'progress', progress: 30 });

              const data = JSON.parse(text);

              self.postMessage({ type: 'progress', progress: 60 });

              if (!data || !data.log || !Array.isArray(data.log.entries)) {
                self.postMessage({
                  type: 'result',
                  result: { success: false, error: 'Invalid HAR file structure' }
                });
                return;
              }

              // Process entries
              data.log.entries = data.log.entries.map((entry, index) => ({
                ...entry,
                _id: Date.now() + '-' + index,
              }));

              self.postMessage({ type: 'progress', progress: 100 });
              self.postMessage({
                type: 'result',
                result: { success: true, data }
              });
            } catch (error) {
              self.postMessage({
                type: 'result',
                result: { success: false, error: error.message }
              });
            }
          }
        };
      `;

      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const worker = new Worker(URL.createObjectURL(blob));

      worker.onmessage = (e) => {
        const { type, progress, result } = e.data;

        if (type === 'progress') {
          onProgress(progress);
        } else if (type === 'result') {
          worker.terminate();
          resolve(result);
        }
      };

      worker.onerror = (error) => {
        worker.terminate();
        reject(new Error(error.message));
      };

      worker.postMessage({ type: 'parse', payload: text });
    } catch (error) {
      reject(error);
    }
  });
}
