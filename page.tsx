'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth';
import { Button, Tabs } from '@/components/ui';
import { Header } from '@/components/header';
import { ComposeEmailModal } from '@/components/compose-modal';
import { ScheduledEmailsTable } from '@/components/scheduled-emails-table';
import { SentEmailsTable } from '@/components/sent-emails-table';

export default function Dashboard() {
  const { user, isLoading } = useAuth();
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  if (isLoading) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>;
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />

      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-8 flex items-center justify-between">
          <h1 className="text-3xl font-bold text-gray-900">Email Scheduler Dashboard</h1>
          <Button
            variant="secondary"
            size="lg"
            onClick={() => setIsComposeOpen(true)}
          >
            ✉️ Compose New Email
          </Button>
        </div>

        <Tabs
          tabs={[
            {
              label: 'Scheduled Emails',
              value: 'scheduled',
              content: <ScheduledEmailsTable key={`scheduled-${refreshTrigger}`} />,
            },
            {
              label: 'Sent Emails',
              value: 'sent',
              content: <SentEmailsTable key={`sent-${refreshTrigger}`} />,
            },
          ]}
        />
      </main>

      <ComposeEmailModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onSuccess={() => setRefreshTrigger((prev) => prev + 1)}
      />
    </div>
  );
}

function LoginPage() {
  const { login } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [image, setImage] = useState('');

  const handleDemoLogin = () => {
    login({
      id: '1',
      name: name || 'Demo User',
      email: email || 'demo@example.com',
      image: image || 'https://api.dicebear.com/7.x/avataaars/svg?seed=demo',
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-500 to-blue-600 px-4">
      <div className="w-full max-w-md rounded-lg bg-white shadow-xl">
        <div className="px-6 py-12">
          <div className="mb-8 text-center">
            <div className="mb-4 text-5xl">📧</div>
            <h1 className="text-3xl font-bold text-gray-900">Email Scheduler</h1>
            <p className="mt-2 text-gray-600">Production-grade email job scheduler</p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="mt-1 w-full rounded border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                className="mt-1 w-full rounded border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Avatar URL (optional)</label>
              <input
                type="text"
                value={image}
                onChange={(e) => setImage(e.target.value)}
                placeholder="https://example.com/avatar.jpg"
                className="mt-1 w-full rounded border border-gray-300 px-3 py-2 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <Button
              onClick={handleDemoLogin}
              className="mt-6 w-full"
              size="lg"
            >
              Continue to Dashboard
            </Button>

            <p className="mt-4 text-center text-sm text-gray-600">
              🔒 Demo login - Google OAuth implementation available
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
