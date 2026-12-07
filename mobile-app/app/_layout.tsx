import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" backgroundColor="#090a0d" />
      <Tabs
        screenOptions={{
          tabBarStyle: {
            backgroundColor: '#0c0d12',
            borderTopColor: '#1a1b22',
            height: 60,
            paddingBottom: 8,
          },
          tabBarActiveTintColor: '#3b82f6',
          tabBarInactiveTintColor: '#6b7280',
          headerStyle: { backgroundColor: '#090a0d' },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: 'bold' },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Accounts',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="people" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="vc"
          options={{
            title: 'Voice',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="mic" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="react"
          options={{
            title: 'React',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="happy" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="logs"
          options={{
            title: 'Logs',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="terminal" color={color} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: 'Settings',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="settings" color={color} size={size} />
            ),
          }}
        />
      </Tabs>
    </>
  );
}
