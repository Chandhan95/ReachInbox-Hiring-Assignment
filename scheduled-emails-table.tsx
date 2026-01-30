'use client';

import React, { useEffect, useState } from 'react';
import { getScheduledEmails, ScheduledEmail } from '@/lib/api';
import { Loading, EmptyState, Card } from './ui';

export function ScheduledEmailsTable() {
  const [emails, setEmails] = useState<ScheduledEmail[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);

  const limit = 50;

  useEffect(() => {
    fetchEmails();
  }, [page]);

  const fetchEmails = async () => {
    setIsLoading(true);
    try {
      const data = await getScheduledEmails(limit, page * limit);
      setEmails(data.emails);
      setTotal(data.pagination.total);
    } catch (error) {
      console.error('Failed to fetch scheduled emails:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading && emails.length === 0) {
    return <Loading message="Loading scheduled emails..." />;
  }

  if (emails.length === 0) {
    return (
      <EmptyState
        icon="📭"
        title="No Scheduled Emails"
        description="Start by composing a new email to schedule sending"
      />
    );
  }

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'bg-yellow-50 text-yellow-800 border-yellow-200',
      processing: 'bg-blue-50 text-blue-800 border-blue-200',
      sent: 'bg-green-50 text-green-800 border-green-200',
      failed: 'bg-red-50 text-red-800 border-red-200',
    };
    return colors[status] || colors.pending;
  };

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50">
              <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                Recipient
              </th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                Subject
              </th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                Scheduled Time
              </th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {emails.map((email) => (
              <tr
                key={email.id}
                className="border-b border-gray-100 hover:bg-gray-50"
              >
                <td className="px-6 py-4 text-sm text-gray-900">
                  {email.recipient_email}
                </td>
                <td className="max-w-xs px-6 py-4 text-sm text-gray-900">
                  <div className="truncate">{email.subject}</div>
                </td>
                <td className="px-6 py-4 text-sm text-gray-600">
                  {new Date(email.scheduled_time).toLocaleString()}
                </td>
                <td className="px-6 py-4">
                  <span
                    className={`inline-block rounded-full border px-3 py-1 text-xs font-medium capitalize ${getStatusColor(email.status)}`}
                  >
                    {email.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <div className="text-sm text-gray-600">
          Showing {page * limit + 1} to {Math.min((page + 1) * limit, total)} of{' '}
          {total} emails
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setPage(Math.max(0, page - 1))}
            disabled={page === 0}
            className="rounded border border-gray-300 px-3 py-1 text-sm disabled:opacity-50"
          >
            Previous
          </button>
          <span className="px-3 py-1 text-sm">Page {page + 1}</span>
          <button
            onClick={() => setPage(page + 1)}
            disabled={(page + 1) * limit >= total}
            className="rounded border border-gray-300 px-3 py-1 text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
