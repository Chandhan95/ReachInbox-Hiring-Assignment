import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Email Scheduler | ReachInbox',
  description: 'Production-grade email job scheduler with BullMQ and Redis',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
