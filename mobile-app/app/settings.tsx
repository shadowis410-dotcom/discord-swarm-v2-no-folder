import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, Switch, Linking,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';

import { useStore } from '../src/store';

export default function SettingsScreen() {
  const { backendUrl, setBackendUrl } = useStore();
  const [urlInput, setUrlInput] = useState(backendUrl);
  const [status,   setStatus]   = useState<'idle' | 'ok' | 'err'>('idle');

  useEffect(() => {
    AsyncStorage.getItem('backend_url').then(v => {
      if (v) { setUrlInput(v); setBackendUrl(v); }
    });
  }, [setBackendUrl]);

  const save = async () => {
    const url = urlInput.trim().replace(/\/$/, '');
    try {
      await axios.get(url + '/', { timeout: 5000 });
      await AsyncStorage.setItem('backend_url', url);
      setBackendUrl(url);
      setStatus('ok');
      Alert.alert('Connected', 'Backend URL saved and reachable ✓');
    } catch {
      setStatus('err');
      Alert.alert('Error', 'Could not reach that URL. Is the backend running?');
    }
  };

  return (
    <ScrollView style={s.root} contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>

      {/* Backend URL */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>⚙️ Backend Server</Text>
        <Text style={s.hint}>
          Run the Python backend on your server / Railway / local machine. Enter its URL here.
        </Text>

        <Text style={s.label}>Backend URL</Text>
        <TextInput
          style={s.input}
          value={urlInput}
          onChangeText={setUrlInput}
          placeholder="http://your-server:8000"
          placeholderTextColor="#4b5563"
          autoCapitalize="none"
          autoCorrect={false}
        />

        {status === 'ok' && <Text style={s.ok}>✓ Connected</Text>}
        {status === 'err' && <Text style={s.err}>✗ Unreachable</Text>}

        <TouchableOpacity style={s.saveBtn} onPress={save}>
          <Ionicons name="save-outline" size={18} color="#fff" />
          <Text style={s.saveBtnText}>Save & Test</Text>
        </TouchableOpacity>
      </View>

      {/* Info */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>ℹ️ How It Works</Text>
        {[
          '1. Deploy backend/main.py to Railway, VPS, or run locally.',
          '2. Paste the backend URL above and hit Save & Test.',
          '3. Add your tokens in the Accounts tab.',
          '4. Use Voice tab to join VC — no bot needed in the server.',
          '5. Use React tab to react to messages automatically.',
          'Tokens connect directly to Discord Gateway — master bot not required.',
        ].map((line, i) => (
          <Text key={i} style={s.infoLine}>{line}</Text>
        ))}
      </View>

      {/* Deploy guide */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>🚀 Deploy Backend on Railway</Text>
        {[
          '1. Create a new project on Railway.',
          '2. Upload the backend/ folder (Dockerfile included).',
          '3. Railway auto-deploys. Copy the URL.',
          '4. Paste URL in this settings screen.',
        ].map((line, i) => (
          <Text key={i} style={s.infoLine}>{line}</Text>
        ))}
        <TouchableOpacity
          style={s.linkBtn}
          onPress={() => Linking.openURL('https://railway.app')}
        >
          <Ionicons name="open-outline" size={16} color="#3b82f6" />
          <Text style={s.linkText}>Open Railway.app</Text>
        </TouchableOpacity>
      </View>

      <Text style={s.version}>Discord Swarm v2.0 — No Master Bot Required</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:          { flex: 1, backgroundColor: '#090a0d' },
  section:       { backgroundColor: '#0c0d12', borderRadius: 14, borderWidth: 1, borderColor: '#1a1b22', padding: 16, marginBottom: 16 },
  sectionTitle:  { color: '#fff', fontWeight: '800', fontSize: 15, marginBottom: 12 },
  hint:          { color: '#6b7280', fontSize: 12, lineHeight: 18, marginBottom: 14 },
  label:         { color: '#9ca3af', fontSize: 11, fontWeight: '600', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  input:         { backgroundColor: '#090a0d', borderWidth: 1, borderColor: '#1a1b22', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, color: '#fff', marginBottom: 10, fontSize: 13, fontFamily: 'monospace' },
  ok:            { color: '#22c55e', fontSize: 12, marginBottom: 10, fontWeight: '600' },
  err:           { color: '#ef4444', fontSize: 12, marginBottom: 10, fontWeight: '600' },
  saveBtn:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#3b82f6', borderRadius: 10, padding: 14 },
  saveBtnText:   { color: '#fff', fontWeight: '800', fontSize: 14 },
  infoLine:      { color: '#9ca3af', fontSize: 12, lineHeight: 20, marginBottom: 4 },
  linkBtn:       { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  linkText:      { color: '#3b82f6', fontSize: 13, fontWeight: '600' },
  version:       { color: '#374151', fontSize: 11, textAlign: 'center', marginTop: 10 },
});
