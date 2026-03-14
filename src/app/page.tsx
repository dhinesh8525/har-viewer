'use client';

import { useHarStore } from '@/store/har-store';
import { UploadPage } from '@/components/upload/UploadPage';
import { HarViewer } from '@/components/viewer/HarViewer';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';

export default function Home() {
  const { harFile } = useHarStore();

  // Initialize keyboard shortcuts
  useKeyboardShortcuts();

  return harFile ? <HarViewer /> : <UploadPage />;
}
