'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge, Button, Card, Input } from '@livfit/ui';
import { isSupabaseConfigured, ROLE_LABELS, ROLE_MESSAGE_COLORS, supabase, supportRepo } from '@livfit/lib';
import { CheckCircle2, Send } from 'lucide-react';

type InboxFilter = 'all' | 'open' | 'resolved';

interface MessageItem {
  id: string;
  body: string;
  fromStaff: boolean;
  senderLabel: string;
  senderRole: string;
  time: string;
}

interface ThreadItem {
  id: string;
  userId: string;
  userName: string;
  userRole: string;
  isHelpRequest: boolean;
  status: 'open' | 'resolved';
  preview: string;
  messages: MessageItem[];
}

const formatRole = (role?: string | null) => (role ? ROLE_LABELS[role] ?? 'User' : 'User');

const INITIAL_THREADS: ThreadItem[] = [
  {
    id: 't1',
    userId: 'u1',
    userName: 'Arun K',
    userRole: 'recipient',
    isHelpRequest: true,
    status: 'open',
    preview: 'Yes, low-salt plain curd is fine.',
    messages: [
      { id: 'm1', body: 'Can I eat curd at night?', fromStaff: false, senderLabel: 'Arun K · Recipient', senderRole: 'recipient', time: '10 min ago' },
      { id: 'm1b', body: 'Keep salt under 5 g today.', fromStaff: true, senderLabel: 'Dr. Alice · Doctor', senderRole: 'doctor', time: '6 min ago' },
      { id: 'm1c', body: 'Yes, low-salt plain curd is fine in moderation.', fromStaff: true, senderLabel: 'Sarah · Nutritionist', senderRole: 'nutritionist', time: '4 min ago' },
    ],
  },
  {
    id: 't2',
    userId: 'u2',
    userName: 'Meena S',
    userRole: 'donor',
    isHelpRequest: false,
    status: 'open',
    preview: 'YouTube link opened fine, thanks!',
    messages: [
      { id: 'm2', body: 'YouTube link opened fine, thanks!', fromStaff: false, senderLabel: 'Meena S · Donor', senderRole: 'donor', time: '1 h ago' },
      { id: 'm2b', body: 'Great! Reach out if you need anything.', fromStaff: true, senderLabel: 'Admin · Client Admin', senderRole: 'client_admin', time: '45 min ago' },
    ],
  },
  {
    id: 't3',
    userId: 'u3',
    userName: 'Ravi P',
    userRole: 'recipient',
    isHelpRequest: true,
    status: 'open',
    preview: 'Feeling tired after upper body workout',
    messages: [
      { id: 'm3', body: 'Feeling tired after upper body workout', fromStaff: false, senderLabel: 'Ravi P · Recipient', senderRole: 'recipient', time: '2 h ago' },
    ],
  },
];

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function MessagesPage() {
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [threads, setThreads] = useState<ThreadItem[]>(isSupabaseConfigured ? [] : INITIAL_THREADS);
  const [selectedId, setSelectedId] = useState<string>(isSupabaseConfigured ? '' : 't1');
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  const loadThreads = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      const rows = await supportRepo.listThreads();
      const userIds = Array.from(new Set(rows.map((r) => r.user_id)));
      const nameMap = new Map<string, { name: string; role: string }>();
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name, email, role')
          .in('id', userIds);
        for (const p of profiles ?? []) {
          nameMap.set(p.id as string, {
            name: (p.full_name as string) || (p.email as string) || 'Patient',
            role: (p.role as string) || 'recipient',
          });
        }
      }
      setThreads((prev) => {
        const prevMap = new Map(prev.map((t) => [t.id, t.messages]));
        return rows.map((r) => {
          const info = nameMap.get(r.user_id);
          return {
            id: r.id,
            userId: r.user_id,
            userName: info?.name ?? 'Patient',
            userRole: info?.role ?? 'recipient',
            isHelpRequest: r.is_help_request,
            status: r.status,
            preview: r.last_message_preview || r.subject || 'No messages yet',
            messages: prevMap.get(r.id) ?? [],
          };
        });
      });
      setSelectedId((cur) => cur || rows[0]?.id || '');
    } catch (err) {
      console.error('Failed to load support threads:', err);
    }
  }, []);

  const loadMessages = useCallback(async (threadId: string) => {
    if (!isSupabaseConfigured || !threadId) return;
    try {
      const msgs = await supportRepo.listMessages(threadId);
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? {
                ...t,
                messages: msgs.map((m) => {
                  const r = m.sender_role || (m.is_from_staff ? 'doctor' : t.userRole);
                  const n = m.sender_name || (m.is_from_staff ? 'Care Team' : t.userName);
                  return {
                    id: m.id,
                    body: m.body,
                    fromStaff: m.is_from_staff,
                    senderLabel: `${n} · ${formatRole(r)}`,
                    senderRole: r,
                    time: formatTime(m.created_at),
                  };
                }),
              }
            : t
        )
      );
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    void loadThreads();
    const channel = supabase
      .channel('staff-support-inbox')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_threads' }, () => {
        void loadThreads();
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages' }, (payload) => {
        const row = payload.new as { thread_id?: string };
        if (row.thread_id) {
          void loadMessages(row.thread_id);
        }
        void loadThreads();
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadThreads, loadMessages]);

  useEffect(() => {
    if (isSupabaseConfigured && selectedId) {
      void loadMessages(selectedId);
    }
  }, [selectedId, loadMessages]);

  const filtered = useMemo(() => {
    return threads.filter((t) => {
      if (filter === 'open') return t.isHelpRequest && t.status === 'open';
      if (filter === 'resolved') return t.isHelpRequest && t.status === 'resolved';
      return true;
    });
  }, [threads, filter]);

  const activeThread = threads.find((t) => t.id === selectedId) ?? filtered[0] ?? null;

  const sendReply = async () => {
    if (!activeThread || !reply.trim() || sending) return;
    const text = reply.trim();
    setReply('');
    setSending(true);
    try {
      if (isSupabaseConfigured) {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user) throw new Error('Not signed in');
        const { data: myProfile } = await supabase
          .from('profiles')
          .select('full_name, role')
          .eq('id', me.user.id)
          .maybeSingle();
        const myName = (myProfile?.full_name as string) || 'Staff';
        const myRole = (myProfile?.role as string) || 'client_admin';
        const created = await supportRepo.sendMessage({
          thread_id: activeThread.id,
          sender_id: me.user.id,
          sender_name: myName,
          sender_role: myRole,
          body: text,
          is_from_staff: true,
        });
        const myLabel = `${myName} · ${formatRole(myRole)}`;
        setThreads((prev) =>
          prev.map((t) =>
            t.id === activeThread.id
              ? {
                  ...t,
                  preview: text,
                  messages: [
                    ...t.messages.filter((m) => m.id !== created.id),
                    {
                      id: created.id,
                      body: created.body,
                      fromStaff: true,
                      senderLabel: myLabel,
                      senderRole: myRole,
                      time: formatTime(created.created_at),
                    },
                  ],
                }
              : t
          )
        );
      } else {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === activeThread.id
              ? {
                  ...t,
                  preview: text,
                  messages: [
                    ...t.messages,
                    { id: `m-${Date.now()}`, body: text, fromStaff: true, senderLabel: 'You · Nutritionist', senderRole: 'nutritionist', time: 'Just now' },
                  ],
                }
              : t
          )
        );
      }
    } catch (err) {
      console.error('Failed to send reply:', err);
      setReply(text);
    } finally {
      setSending(false);
    }
  };

  const toggleResolved = async (thread: ThreadItem) => {
    const nextStatus = thread.status === 'open' ? 'resolved' : 'open';
    try {
      if (isSupabaseConfigured) {
        const { data: me } = await supabase.auth.getUser();
        if (me.user) {
          await supportRepo.setHelpRequestStatus(thread.id, nextStatus, me.user.id);
        }
      }
      setThreads((prev) =>
        prev.map((t) => (t.id === thread.id ? { ...t, status: nextStatus } : t))
      );
    } catch (err) {
      console.error('Failed to update help request status:', err);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Messages</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Unified inbox for direct patient chats and Help Requests.
          </p>
        </div>

        <div className="flex gap-2">
          {[
            { value: 'all' as const, label: 'All' },
            { value: 'open' as const, label: 'Help Requests · Open' },
            { value: 'resolved' as const, label: 'Resolved' },
          ].map((tab) => (
            <Button
              key={tab.value}
              size="sm"
              variant={filter === tab.value ? 'default' : 'outline'}
              onClick={() => setFilter(tab.value)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="divide-y divide-border/70 overflow-hidden border-border/60 shadow-sm">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No conversations in this filter.
            </div>
          ) : (
            filtered.map((t) => {
              const tone = ROLE_MESSAGE_COLORS[t.userRole] ?? ROLE_MESSAGE_COLORS.recipient;
              const isSelected = activeThread?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  style={{
                    borderLeft: `5px solid ${tone.border}`,
                    backgroundColor: isSelected ? tone.bg : undefined,
                  }}
                  className="w-full px-4 py-3 text-left transition-colors hover:opacity-90"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-semibold text-foreground">{t.userName}</span>
                      <span
                        className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: tone.badgeBg }}
                      >
                        {formatRole(t.userRole)}
                      </span>
                    </div>
                    {t.isHelpRequest && (
                      <Badge variant={t.status === 'open' ? 'default' : 'secondary'}>
                        {t.status}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{t.preview}</p>
                </button>
              );
            })
          )}
        </Card>

        <Card className="flex min-h-[460px] flex-col border-border/60 shadow-sm">
          {activeThread ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">{activeThread.userName}</span>
                  <Link
                    href={`/patients/${activeThread.userId}`}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Open profile
                  </Link>
                </div>
                {activeThread.isHelpRequest && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => toggleResolved(activeThread)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {activeThread.status === 'open' ? 'Mark resolved' : 'Reopen'}
                  </Button>
                )}
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-5">
                {activeThread.messages.map((m) => {
                  const tone = ROLE_MESSAGE_COLORS[m.senderRole] ?? ROLE_MESSAGE_COLORS.client_admin;
                  return (
                    <div
                      key={m.id}
                      style={{
                        backgroundColor: tone.bg,
                        borderLeft: `4px solid ${tone.border}`,
                        marginLeft: m.fromStaff ? 'auto' : undefined,
                      }}
                      className="max-w-[80%] rounded-2xl px-4 py-2.5 text-sm text-foreground"
                    >
                      <p className="mb-0.5 text-[11px] font-bold" style={{ color: tone.text }}>
                        {m.senderLabel}
                      </p>
                      <p>{m.body}</p>
                      <p className="mt-1 text-[10px] text-slate-600">{m.time}</p>
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-2 border-t border-border p-4">
                <Input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a reply..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') sendReply();
                  }}
                />
                <Button onClick={sendReply} className="gap-1.5">
                  <Send className="h-4 w-4" />
                  Send
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">
              Select a conversation to view messages.
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
