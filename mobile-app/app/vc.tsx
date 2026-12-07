import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, Switch, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { useStore } from '../src/store';
import { fetchAccounts, joinVC, leaveVC, joinVCAll, leaveVCAll } from '../src/api';

export default function VCScreen() {
  const { accounts, setAccounts } = useStore();
  const [guildId,    setGuildId]    = useState('');
  const [channelId,  setChannelId]  = useState('');
  const [selfMute,   setSelfMute]   = useState(false);
  const [selfDeaf,   setSelfDeaf]   = useState(true);
  const [autoRejoin, setAutoRejoin] = useState(true);
  const [busy,       setBusy]       = useState(false);

  // Parse discord.com/channels/GUILD/CHANNEL link
  const parseLink = (text: string) => {
    const m = text.match(/channels\/(\d+)\/(\d+)/);
    if (m) { setGuildId(m[1]); setChannelId(m[2]); }
  };

  const load = useCallback(async () => {
    try { setAccounts(await fetchAccounts()); } catch {}
  }, [setAccounts]);

  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  const massJoin = async () => {
    if (!guildId || !channelId) {
      Alert.alert('Error', 'Enter Guild ID and Channel ID (or paste a Discord VC link)');
      return;
    }
    setBusy(true);
    try {
      const r = await joinVCAll(guildId, channelId, selfMute, selfDeaf, autoRejoin);
      await load();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Done', `${r.joined?.length || 0} tokens joined VC`);
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.detail || e.message);
    } finally { setBusy(false); }
  };

  const massLeave = async () => {
    setBusy(true);
    try { await leaveVCAll(); await load(); } catch {}
    setBusy(false);
  };

  const inVC = accounts.filter(a => a.vc_channel_id);

  return (
    <ScrollView style={s.root} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {/* Status banner */}
      <View style={s.banner}>
        <Ionicons name="mic" size={20} color="#a855f7" />
        <Text style={s.bannerText}>{inVC.length} tokens in VC</Text>
      </View>

      {/* Link input */}
      <Text style={s.label}>Paste Discord VC Link  <Text style={s.hint}>(auto-fills IDs)</Text></Text>
      <TextInput
        style={s.input}
        placeholder="https://discord.com/channels/GUILD/CHANNEL"
        placeholderTextColor="#4b5563"
        onChangeText={parseLink}
        autoCapitalize="none"
      />

      <Text style={s.label}>Guild (Server) ID</Text>
      <TextInput
        style={s.input}
        placeholder="1234567890"
        placeholderTextColor="#4b5563"
        value={guildId}
        onChangeText={setGuildId}
        keyboardType="numeric"
      />

      <Text style={s.label}>Voice Channel ID</Text>
      <TextInput
        style={s.input}
        placeholder="9876543210"
        placeholderTextColor="#4b5563"
        value={channelId}
        onChangeText={setChannelId}
        keyboardType="numeric"
      />

      {/* Toggles */}
      <View style={s.toggleRow}>
        <Toggle label="Self Mute"    value={selfMute}   onChange={setSelfMute} />
        <Toggle label="Self Deaf"    value={selfDeaf}   onChange={setSelfDeaf} />
        <Toggle label="Auto Rejoin"  value={autoRejoin} onChange={setAutoRejoin} />
      </View>

      {/* Action buttons */}
      <TouchableOpacity style={s.joinAllBtn} onPress={massJoin} disabled={busy}>
        {busy ? <ActivityIndicator color="#fff" /> :
          <><Ionicons name="mic" size={20} color="#fff" /><Text style={s.joinAllText}>Join All Tokens</Text></>}
      </TouchableOpacity>

      <TouchableOpacity style={s.leaveAllBtn} onPress={massLeave} disabled={busy}>
        <Ionicons name="mic-off" size={20} color="#ef4444" />
        <Text style={s.leaveAllText}>Leave All VCs</Text>
      </TouchableOpacity>

      {/* Per-account list */}
      {accounts.length > 0 && (
        <>
          <Text style={[s.label, { marginTop: 24 }]}>Per-Token Control</Text>
          {accounts.map((acc, i) => (
            <TokenVCRow
              key={i}
              acc={acc}
              guildId={guildId}
              channelId={channelId}
              selfMute={selfMute}
              selfDeaf={selfDeaf}
              autoRejoin={autoRejoin}
              onRefresh={load}
            />
          ))}
        </>
      )}
    </ScrollView>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={s.toggle}>
      <Text style={s.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: '#1f2937', true: '#7c3aed' }}
        thumbColor={value ? '#a855f7' : '#6b7280'}
      />
    </View>
  );
}

function TokenVCRow({ acc, guildId, channelId, selfMute, selfDeaf, autoRejoin, onRefresh }:
  { acc: any; guildId: string; channelId: string; selfMute: boolean; selfDeaf: boolean; autoRejoin: boolean; onRefresh: () => void }
) {
  const inVC = !!acc.vc_channel_id;
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    if (!acc._token) return;
    setBusy(true);
    try {
      if (inVC) {
        await leaveVC(acc._token);
      } else {
        if (!guildId || !channelId) { Alert.alert('Set Guild & Channel first'); return; }
        await joinVC(acc._token, guildId, channelId, selfMute, selfDeaf, autoRejoin);
      }
      await onRefresh();
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.detail || e.message);
    } finally { setBusy(false); }
  };

  return (
    <View style={s.tokenRow}>
      <View>
        <Text style={s.tokenAlias}>{acc.alias}</Text>
        {inVC
          ? <Text style={s.vcInfo}>🎙 Ch: {acc.vc_channel_id?.slice(-6)}</Text>
          : <Text style={s.noVC}>Not in VC</Text>}
      </View>
      <TouchableOpacity
        style={[s.tokenBtn, inVC ? s.tokenBtnLeave : s.tokenBtnJoin]}
        onPress={toggle}
        disabled={busy}
      >
        {busy ? <ActivityIndicator size="small" color="#fff" /> :
          <Text style={s.tokenBtnText}>{inVC ? 'Leave' : 'Join'}</Text>}
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: '#090a0d' },
  banner:        { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#1a0f2e', borderRadius: 12, padding: 14, marginBottom: 20, borderWidth: 1, borderColor: '#581c87' },
  bannerText:    { color: '#a855f7', fontWeight: '700', fontSize: 15 },
  label:         { color: '#9ca3af', fontSize: 12, fontWeight: '600', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  hint:          { color: '#4b5563', fontWeight: '400', textTransform: 'none', letterSpacing: 0 },
  input:         { backgroundColor: '#0c0d12', borderWidth: 1, borderColor: '#1a1b22', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, color: '#fff', marginBottom: 14, fontSize: 13, fontFamily: 'monospace' },
  toggleRow:     { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  toggle:        { flex: 1, minWidth: 100, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#0c0d12', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#1a1b22' },
  toggleLabel:   { color: '#9ca3af', fontSize: 12 },
  joinAllBtn:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#7c3aed', borderRadius: 12, padding: 16, marginBottom: 10 },
  joinAllText:   { color: '#fff', fontWeight: '800', fontSize: 16 },
  leaveAllBtn:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#1f2937', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#ef444430', marginBottom: 6 },
  leaveAllText:  { color: '#ef4444', fontWeight: '700', fontSize: 15 },
  tokenRow:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#0c0d12', borderRadius: 10, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: '#1a1b22' },
  tokenAlias:    { color: '#fff', fontWeight: '700', fontSize: 13 },
  vcInfo:        { color: '#a855f7', fontSize: 11, marginTop: 3 },
  noVC:          { color: '#4b5563', fontSize: 11, marginTop: 3 },
  tokenBtn:      { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8 },
  tokenBtnJoin:  { backgroundColor: '#7c3aed' },
  tokenBtnLeave: { backgroundColor: '#1f2937', borderWidth: 1, borderColor: '#ef444430' },
  tokenBtnText:  { color: '#fff', fontWeight: '700', fontSize: 13 },
});
