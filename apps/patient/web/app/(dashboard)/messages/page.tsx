'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Card, Input } from '@livfit/ui';
import { isSupabaseConfigured, ROLE_LABELS, ROLE_MESSAGE_COLORS, supabase, supportRepo } from '@livfit/lib';
import { Send } from 'lucide-react';

interface ChatMessage {
  id: string;
  body: string;
  fromPatient: boolean;
  senderLabel: string;
  senderRole: string;
  time: string;
}

const formatRole = (role?: string | null) => (role ? ROLE_LABELS[role] ?? 'Care Team' : 'Care Team');

const INITIAL_MESSAGES: ChatMessage[] = [
  { id: 'm1', body: 'Can I eat curd at night?', fromPatient: true, senderLabel: 'You · Recipient', senderRole: 'recipient', time: '10 min ago' },
  {
    id: 'm1b',
    body: 'Keep your sodium under 5 g today.',
    fromPatient: false,
    senderLabel: 'Dr. Alice · Doctor',
    senderRole: 'doctor',
    time: '6 min ago',
  },
  {
    id: 'm2',
    body: 'Yes, low-salt plain curd is fine in moderation. Keep track of your fluid total for the day.',
    fromPatient: false,
    senderLabel: 'Sarah · Nutritionist',
    senderRole: 'nutritionist',
    time: '4 min ago',
  },
];

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function PatientMessagesPage() {
  const [messages, setMessages] = useState<ChatMessage[]>(isSupabaseConfigured ? [] : INITIAL_MESSAGES);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [topic, setTopic] = useState<'general' | 'diet' | 'workout'>('general');
  const [sending, setSending] = useState(false);

  const loadMessages = useCallback(async (tid: string) => {
    const rows = await supportRepo.listMessages(tid);
    setMessages(
      rows.map((m) => {
        const r = m.sender_role || (m.is_from_staff ? 'doctor' : 'recipient');
        const n = m.sender_name || (m.is_from_staff ? 'Care Team' : 'You');
        return {
          id: m.id,
          body: m.body,
          fromPatient: !m.is_from_staff,
          senderLabel: !m.is_from_staff ? `You · ${formatRole(r)}` : `${n} · ${formatRole(r)}`,
          senderRole: r,
          time: formatTime(m.created_at),
        };
      })
    );
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    (async () => {
      try {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user || !active) return;
        const { data: existing } = await supabase
          .from('support_threads')
          .select('id')
          .eq('user_id', me.user.id)
          .order('last_message_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (existing?.id && active) {
          setThreadId(existing.id as string);
          await loadMessages(existing.id as string);
        }
      } catch (err) {
        console.error('Failed to load patient messages:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadMessages]);

  useEffect(() => {
    if (!isSupabaseConfigured || !threadId) return;
    const channel = supabase
      .channel(`patient-thread-${threadId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'support_messages', filter: `thread_id=eq.${threadId}` },
        (payload) => {
          const m = payload.new as {
            id?: string;
            body?: string;
            is_from_staff?: boolean;
            sender_name?: string | null;
            sender_role?: string | null;
            created_at?: string;
          };
          if (!m.id || !m.body) return;
          const r = m.sender_role || (m.is_from_staff ? 'doctor' : 'recipient');
          const n = m.sender_name || (m.is_from_staff ? 'Care Team' : 'You');
          setMessages((prev) => [
            ...prev.filter((item) => item.id !== m.id),
            {
              id: m.id!,
              body: m.body!,
              fromPatient: !m.is_from_staff,
              senderLabel: !m.is_from_staff ? `You · ${formatRole(r)}` : `${n} · ${formatRole(r)}`,
              senderRole: r,
              time: formatTime(m.created_at ?? new Date().toISOString()),
            },
          ]);
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [threadId]);

  const sendMessage = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setDraft('');
    setSending(true);
    try {
      if (isSupabaseConfigured) {
        const { data: me } = await supabase.auth.getUser();
        if (!me.user) throw new Error('Not signed in');
        let activeThreadId = threadId;
        if (!activeThreadId) {
          const { data: created, error } = await supabase
            .from('support_threads')
            .insert({
              user_id: me.user.id,
              subject: `${topic} request`,
              is_help_request: true,
              status: 'open',
              last_message_preview: text,
            })
            .select('id')
            .single();
          if (error) throw error;
          activeThreadId = created.id as string;
          setThreadId(activeThreadId);
        }
        const msg = await supportRepo.sendMessage({
          thread_id: activeThreadId,
          sender_id: me.user.id,
          sender_name: me.user.email?.split('@')[0] || 'Patient',
          sender_role: 'recipient',
          body: text,
          is_from_staff: false,
        });
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== msg.id),
          { id: msg.id, body: msg.body, fromPatient: true, senderLabel: 'You', senderRole: 'recipient', time: formatTime(msg.created_at) },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: `m-${Date.now()}`, body: text, fromPatient: true, senderLabel: 'You', senderRole: 'recipient', time: 'Just now' },
        ]);
      }
    } catch (err) {
      console.error('Failed to send message:', err);
      setDraft(text);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Messages</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Direct chat and Help Requests with your assigned care team.
          </p>
        </div>
        <div className="flex gap-2">
          {(['general', 'diet', 'workout'] as const).map((t) => (
            <Button
              key={t}
              size="sm"
              variant={topic === t ? 'secondary' : 'outline'}
              onClick={() => setTopic(t)}
              className="capitalize"
            >
              {t}
            </Button>
          ))}
        </div>
      </div>

      <Card className="flex min-h-[460px] flex-col border-border/60 shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <span className="font-semibold text-foreground">Care Team</span>
          <Badge variant="outline" className="capitalize">
            {topic} request
          </Badge>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {messages.map((m) => {
            const tone = ROLE_MESSAGE_COLORS[m.senderRole] ?? ROLE_MESSAGE_COLORS.recipient;
            return (
              <div
                key={m.id}
                style={{
                  backgroundColor: tone.bg,
                  borderLeft: `4px solid ${tone.border}`,
                  marginLeft: m.fromPatient ? 'auto' : undefined,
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
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask your doctor or nutritionist..."
            onKeyDown={(e) => {
              if (e.key === 'Enter') sendMessage();
            }}
          />
          <Button onClick={sendMessage} className="gap-1.5">
            <Send className="h-4 w-4" />
            Send
          </Button>
        </div>
      </Card>
    </div>
  );
}
