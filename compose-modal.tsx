'use client';

import React, { useState } from 'react';
import { Button, Input, Textarea, Modal, Toast } from './ui';
import { scheduleEmails, ScheduleEmailPayload } from '@/lib/api';

interface ComposeEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function ComposeEmailModal({ isOpen, onClose, onSuccess }: ComposeEmailModalProps) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [recipients, setRecipients] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [startTime, setStartTime] = useState('');
  const [delayMs, setDelayMs] = useState('2000');
  const [hourlyLimit, setHourlyLimit] = useState('100');
  const [isLoading, setIsLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [emailCount, setEmailCount] = useState(0);

  // Remove NUL bytes and other problematic control characters
  const sanitize = (s: string) => (s ? s.replace(/\u0000|\x00/g, '').normalize('NFC') : s);

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCsvFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      // Sanitize CSV content before parsing
      const raw = (event.target?.result as string) || '';
      const csv = sanitize(raw);
      const lines = csv.split('\n').map((l) => sanitize(l)).filter((line) => line.trim());
      const emails = lines
        .map((line) => line.trim())
        .filter((email) => email && email.includes('@'));
      if (emails.length < 1) {
        setRecipients('');
        setEmailCount(0);
        return;
      }
      setRecipients(emails.join('\n'));
      setEmailCount(emails.length);
    };
    reader.readAsText(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!subject || !body || !recipients || !senderEmail || !startTime) {
      setToast({ type: 'error', message: 'Please fill all required fields' });
      return;
    }

    const recipientList = recipients
      .split('\n')
      .map((r) => r.trim())
      .filter((r) => r && r.includes('@'));

    if (recipientList.length === 0) {
      setToast({ type: 'error', message: 'No valid email addresses found' });
      return;
    }

    setIsLoading(true);

    try {
      // Sanitize inputs before sending to backend
      const cleanSender = sanitize(senderEmail);
      const cleanSubject = sanitize(subject);
      const cleanBody = sanitize(body);
      const cleanRecipients = recipientList.map((r) => sanitize(r)).filter((r) => r && r.includes('@'));

      if (cleanRecipients.length === 0) {
        setToast({ type: 'error', message: 'No valid email addresses found after sanitization' });
        setIsLoading(false);
        return;
      }

      const payload: ScheduleEmailPayload = {
        recipients: cleanRecipients,
        senderEmail: cleanSender,
        subject: cleanSubject,
        body: cleanBody,
        startTime: new Date(startTime).toISOString(),
        delayBetweenEmailsMs: parseInt(delayMs) || 2000,
        hourlyLimit: parseInt(hourlyLimit) || 100,
      };

      await scheduleEmails(payload);

      setToast({
        type: 'success',
        message: `Successfully scheduled ${recipientList.length} emails!`,
      });

      // Reset form
      setSubject('');
      setBody('');
      setRecipients('');
      setSenderEmail('');
      setStartTime('');
      setDelayMs('2000');
      setHourlyLimit('100');
      setCsvFile(null);
      setEmailCount(0);

      setTimeout(() => {
        onClose();
        onSuccess();
      }, 1500);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to schedule emails';
      setToast({ type: 'error', message });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        title="Compose New Email"
        onClose={onClose}
        size="lg"
      >
        <form
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          <div>
            <label className="block text-sm font-medium text-gray-700">
              From Email *
            </label>
            <Input
              type="email"
              value={senderEmail}
              onChange={(e) => setSenderEmail(e.target.value)}
              placeholder="your-email@example.com"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Subject *
            </label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email subject"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Body (HTML) *
            </label>
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="<h1>Hello!</h1><p>Your email content here...</p>"
              rows={6}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Recipients ({emailCount} emails)
            </label>
            <div className="mb-2 flex gap-2">
              <div className="flex-1">
                <Input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleCsvUpload}
                  placeholder="Upload CSV file"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Upload CSV with one email per line
                </p>
              </div>
            </div>
            <Textarea
              value={recipients}
              onChange={(e) => {
                const sanitized = sanitize(e.target.value);
                setRecipients(sanitized);
                const emails = sanitized
                  .split('\n')
                  .map((l) => l.trim())
                  .filter((line) => line && line.includes('@'));
                setEmailCount(emails.length);
              }}
              placeholder="user@example.com (one per line)"
              rows={4}
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Start Time *
              </label>
              <Input
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Delay Between (ms)
              </label>
              <Input
                type="number"
                value={delayMs}
                onChange={(e) => setDelayMs(e.target.value)}
                placeholder="2000"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Hourly Limit
              </label>
              <Input
                type="number"
                value={hourlyLimit}
                onChange={(e) => setHourlyLimit(e.target.value)}
                placeholder="100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button
              variant="outline"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isLoading}
            >
              Schedule Emails
            </Button>
          </div>
        </form>
      </Modal>

      {toast && (
        <Toast
          type={toast.type}
          message={toast.message}
          onClose={() => setToast(null)}
        />
      )}
    </>
  );
}
