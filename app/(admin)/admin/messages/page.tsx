'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  Copy,
  ExternalLink,
  Inbox,
  Mail,
  MessageSquare,
  RefreshCcw,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { formatDateTime } from '@/lib/utils';

interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  status: string;
  created_at: string;
}

type StatusFilter = 'all' | 'new' | 'read';

export default function AdminMessagesPage() {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<{
    configured: boolean;
    provider: string | null;
  } | null>(null);

  const loadMessages = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data, error } = await supabase
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) {
      showToast('Could not load messages.', 'error');
    } else {
      setMessages((data ?? []) as ContactMessage[]);
    }
    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    if (!isAdmin) return;
    void loadMessages();
  }, [isAdmin, loadMessages]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/integration-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setEmailStatus({
            configured: Boolean(data.emailConfigured),
            provider: data.emailProvider ?? null,
          });
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (statusFilter === 'new' && m.status !== 'new') return false;
      if (statusFilter === 'read' && m.status === 'new') return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.subject || '').toLowerCase().includes(q) ||
        m.message.toLowerCase().includes(q)
      );
    });
  }, [messages, search, statusFilter]);

  const newCount = messages.filter((m) => m.status === 'new').length;
  const todayCount = messages.filter(
    (m) => new Date(m.created_at).toDateString() === new Date().toDateString()
  ).length;

  const markAsRead = async (message: ContactMessage) => {
    if (message.status !== 'new') return;
    setMarkingId(message.id);
    const supabase = createClient();
    const { error } = await supabase
      .from('contact_messages')
      .update({ status: 'read' })
      .eq('id', message.id);
    setMarkingId(null);
    if (error) {
      showToast('Could not update the message.', 'error');
      return;
    }
    setMessages((prev) =>
      prev.map((m) => (m.id === message.id ? { ...m, status: 'read' } : m))
    );
  };

  const markAllRead = async () => {
    const unread = messages.filter((m) => m.status === 'new');
    if (unread.length === 0) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('contact_messages')
      .update({ status: 'read' })
      .in('id', unread.map((m) => m.id));
    if (error) {
      showToast('Could not update messages.', 'error');
      return;
    }
    setMessages((prev) => prev.map((m) => ({ ...m, status: 'read' })));
    showToast(`${unread.length} message${unread.length === 1 ? '' : 's'} marked as read.`, 'success');
  };

  const copyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      showToast('Email address copied.', 'success');
    } catch {
      showToast('Could not copy the email address.', 'error');
    }
  };

  if (!isAdmin) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[24px] font-extrabold text-text-primary">
            Customer Messages
          </h1>
          <p className="mt-1 text-[13.5px] text-text-secondary">
            Every enquiry from the contact form lands here — even if email delivery is delayed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => void loadMessages()} className="gap-2">
            <RefreshCcw className="h-4 w-4" />
            Refresh
          </Button>
          <Button variant="outline" onClick={() => void markAllRead()} className="gap-2" disabled={newCount === 0}>
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </Button>
        </div>
      </div>

      {/* Email delivery banner */}
      {emailStatus && !emailStatus.configured && (
        <div className="flex flex-col gap-2 rounded-xl border border-warning/30 bg-amber-50 p-4 sm:flex-row sm:items-start sm:gap-3">
          <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold text-text-primary">
              Email delivery is not configured yet
            </p>
            <p className="mt-0.5 text-[12.5px] leading-relaxed text-text-secondary">
              Messages are saved here, but nothing is forwarded to{' '}
              <span className="font-semibold">blazinggadgetshub@gmail.com</span>. Add{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11.5px] text-royal_purple">
                RESEND_API_KEY
              </code>{' '}
              (or <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11.5px] text-royal_purple">GMAIL_USER</code>{' '}
              + <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11.5px] text-royal_purple">GMAIL_APP_PASSWORD</code>)
              in Vercel → Settings → Environment Variables, then redeploy.
            </p>
          </div>
        </div>
      )}
      {emailStatus?.configured && (
        <div className="flex items-center gap-2.5 rounded-xl border border-success/25 bg-emerald-50 px-4 py-3">
          <Check className="h-4 w-4 text-success" />
          <p className="text-[12.5px] text-text-secondary">
            Email delivery active via{' '}
            <span className="font-semibold text-text-primary">
              {emailStatus.provider === 'resend' ? 'Resend' : 'SMTP'}
            </span>{' '}
            — enquiries are forwarded to the business inbox automatically.
          </p>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total messages', value: messages.length, icon: Inbox },
          { label: 'Unread', value: newCount, icon: Mail },
          { label: 'Today', value: todayCount, icon: MessageSquare },
        ].map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="flex items-center gap-3 rounded-xl border border-border-subtle bg-white p-4"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-royal_purple-soft text-royal_purple">
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <span>
              <span className="block font-display text-[20px] font-extrabold leading-none text-text-primary">
                {value}
              </span>
              <span className="mt-1 block text-[11.5px] text-text-secondary">{label}</span>
            </span>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, subject or message…"
            aria-label="Search messages"
            className="h-11 w-full rounded-lg border border-border-subtle bg-white pl-9 pr-3 text-[13.5px] text-text-primary placeholder:text-text-secondary/60 focus:border-royal_purple focus:outline-none"
          />
        </div>
        <div className="flex gap-1.5">
          {(['all', 'new', 'read'] as StatusFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStatusFilter(f)}
              className={`h-11 rounded-lg px-4 text-[12.5px] font-semibold capitalize transition-colors cursor-pointer ${
                statusFilter === f
                  ? 'bg-royal_purple text-white'
                  : 'border border-border-subtle bg-white text-text-secondary hover:text-text-primary'
              }`}
            >
              {f}
              {f === 'new' && newCount > 0 ? ` (${newCount})` : ''}
            </button>
          ))}
        </div>
      </div>

      {/* Message list */}
      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border-subtle bg-white py-16">
          <div className="h-8 w-8 rounded-full border-2 border-royal_purple border-t-transparent animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-subtle bg-white py-14 text-center">
          <Inbox className="mx-auto h-9 w-9 text-text-secondary/50" />
          <p className="mt-3 font-display text-[15px] font-bold text-text-primary">
            {messages.length === 0 ? 'No messages yet' : 'No messages match your filters'}
          </p>
          <p className="mt-1 text-[12.5px] text-text-secondary">
            Contact form enquiries will appear here as soon as customers reach out.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((m) => {
            const isNew = m.status === 'new';
            const expanded = expandedId === m.id;
            return (
              <li
                key={m.id}
                className={`overflow-hidden rounded-xl border bg-white transition-colors ${
                  isNew ? 'border-royal_purple/30' : 'border-border-subtle'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setExpandedId(expanded ? null : m.id);
                    if (isNew) void markAsRead(m);
                  }}
                  className="flex w-full items-start gap-3 p-4 text-left cursor-pointer"
                >
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-[14px] font-bold ${
                      isNew ? 'bg-royal_purple text-white' : 'bg-soft_lavender_grey text-text-secondary'
                    }`}
                  >
                    {(m.name || '?').trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-[14.5px] font-bold text-text-primary">
                        {m.name}
                      </span>
                      {isNew && (
                        <span className="rounded-full bg-royal_purple px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                          New
                        </span>
                      )}
                      <span className="text-[11.5px] text-text-secondary">
                        {formatDateTime(m.created_at)}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[12.5px] font-medium text-royal_purple">
                      {m.subject || '(no subject)'}
                    </span>
                    <span
                      className={`mt-1 block text-[12.5px] leading-relaxed text-text-secondary ${
                        expanded ? '' : 'line-clamp-2'
                      }`}
                    >
                      {m.message}
                    </span>
                    <span className="mt-1.5 block text-[12px] text-text-secondary">
                      {m.email}
                    </span>
                  </span>
                </button>

                {expanded && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle bg-soft_lavender_grey/50 px-4 py-3">
                    <a
                      href={`mailto:${m.email}?subject=${encodeURIComponent(
                        `Re: ${m.subject || 'Your enquiry'} — Blazing Gadgets Hub`
                      )}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-royal_purple px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-royal_purple-hover"
                    >
                      <Mail className="h-4 w-4" />
                      Reply by email
                    </a>
                    <button
                      type="button"
                      onClick={() => void copyEmail(m.email)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3.5 text-[12.5px] font-semibold text-text-primary transition-colors hover:border-royal_purple/40 cursor-pointer"
                    >
                      <Copy className="h-4 w-4" />
                      Copy address
                    </button>
                    {isNew && (
                      <button
                        type="button"
                        onClick={() => void markAsRead(m)}
                        disabled={markingId === m.id}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3.5 text-[12.5px] font-semibold text-text-primary transition-colors hover:border-royal_purple/40 disabled:opacity-60 cursor-pointer"
                      >
                        <Check className="h-4 w-4" />
                        Mark as read
                      </button>
                    )}
                    <a
                      href={`https://mail.google.com/mail/u/0/#search/${encodeURIComponent(m.email)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-[12px] font-medium text-text-secondary transition-colors hover:text-royal_purple"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Find in Gmail
                    </a>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
