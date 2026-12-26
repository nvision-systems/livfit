import { isSupabaseConfigured, ROLE_LABELS, ROLE_MESSAGE_COLORS, supabase, supportRepo } from '@livfit/lib';
import { Send, User as UserIcon } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ROLE_PALETTES } from '../../constants/palette';
import { getDevBypassRole } from '../../lib/devAuth';

interface ChatMsg {
  id: string;
  body: string;
  fromPatient: boolean;
  senderLabel: string;
  senderRole: string;
  time: string;
}

const formatRole = (role?: string | null) => (role ? ROLE_LABELS[role] ?? 'Care Team' : 'Care Team');

const PREVIEW_MESSAGES: ChatMsg[] = [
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

export default function ChatScreen() {
  const role = (getDevBypassRole() as 'recipient' | 'donor') ?? 'recipient';
  const palette = ROLE_PALETTES[role];

  const [messages, setMessages] = useState<ChatMsg[]>(isSupabaseConfigured ? [] : PREVIEW_MESSAGES);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);

  const loadMessages = useCallback(async (tid: string) => {
    const rows = await supportRepo.listMessages(tid);
    setMessages(
      rows.map((m) => {
        const r = m.sender_role || (m.is_from_staff ? 'doctor' : role);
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
  }, [role]);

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
        console.error('Failed to load mobile messages:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadMessages]);

  useEffect(() => {
    if (!isSupabaseConfigured || !threadId) return;
    const channel = supabase
      .channel(`mobile-thread-${threadId}`)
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
          const r = m.sender_role || (m.is_from_staff ? 'doctor' : role);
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
  }, [threadId, role]);

  const handleSend = async () => {
    const text = newMessage.trim();
    if (!text || sending) return;
    setNewMessage('');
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
              subject: 'Patient help request',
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
          sender_role: role,
          body: text,
          is_from_staff: false,
        });
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== msg.id),
          { id: msg.id, body: msg.body, fromPatient: true, senderLabel: 'You', senderRole: role, time: formatTime(msg.created_at) },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: `m-${Date.now()}`, body: text, fromPatient: true, senderLabel: 'You', senderRole: role, time: 'Just now' },
        ]);
      }
    } catch (err) {
      console.error('Failed to send mobile message:', err);
      setNewMessage(text);
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={[styles.avatar, { backgroundColor: palette.secondary }]}>
            <UserIcon size={16} color={palette.primary} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Care Team</Text>
            <Text style={[styles.headerSub, { color: palette.primary }]}>
              Direct chat &amp; Help Requests
            </Text>
          </View>
        </View>

        <FlatList
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                Ask your doctor or nutritionist a question to start a conversation.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const tone = ROLE_MESSAGE_COLORS[item.senderRole] ?? ROLE_MESSAGE_COLORS.recipient;
            return (
              <View
                style={[
                  styles.msgWrap,
                  item.fromPatient ? styles.userWrap : styles.staffWrap,
                ]}
              >
                <View
                  style={[
                    styles.bubble,
                    {
                      backgroundColor: tone.bg,
                      borderLeftWidth: 4,
                      borderLeftColor: tone.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '700',
                      marginBottom: 2,
                      color: tone.text,
                    }}
                  >
                    {item.senderLabel}
                  </Text>
                  <Text style={[styles.msgText, styles.staffText]}>
                    {item.body}
                  </Text>
                </View>
                <Text style={styles.timestamp}>{item.time}</Text>
              </View>
            );
          }}
        />

        <View style={styles.inputArea}>
          <TextInput
            style={styles.textInput}
            placeholder="Ask your doctor or nutritionist..."
            placeholderTextColor="#94A3B8"
            value={newMessage}
            onChangeText={setNewMessage}
            multiline
          />
          <Pressable
            style={[
              styles.sendBtn,
              { backgroundColor: newMessage.trim() ? palette.primary : '#CBD5E1' },
            ]}
            onPress={handleSend}
            disabled={!newMessage.trim() || sending}
          >
            <Send size={16} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F5F2' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  headerSub: { fontSize: 11, fontWeight: '600', marginTop: 1 },
  listContent: { padding: 16, flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 13, color: '#64748B', textAlign: 'center', maxWidth: 260 },
  msgWrap: { marginBottom: 14, maxWidth: '82%' },
  userWrap: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  staffWrap: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  staffBubble: { backgroundColor: '#FFFFFF', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: '#E2E8F0' },
  msgText: { fontSize: 14, lineHeight: 20 },
  userText: { color: '#FFFFFF' },
  staffText: { color: '#0F172A' },
  timestamp: { fontSize: 10, color: '#94A3B8', marginTop: 4 },
  inputArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  textInput: {
    flex: 1,
    backgroundColor: '#F1F5F9',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxHeight: 100,
    fontSize: 14,
    color: '#0F172A',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
