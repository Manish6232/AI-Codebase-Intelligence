import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'DevMind — AI Codebase Intelligence & Developer Assistant',
  description: 'AI developer assistant that connects to a GitHub repository, scans source files, builds vector embeddings, and answers complex codebase architecture questions.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-background text-textMain min-h-screen antialiased">
        {children}
      </body>
    </html>
  );
}

