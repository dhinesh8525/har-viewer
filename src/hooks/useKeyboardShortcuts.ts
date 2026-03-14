'use client';

import { useEffect, useCallback, useRef } from 'react';
import { useHarStore } from '@/store/har-store';

interface ShortcutInfo {
  key: string;
  description: string;
  modifiers: {
    ctrl?: boolean;
    meta?: boolean;
    shift?: boolean;
    alt?: boolean;
  };
}

export function useKeyboardShortcuts() {
  // Use refs to avoid stale closures in event handler
  const storeRef = useRef(useHarStore.getState());

  // Keep store ref up to date
  useEffect(() => {
    const unsubscribe = useHarStore.subscribe((state) => {
      storeRef.current = state;
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        // Only handle Escape in inputs
        if (e.key !== 'Escape') {
          return;
        }
      }

      const store = storeRef.current;

      // j or ArrowDown - Next request
      if (e.key === 'j' || e.key === 'ArrowDown') {
        if (store.filteredEntries.length === 0) return;

        if (!store.selectedEntry) {
          store.setSelectedEntry(store.filteredEntries[0]);
          return;
        }

        const currentIndex = store.filteredEntries.findIndex(
          (entry) => entry._id === store.selectedEntry?._id
        );
        if (currentIndex < store.filteredEntries.length - 1) {
          store.setSelectedEntry(store.filteredEntries[currentIndex + 1]);
        }
        return;
      }

      // k or ArrowUp - Previous request
      if (e.key === 'k' || e.key === 'ArrowUp') {
        if (store.filteredEntries.length === 0) return;

        if (!store.selectedEntry) {
          store.setSelectedEntry(
            store.filteredEntries[store.filteredEntries.length - 1]
          );
          return;
        }

        const currentIndex = store.filteredEntries.findIndex(
          (entry) => entry._id === store.selectedEntry?._id
        );
        if (currentIndex > 0) {
          store.setSelectedEntry(store.filteredEntries[currentIndex - 1]);
        }
        return;
      }

      // / - Focus search
      if (e.key === '/') {
        e.preventDefault();
        const searchInput = document.querySelector(
          'input[type="text"][placeholder*="Search"]'
        ) as HTMLInputElement;
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
        return;
      }

      // Ctrl/Cmd + F - Focus search
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault();
        const searchInput = document.querySelector(
          'input[type="text"][placeholder*="Search"]'
        ) as HTMLInputElement;
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
        return;
      }

      // v - Toggle view mode
      if (e.key === 'v' && !e.ctrlKey && !e.metaKey) {
        store.setViewMode(store.viewMode === 'table' ? 'waterfall' : 'table');
        return;
      }

      // Escape - Close inspector
      if (e.key === 'Escape') {
        store.setSelectedEntry(null);
        return;
      }

      // b - Toggle sidebar
      if (e.key === 'b' && !e.ctrlKey && !e.metaKey) {
        store.toggleSidebar();
        return;
      }

      // i - Toggle inspector
      if (e.key === 'i' && !e.ctrlKey && !e.metaKey) {
        store.toggleInspector();
        return;
      }

      // Ctrl/Cmd + R - Reset filters
      if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
        e.preventDefault();
        store.resetFilter();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Return shortcut info for display
  const shortcuts: ShortcutInfo[] = [
    { key: 'j / ↓', description: 'Next request', modifiers: {} },
    { key: 'k / ↑', description: 'Previous request', modifiers: {} },
    { key: '/', description: 'Focus search', modifiers: {} },
    { key: 'v', description: 'Toggle view mode', modifiers: {} },
    { key: 'Escape', description: 'Close inspector', modifiers: {} },
    { key: 'b', description: 'Toggle sidebar', modifiers: {} },
    { key: 'i', description: 'Toggle inspector', modifiers: {} },
    { key: 'r', description: 'Reset filters', modifiers: { ctrl: true } },
  ];

  return { shortcuts };
}
