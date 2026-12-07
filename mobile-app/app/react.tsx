import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, Switch, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useStore } from '../src/store';
import {
  fetchAccounts, reactOnce, reactOnceAll,
  setAutoReact, setAutoReactAll,
} from '../src/api';

const QUICK_EMOJIS = ['👍', '❤️', '🔥', '🎉', '✅', '😂', '👀', '💯', '🚀', '⭐'];

export default function ReactScreen() {
  const { accounts, setAccounts } = useStore();
  const [channelId,  setChannelId]  = useState('');
  const [messageId,  setMessageId]  = useState('');
  const [emoji,      setEmoji]      = useState('👍');
  const [autoChannel,setAutoChannel]= useState('');
  const [autoEmoji,  setAutoEmoji]  = useState('👍');
  const [busy,       setBusy]       = useState(false);
  const [autoAllOn,  setAutoAllOn]  = useState(false);

  const load = useCallback(async () => {
    try { setAccounts(await fetchAccounts()); } catch {}
  }, [setAccounts]);

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  // Parse message link
  const parseLink = (text: string) => {
    const m = text.match(/channels\/\d+\/(\d+)\/(\d+)/);
    if (m) { setChannelId(m[1]); setMessageId(m[2]); }
  };

  const doReactAll = async () => {
    if (!channelId || !messageId) {
      Alert.alert('Error', 'Enter Channel ID and Message ID');
      return;
    }
    setBusy(true);
    try {
      const r = await reactOnceAll(channelId, messageId, emoji);
      await load();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const ok = r.results?.filter((x: any) => x.success).length || 0;
      Alert.alert('Done', `${ok} tokens reacted with ${emoji}`);
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.detail || e.message);
    } finally { setBusy(false); }
  };

  const toggleAutoAll = async (val: boolean) => {
    if (!autoChannel && val) {
      Alert.alert('Error', 'Enter a channel ID for auto-react');
      return;
    }
    setBusy(true);
    try {
      await setAutoReactAll(autoChannel, autoEmoji, val);
      setAutoAllOn(val);
      await load();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.detail || e.message);
    } finally { setBusy(false); }
  };

  const reactingCount = accounts.filter(a => a.react_enabled).length;

  return (
    <ScrollView style={s.root} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>

      {/* Status */}
      <View style={s.banner}>
        <Ionicons name="happy" size={20} color="#f59e0b" />
        <Text style={s.bannerText}>{reactingCount} tokens auto-reacting</Text>
      </View>

      {/* ── REACT ONCE ─────────────────────────────────────────────────── */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>⚡ React to Message (All Tokens)</Text>

        <Text style={s.label}>Paste Message Link  <Text style={s.hint}>(auto-fills IDs)</Text></Text>
        <TextInput
          style={s.input}
          placeholder="https://discord.com/channels/G/C/M"
          placeholderTextColor="#4b5563"
          onChangeText={parseLink}
          autoCapitalize="none"
        />

        <Text style={s.label}>Channel ID</Text>
        <TextInput
          style={s.input}
          placeholder="Channel ID"
          placeholderTextColor="#4b5563"
          value={channelId}
          onChangeText={setChannelId}
          keyboardType="numeric"
        />

        <Text style={s.label}>Message ID</Text>
        <TextInput
          style={s.input}
          placeholder="Message ID"
          placeholderTextColor="#4b5563"
          value={messageId}
          onChangeText={setMessageId}
          keyboardType="numeric"
        />

        <Text style={s.label}>Emoji</Text>
        <TextInput
          style={[s.input, { fontSize: 22, textAlign: 'center' }]}
          value={emoji}
          onChangeText={setEmoji}
          maxLength={8}
        />

        {/* Quick emoji picker */}
        <View style={s.emojiRow}>
          {QUICK_EMOJIS.map(e => (
            <TouchableOpacity
              key={e}
              style={[s.emojiBtn, emoji === e && s.emojiBtnActive]}
              onPress={() => setEmoji(e)}
            >
              <Text style={s.emojiText}>{e}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={s.reactBtn} onPress={doReactAll} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> :
            <><Ionicons name="flash" size={20} color="#fff" />
              <Text style={s.reactBtnText}>React with All Tokens</Text></>}
        </TouchableOpacity>
      </View>

      {/* ── AUTO-REACT ─────────────────────────────────────────────────── */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>🤖 Auto-React on New Messages</Text>
        <Text style={s.sectionHint}>Tokens react automatically to every new message in the channel — no bot needed in the server.</Text>

        <Text style={s.label}>Watch Channel ID</Text>
        <TextInput
          style={s.input}
          placeholder="Channel ID to watch"
          placeholderTextColor="#4b5563"
          value={autoChannel}
          onChangeText={setAutoChannel}
          keyboardType="numeric"
        />

        <Text style={s.label}>Reaction Emoji</Text>
        <View style={s.emojiRow}>
          {QUICK_EMOJIS.map(e => (
            <TouchableOpacity
              key={e}
              style={[s.emojiBtn, autoEmoji === e && s.emojiBtnActive]}
              onPress={() => setAutoEmoji(e)}
            >
              <Text style={s.emojiText}>{e}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={s.autoToggleRow}>
          <View>
            <Text style={s.autoToggleLabel}>Auto-React All Tokens</Text>
            <Text style={s.autoToggleHint}>{autoAllOn ? `Watching #${autoChannel}` : 'Disabled'}</Text>
          </View>
          <Switch
            value={autoAllOn}
            onValueChange={toggleAutoAll}
            trackColor={{ false: '#1f2937', true: '#d9770066' }}
            thumbColor={autoAllOn ? '#f59e0b' : '#6b7280'}
          />
        </View>
      </View>

      {/* Per-token auto-react list */}
      {accounts.length > 0 && (
        <View style={s.section}>
          <Text style={s.sectionTitle}>Per-Token Auto-React Status</Text>
          {accounts.map((acc, i) => (
            <View key={i} style={s.tokenRow}>
              <View>
                <Text style={s.tokenAlias}>{acc.alias}</Text>
                {acc.react_enabled
                  ? <Text style={s.reactInfo}>⚡ {acc.react_emoji} → #{acc.react_channel_id?.slice(-6)}</Text>
                  : <Text style={s.noReact}>Auto-react off</Text>}
              </View>
              <View style={[s.badge, acc.react_enabled ? s.badgeOn : s.badgeOff]}>
                <Text style={s.badgeText}>{acc.react_enabled ? 'ON' : 'OFF'}</Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:             { flex: 1, backgroundColor: '#090a0d' },
  banner:           { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#1c1409', borderRadius: 12, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: '#92400e' },
  bannerText:       { color: '#f59e0b', fontWeight: '700', fontSize: 15 },
  section:          { backgroundColor: '#0c0d12', borderRadius: 14, borderWidth: 1, borderColor: '#1a1b22', padding: 16, marginBottom: 16 },
  sectionTitle:     { color: '#fff', fontWeight: '800', fontSize: 15, marginBottom: 14 },
  sectionHint:      { color: '#6b7280', fontSize: 12, marginBottom: 14, lineHeight: 18 },
  label:            { color: '#9ca3af', fontSize: 11, fontWeight: '600', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 0.5 },
  hint:             { color: '#4b5563', fontWeight: '400', textTransform: 'none', letterSpacing: 0 },
  input:            { backgroundColor: '#090a0d', borderWidth: 1, borderColor: '#1a1b22', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, color: '#fff', marginBottom: 12, fontSize: 13, fontFamily: 'monospace' },
  emojiRow:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  emojiBtn:         { width: 42, height: 42, borderRadius: 10, backgroundColor: '#1f2937', alignItems: 'center', justifyContent: 'center' },
  emojiBtnActive:   { backgroundColor: '#78350f', borderWidth: 2, borderColor: '#f59e0b' },
  emojiText:        { fontSize: 20 },
  reactBtn:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#d97706', borderRadius: 12, padding: 16 },
  reactBtnText:     { color: '#fff', fontWeight: '800', fontSize: 15 },
  autoToggleRow:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#090a0d', borderRadius: 10, padding: 14, marginTop: 4 },
  autoToggleLabel:  { color: '#fff', fontWeight: '700', fontSize: 14 },
  autoToggleHint:   { color: '#6b7280', fontSize: 11, marginTop: 2 },
  tokenRow:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#1a1b22' },
  tokenAlias:       { color: '#fff', fontWeight: '600', fontSize: 13 },
  reactInfo:        { color: '#f59e0b', fontSize: 11, marginTop: 3 },
  noReact:          { color: '#4b5563', fontSize: 11, marginTop: 3 },
  badge:            { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeOn:          { backgroundColor: '#78350f' },
  badgeOff:         { backgroundColor: '#1f2937' },
  badgeText:        { color: '#fff', fontSize: 11, fontWeight: '800' },
});
