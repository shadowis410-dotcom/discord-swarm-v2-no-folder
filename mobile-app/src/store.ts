import { create } from 'zustand';

export interface Account {
  alias: string;
  token_preview: string;
  user_id: string | null;
  status: string;
  is_running: boolean;
  vc_guild_id: string | null;
  vc_channel_id: string | null;
  auto_rejoin_vc: boolean;
  react_enabled: boolean;
  react_channel_id: string | null;
  react_emoji: string;
  _token?: string; // only stored locally for actions
}

interface Store {
  accounts: Account[];
  logs: string[];
  backendUrl: string;
  setAccounts: (a: Account[]) => void;
  setLogs: (l: string[]) => void;
  setBackendUrl: (u: string) => void;
}

export const useStore = create<Store>((set) => ({
  accounts: [],
  logs: [],
  backendUrl: 'http://localhost:8000',
  setAccounts: (accounts) => set({ accounts }),
  setLogs: (logs) => set({ logs }),
  setBackendUrl: (backendUrl) => set({ backendUrl }),
}));
