import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../src/store';
import { fetchLogs } from '../src/api';

export default function LogsScreen() {
  const { logs, setLogs } = useStore();
  const [loading, setLoading] = useState(false);
  const flatRef = useRef<FlatList>(null);

  const load = useCallback(async () => {
    try { setLogs(await fetchLogs()); } catch {}
  }, [setLogs]);

  useEffect(() => {
    setLoading(true);
    load().finally(() => setLoading(false));
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [load]);

  const color = (line: string) => {
    if (line.includes('ERROR'))   return '#ef4444';
    if (line.includes('SUCCESS') || line.includes('✓')) return '#22c55e';
    if (line.includes('WARN'))    return '#f59e0b';
    if (line.includes('READY'))   return '#a855f7';
    return '#9ca3af';
  };

  return (
    <View style={s.root}>
      <View style={s.header}>
        <View style={s.dot} />
        <Text style={s.headerText}>Live Log Stream</Text>
        <TouchableOpacity onPress={() => setLogs([])} style={s.clearBtn}>
          <Ionicons name="trash-outline" size={16} color="#6b7280" />
          <Text style={s.clearText}>Clear</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        ref={flatRef}
        data={[...logs].reverse()}
        keyExtractor={(_, i) => i.toString()}
        renderItem={({ item }) => (
          <Text style={[s.line, { color: color(item) }]}>{item}</Text>
        )}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor="#3b82f6" />}
        contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
        ListEmptyComponent={
          <Text style={s.empty}>No logs yet — add a token to start</Text>
        }
        style={s.list}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root:       { flex: 1, backgroundColor: '#090a0d' },
  header:     { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderBottomWidth: 1, borderBottomColor: '#1a1b22', backgroundColor: '#0c0d12' },
  dot:        { width: 8, height: 8, borderRadius: 4, backgroundColor: '#22c55e' },
  headerText: { color: '#fff', fontWeight: '700', flex: 1 },
  clearBtn:   { flexDirection: 'row', alignItems: 'center', gap: 4 },
  clearText:  { color: '#6b7280', fontSize: 12 },
  list:       { flex: 1 },
  line:       { fontFamily: 'monospace', fontSize: 11, lineHeight: 18, marginBottom: 2 },
  empty:      { color: '#374151', textAlign: 'center', marginTop: 60, fontFamily: 'monospace' },
});
