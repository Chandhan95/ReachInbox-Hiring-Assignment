'use client';

import React from 'react';
import { useAuth, User } from '@/lib/auth';
import { Button } from './ui';

export function Header() {
  const { user, logout } = useAuth();

  if (!user) {
    return null;
  }

  return (
    <header className="border-b border-gray-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="text-2xl font-bold text-blue-600">📧 Email Scheduler</div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3">
            {user.image && (
              <img
                src={user.image}
                alt={user.name}
                className="h-10 w-10 rounded-full"
              />
            )}
            <div className="flex flex-col">
              <div className="font-medium text-gray-900">{user.name}</div>
              <div className="text-sm text-gray-600">{user.email}</div>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={logout}
          >
            Logout
          </Button>
        </div>
      </div>
    </header>
  );
}
