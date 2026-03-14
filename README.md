# HAR File Viewer

A modern, production-ready HAR (HTTP Archive) file viewer built with Next.js. Analyze network traffic, inspect requests, view timing waterfalls, and debug API calls - all locally in your browser.

## Features

### Core Features
- **Drag & Drop Upload** - Simply drop your .har or .json file
- **Large File Support** - Handle HAR files up to 200MB with streaming parsing
- **Waterfall Visualization** - Chrome DevTools-style timing waterfall
- **Request Inspector** - Full details for headers, payload, response, cookies, timing
- **Advanced Filtering** - Filter by status, method, domain, type, and search

### Performance
- **Virtualized Lists** - Smooth scrolling with 100k+ entries
- **Web Worker Parsing** - Non-blocking file parsing
- **Memoized Rendering** - Optimized re-renders

### Privacy & Security
- **Local Processing** - No data uploaded to servers
- **Automatic Redaction** - Sensitive headers/cookies hidden by default
- **Toggle Sensitive Data** - Reveal redacted data when needed

### Developer Tools
- **Copy as cURL/Fetch/Axios** - Export requests in various formats
- **CSV Export** - Export request data to CSV
- **HAR Export** - Export filtered HAR files
- **Analysis Reports** - Generate markdown reports

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: ShadCN UI + Radix UI
- **Animations**: Framer Motion
- **State Management**: Zustand
- **Charts**: Recharts
- **Virtualization**: TanStack Virtual

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/har-viewer.git
cd har-viewer

# Install dependencies
npm install

# Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
# Build for production
npm run build

# Start production server
npm start
```

### Docker Deployment

```bash
# Build and run with Docker Compose
docker-compose up -d

# Or build manually
docker build -t har-viewer .
docker run -p 3000:3000 har-viewer
```

## Project Structure

```
har-viewer/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── page.tsx           # Main page
│   │   ├── layout.tsx         # Root layout
│   │   └── globals.css        # Global styles
│   ├── components/
│   │   ├── ui/                # ShadCN UI components
│   │   ├── upload/            # File upload components
│   │   ├── network/           # Network table & waterfall
│   │   ├── inspector/         # Request inspector
│   │   ├── charts/            # Analysis charts
│   │   └── viewer/            # Main viewer layout
│   ├── lib/
│   │   ├── har-parser/        # HAR parsing logic
│   │   └── analysis/          # Analysis & export tools
│   ├── store/                 # Zustand store
│   ├── hooks/                 # Custom React hooks
│   ├── types/                 # TypeScript types
│   ├── utils/                 # Utility functions
│   └── workers/               # Web Workers
├── public/                    # Static assets
├── Dockerfile                 # Docker configuration
└── docker-compose.yml         # Docker Compose config
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `j` / `↓` | Next request |
| `k` / `↑` | Previous request |
| `/` | Focus search |
| `v` | Toggle view mode |
| `b` | Toggle sidebar |
| `i` | Toggle inspector |
| `Escape` | Close inspector |
| `Ctrl+R` | Reset filters |

## API

### HAR Types

The application uses TypeScript types based on the HAR 1.2 specification:

```typescript
interface HarFile {
  log: HarLog;
}

interface HarEntry {
  startedDateTime: string;
  time: number;
  request: HarRequest;
  response: HarResponse;
  timings: HarTimings;
  // ...
}
```

### Store API

```typescript
import { useHarStore } from '@/store/har-store';

// Access state
const { harFile, entries, selectedEntry, filter } = useHarStore();

// Actions
const { setFilter, setSelectedEntry, clearHarFile } = useHarStore();
```

## Performance Optimizations

1. **Virtual Scrolling** - Only renders visible rows
2. **Web Workers** - Parses large files off the main thread
3. **Memoization** - Heavy computations cached with useMemo
4. **Code Splitting** - Components loaded on demand
5. **Streaming Parsing** - Process files in chunks

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License - see [LICENSE](LICENSE) for details.

## Acknowledgments

- Inspired by [Jam.dev HAR Viewer](https://jam.dev/utilities/har-file-viewer)
- Chrome DevTools Network Panel
- [HAR 1.2 Specification](http://www.softwareishard.com/blog/har-12-spec/)
