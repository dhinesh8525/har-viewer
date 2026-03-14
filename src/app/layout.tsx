import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "HAR File Viewer | Network Traffic Analyzer",
  description:
    "Fast, free, and open source HAR file viewer. Analyze HTTP Archive files, inspect network requests, view headers, cookies, timing waterfall, and debug API calls.",
  keywords: [
    "HAR viewer",
    "HAR file",
    "HTTP Archive",
    "network analyzer",
    "Chrome DevTools",
    "API debugging",
    "waterfall chart",
    "request inspector",
  ],
  authors: [{ name: "HAR Viewer" }],
  openGraph: {
    title: "HAR File Viewer",
    description: "Fast, free, and open source HAR file viewer",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#09090b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.variable} ${jetbrainsMono.variable} font-sans antialiased bg-zinc-950 text-zinc-100`}
      >
        {children}
      </body>
    </html>
  );
}
