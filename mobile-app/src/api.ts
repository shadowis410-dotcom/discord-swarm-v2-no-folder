import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DEFAULT_URL = 'http://localhost:8000';

export async function getBaseURL(): Promise<string> {
  const saved = await AsyncStorage.getItem('backend_url');
  return saved || DEFAULT_URL;
}

export async function api() {
  const base = await getBaseURL();
  return axios.create({ baseURL: base, timeout: 10000 });
}

// ─── Account APIs ────────────────────────────────────────────────────────────

export async function fetchAccounts() {
  const a = await api();
  const r = await a.get('/accounts');
  return r.data.accounts;
}

export async function addToken(token: string, alias: string, proxy = '') {
  const a = await api();
  const r = await a.post('/accounts/add', { token, alias, proxy });
  return r.data;
}

export async function removeToken(token: string) {
  const a = await api();
  const r = await a.post('/accounts/remove', { token });
  return r.data;
}

export async function importTokensBulk(text: string) {
  const a = await api();
  const r = await a.post('/accounts/import', { text });
  return r.data;
}

export async function setStatus(token: string, status: string) {
  const a = await api();
  const r = await a.post('/accounts/status', { token, status });
  return r.data;
}

// ─── VC APIs ─────────────────────────────────────────────────────────────────

export async function joinVC(
  token: string,
  guildId: string,
  channelId: string,
  selfMute = false,
  selfDeaf = true,
  autoRejoin = true,
) {
  const a = await api();
  const r = await a.post('/vc/join', {
    token,
    guild_id: guildId,
    channel_id: channelId,
    self_mute: selfMute,
    self_deaf: selfDeaf,
    auto_rejoin: autoRejoin,
  });
  return r.data;
}

export async function leaveVC(token: string) {
  const a = await api();
  const r = await a.post('/vc/leave', { token });
  return r.data;
}

export async function joinVCAll(
  guildId: string,
  channelId: string,
  selfMute = false,
  selfDeaf = true,
  autoRejoin = true,
) {
  const a = await api();
  const r = await a.post('/vc/join-all', {
    guild_id: guildId,
    channel_id: channelId,
    self_mute: selfMute,
    self_deaf: selfDeaf,
    auto_rejoin: autoRejoin,
  });
  return r.data;
}

export async function leaveVCAll() {
  const a = await api();
  return (await a.post('/vc/leave-all')).data;
}

// ─── React APIs ──────────────────────────────────────────────────────────────

export async function reactOnce(
  token: string,
  channelId: string,
  messageId: string,
  emoji: string,
) {
  const a = await api();
  const r = await a.post('/react/once', {
    token,
    channel_id: channelId,
    message_id: messageId,
    emoji,
  });
  return r.data;
}

export async function reactOnceAll(channelId: string, messageId: string, emoji: string) {
  const a = await api();
  const r = await a.post('/react/once-all', {
    channel_id: channelId,
    message_id: messageId,
    emoji,
  });
  return r.data;
}

export async function setAutoReact(token: string, channelId: string, emoji: string, enabled: boolean) {
  const a = await api();
  const r = await a.post('/react/auto', {
    token,
    channel_id: channelId,
    emoji,
    enabled,
  });
  return r.data;
}

export async function setAutoReactAll(channelId: string, emoji: string, enabled: boolean) {
  const a = await api();
  const r = await a.post('/react/auto-all', {
    channel_id: channelId,
    emoji,
    enabled,
  });
  return r.data;
}

export async function fetchLogs() {
  const a = await api();
  const r = await a.get('/logs');
  return r.data.logs as string[];
}
