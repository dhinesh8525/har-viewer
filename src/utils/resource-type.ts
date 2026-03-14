import type { HarEntry, ResourceType } from '@/types/har';

// Determine resource type from MIME type and URL
export function getResourceType(entry: HarEntry): ResourceType {
  const mimeType = entry.response.content.mimeType?.toLowerCase() || '';
  const url = entry.request.url.toLowerCase();

  // Check for document types
  if (
    mimeType.includes('text/html') ||
    mimeType.includes('application/xhtml')
  ) {
    return 'document';
  }

  // Check for stylesheets
  if (mimeType.includes('text/css')) {
    return 'stylesheet';
  }

  // Check for scripts
  if (
    mimeType.includes('javascript') ||
    mimeType.includes('application/json') ||
    mimeType.includes('text/json')
  ) {
    // Differentiate between XHR/fetch and script files
    const headers = entry.request.headers.map((h) => h.name.toLowerCase());
    if (
      headers.includes('x-requested-with') ||
      entry.request.headers.some(
        (h) =>
          h.name.toLowerCase() === 'accept' &&
          h.value.includes('application/json')
      )
    ) {
      return 'xhr';
    }
    if (mimeType.includes('javascript')) {
      return 'script';
    }
    return 'xhr';
  }

  // Check for images
  if (
    mimeType.includes('image/') ||
    url.match(/\.(png|jpg|jpeg|gif|webp|svg|ico|bmp)(\?|$)/i)
  ) {
    return 'image';
  }

  // Check for fonts
  if (
    mimeType.includes('font/') ||
    mimeType.includes('application/font') ||
    url.match(/\.(woff2?|ttf|otf|eot)(\?|$)/i)
  ) {
    return 'font';
  }

  // Check for media
  if (
    mimeType.includes('video/') ||
    mimeType.includes('audio/') ||
    url.match(/\.(mp4|webm|ogg|mp3|wav|m4a)(\?|$)/i)
  ) {
    return 'media';
  }

  // Check for WebSocket
  if (url.startsWith('ws://') || url.startsWith('wss://')) {
    return 'websocket';
  }

  // Default to XHR for most API calls
  if (mimeType.includes('application/')) {
    return 'xhr';
  }

  return 'other';
}

// Get resource type label
export function getResourceTypeLabel(type: ResourceType): string {
  const labels: Record<ResourceType, string> = {
    document: 'Doc',
    stylesheet: 'CSS',
    script: 'JS',
    image: 'Img',
    font: 'Font',
    xhr: 'XHR',
    fetch: 'Fetch',
    websocket: 'WS',
    media: 'Media',
    other: 'Other',
  };
  return labels[type];
}

// Get resource type color
export function getResourceTypeColor(type: ResourceType): string {
  const colors: Record<ResourceType, string> = {
    document: 'bg-blue-500',
    stylesheet: 'bg-purple-500',
    script: 'bg-yellow-500',
    image: 'bg-green-500',
    font: 'bg-pink-500',
    xhr: 'bg-orange-500',
    fetch: 'bg-orange-400',
    websocket: 'bg-teal-500',
    media: 'bg-red-500',
    other: 'bg-gray-500',
  };
  return colors[type];
}

// Get resource type icon color for text
export function getResourceTypeTextColor(type: ResourceType): string {
  const colors: Record<ResourceType, string> = {
    document: 'text-blue-400',
    stylesheet: 'text-purple-400',
    script: 'text-yellow-400',
    image: 'text-green-400',
    font: 'text-pink-400',
    xhr: 'text-orange-400',
    fetch: 'text-orange-300',
    websocket: 'text-teal-400',
    media: 'text-red-400',
    other: 'text-gray-400',
  };
  return colors[type];
}
