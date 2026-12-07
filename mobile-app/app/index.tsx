import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, TextInput, Alert,
  StyleSheet, ActivityIndicator, RefreshControl, Modal, Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';

import { useStore, Account } from '../src/store';
import {
  fetchAccounts, addToken, removeToken, importTokensBulk, setStatus,
} from '../src/api';

const STATUSES = ['online', 'idle', 'dnd', 'offline'];
const STATUS_COLOR: Record<string, string> = {
  online: '#22c55e',
  idle:   '#f59e0b',
  dnd:    '#ef4444',
  offline:'#6b7280',
};

export default function AccountsScreen() {
  const { accounts, setAccounts } = useStore();
  const [loading, setLoading]   = useState(false);
  const [addModal, setAddModal] = useState(false);
  const [bulkModal, setBulkModal]= useState(false);
  const [token, setToken]       = useState('');
  const [alias, setAlias]       = useState('');
  const [bulkText, setBulkText] = useState('');
  const [tokenMap, setTokenMap] = useState<Record<string, string>>({});
  const intervalRef             = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await fetchAccounts();
      setAccounts(data);
    } catch (e) {
      // silent
    }
  }, [setAccounts]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
    intervalRef.current = setInterval(load, 4000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [load]);

  const handleAdd = async () => {
    if (!token.trim()) { Alert.alert('Error', 'Enter a token'); return; }
    try {
      await addToken(token.trim(), alias.trim() || `Token-${accounts.length + 1}`);
      setToken(''); setAlias(''); setAddModal(false);
      await load();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.detail || e.message);
    }
  };

  const handleBulkImport = async () => {
    if (!bulkText.trim()) return;
    try {
      const r = await importTokensBulk(bulkText);
      setBulkText(''); setBulkModal(false);
      await load();
      Alert.alert('Done', `Imported ${r.imported} tokens`);
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.detail || e.message);
    }
  };

  const handleRemove = (token_preview: string, fullToken: string) => {
    Alert.alert('Remove', `Remove ${token_preview}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: async () => {
          await removeToken(fullToken);
          await load();
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        },
      },
    ]);
  };

  const handleStatus = async (fullToken: string, current: string) => {
    const idx = STATUSES.indexOf(current);
    const next = STATUSES[(idx + 1) % STATUSES.length];
    await setStatus(fullToken, next);
    await load();
  };

  const renderItem = ({ item }: { item: Account }) => {
    const fullToken = tokenMap[item.token_preview] || '';
    return (
      <View style={s.card}>
        <View style={s.cardLeft}>
          <View style={[s.dot, { backgroundColor: item.is_running ? STATUS_COLOR[item.status] || '#22c55e' : '#374151' }]} />
          <View>
            <Text style={s.alias}>{item.alias}</Text>
            <Text style={s.preview}>{item.token_preview}</Text>
            {item.vc_channel_id && (
              <Text style={s.vcBadge}>🎙 VC: {item.vc_channel_id.slice(-6)}</Text>
            )}
            {item.react_enabled && (
              <Text style={s.reactBadge}>⚡ Auto-React {item.react_emoji}</Text>
            )}
          </View>
        </View>
        <View style={s.cardActions}>
          <TouchableOpacity
            style={[s.statusBtn, { backgroundColor: STATUS_COLOR[item.status] + '33' }]}
            onPress={() => fullToken && handleStatus(fullToken, item.status)}
          >
            <Text style={[s.statusText, { color: STATUS_COLOR[item.status] }]}>
              {item.status}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => fullToken && handleRemove(item.token_preview, fullToken)}
            style={s.removeBtn}
          >
            <Ionicons name="trash-outline" size={18} color="#ef4444" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={s.root}>
      {/* Header stats */}
      <View style={s.statRow}>
        <Stat label="Total"   value={accounts.length} />
        <Stat label="Online"  value={accounts.filter(a => a.is_running).length} color="#22c55e" />
        <Stat label="In VC"   value={accounts.filter(a => a.vc_channel_id).length} color="#a855f7" />
        <Stat label="Reacting" value={accounts.filter(a => a.react_enabled).length} color="#f59e0b" />
      </View>

      {loading && accounts.length === 0 ? (
        <ActivityIndicator color="#3b82f6" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={accounts}
          keyExtractor={(_, i) => i.toString()}
          renderItem={renderItem}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor="#3b82f6" />}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="people-outline" size={48} color="#374151" />
              <Text style={s.emptyText}>No tokens added yet</Text>
              <Text style={s.emptyHint}>Tap + to add a token</Text>
            </View>
          }
          contentContainerStyle={{ padding: 12, paddingBottom: 100 }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        />
      )}

      {/* FABs */}
      <View style={s.fabRow}>
        <TouchableOpacity style={[s.fab, s.fabSecondary]} onPress={() => setBulkModal(true)}>
          <Ionicons name="list" size={22} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity style={s.fab} onPress={() => setAddModal(true)}>
          <Ionicons name="add" size={28} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Add Token Modal */}
      <Modal visible={addModal} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>Add Token</Text>
            <TextInput
              style={s.input}
              placeholder="Token"
              placeholderTextColor="#6b7280"
              value={token}
              onChangeText={setToken}
              autoCapitalize="none"
              secureTextEntry
            />
            <TextInput
              style={s.input}
              placeholder="Alias (optional)"
              placeholderTextColor="#6b7280"
              value={alias}
              onChangeText={setAlias}
            />
            <View style={s.modalBtns}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setAddModal(false)}>
                <Text style={s.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.confirmBtn} onPress={handleAdd}>
                <Text style={s.confirmText}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Bulk Import Modal */}
      <Modal visible={bulkModal} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>Bulk Import</Text>
            <Text style={s.modalHint}>One per line: alias:token  or  just the token</Text>
            <TextInput
              style={[s.input, { height: 160, textAlignVertical: 'top' }]}
              placeholder="Paste tokens here..."
              placeholderTextColor="#6b7280"
              value={bulkText}
              onChangeText={setBulkText}
              multiline
              autoCapitalize="none"
            />
            <View style={s.modalBtns}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setBulkModal(false)}>
                <Text style={s.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.confirmBtn} onPress={handleBulkImport}>
                <Text style={s.confirmText}>Import</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Stat({ label, value, color = '#fff' }: { label: string; value: number; color?: string }) {
  return (
    <View style={s.stat}>
      <Text style={[s.statVal, { color }]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: '#090a0d' },
  statRow:       { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: '#0c0d12', borderBottomWidth: 1, borderBottomColor: '#1a1b22', paddingVertical: 12 },
  stat:          { alignItems: 'center' },
  statVal:       { fontSize: 22, fontWeight: 'bold', color: '#fff' },
  statLabel:     { fontSize: 11, color: '#6b7280', marginTop: 2 },
  card:          { backgroundColor: '#0c0d12', borderRadius: 12, borderWidth: 1, borderColor: '#1a1b22', padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardLeft:      { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 12 },
  dot:           { width: 10, height: 10, borderRadius: 5 },
  alias:         { color: '#fff', fontWeight: '700', fontSize: 14 },
  preview:       { color: '#6b7280', fontSize: 11, fontFamily: 'monospace', marginTop: 2 },
  vcBadge:       { color: '#a855f7', fontSize: 10, marginTop: 3 },
  reactBadge:    { color: '#f59e0b', fontSize: 10, marginTop: 2 },
  cardActions:   { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusBtn:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusText:    { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  removeBtn:     { padding: 6 },
  empty:         { alignItems: 'center', marginTop: 80, gap: 10 },
  emptyText:     { color: '#6b7280', fontSize: 18, fontWeight: '600' },
  emptyHint:     { color: '#374151', fontSize: 13 },
  fabRow:        { position: 'absolute', bottom: 24, right: 20, flexDirection: 'row', gap: 12, alignItems: 'center' },
  fab:           { width: 56, height: 56, borderRadius: 28, backgroundColor: '#3b82f6', alignItems: 'center', justifyContent: 'center', elevation: 6 },
  fabSecondary:  { width: 46, height: 46, borderRadius: 23, backgroundColor: '#1f2937' },
  modalOverlay:  { flex: 1, backgroundColor: '#000000aa', justifyContent: 'flex-end' },
  modalBox:      { backgroundColor: '#0c0d12', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 24, borderTopWidth: 1, borderTopColor: '#1a1b22' },
  modalTitle:    { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 16 },
  modalHint:     { color: '#6b7280', fontSize: 12, marginBottom: 10 },
  input:         { backgroundColor: '#090a0d', borderWidth: 1, borderColor: '#1a1b22', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, color: '#fff', marginBottom: 12, fontSize: 13, fontFamily: 'monospace' },
  modalBtns:     { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn:     { flex: 1, backgroundColor: '#1f2937', borderRadius: 10, padding: 14, alignItems: 'center' },
  cancelText:    { color: '#9ca3af', fontWeight: '700' },
  confirmBtn:    { flex: 1, backgroundColor: '#3b82f6', borderRadius: 10, padding: 14, alignItems: 'center' },
  confirmText:   { color: '#fff', fontWeight: '800' },
});
