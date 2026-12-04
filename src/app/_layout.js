import '../global.css';
import React, { useEffect } from 'react';
import { Slot, useRouter, useSegments, useRootNavigationState } from 'expo-router';
import { View, ActivityIndicator, LogBox, Platform } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { StatusBar } from 'expo-status-bar';
import VoiceReminderService from '../components/VoiceReminderService';
import api from '../services/api';
import * as Notifications from 'expo-notifications';
import { registerDeviceForPushNotifications } from '../services/pushNotifications';

LogBox.ignoreLogs([
  '[expo-av]',
  'expo-audio',
  'expo-video',
  'The action \'GO_BACK\' was not handled by any navigator'
]);

if (typeof console !== 'undefined' && console.warn) {
  const originalWarn = console.warn;
  console.warn = (...args) => {
    const msg = args.join(' ');
    if (msg.includes('expo-av') || msg.includes('expo-audio') || msg.includes('expo-video')) {
      return;
    }
    originalWarn.apply(console, args);
  };
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 15, // 15 minutes
    },
  },
});

function RootLayoutNav() {
  const { isAuthenticated, isLoading, user, initAuth } = useAuthStore();
  const { theme, initTheme } = useThemeStore();
  const segments = useSegments();
  const router = useRouter();
  const navigationState = useRootNavigationState();

  const [appReady, setAppReady] = React.useState(false);

  // Initialize auth, theme & load Google Fonts stylesheet on web
  useEffect(() => {
    let mounted = true;
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const existingLink = document.getElementById('google-fonts-crm');
      if (!existingLink) {
        const link = document.createElement('link');
        link.id = 'google-fonts-crm';
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,600&family=Inter:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,600&family=JetBrains+Mono:wght@400;500;600&display=swap';
        document.head.appendChild(link);
      }
    }
    Promise.all([initAuth(), initTheme()]).finally(() => {
      setTimeout(() => {
        if (mounted) setAppReady(true);
      }, 220);
    });
    return () => { mounted = false; };
  }, []);

  // Warm dashboard & primary list caches immediately once authenticated
  useEffect(() => {
    if (!isAuthenticated || !user?.role) return;

    if (user.role === 'telecaller') {
      const todayDate = new Date().toISOString().split('T')[0];
      queryClient.prefetchQuery({
        queryKey: ['telecallerDashboardStats'],
        queryFn: async () => (await api.get('/reports/telecaller-dashboard')).data,
        staleTime: 60 * 1000
      });
      queryClient.prefetchQuery({
        queryKey: ['telecallerLeadsBase'],
        queryFn: async () => (await api.get('/leads')).data,
        staleTime: 60 * 1000
      });
      queryClient.prefetchQuery({
        queryKey: ['telecallerFollowupsList', todayDate],
        queryFn: async () => (await api.get('/followups', { params: { todayDate } })).data,
        staleTime: 60 * 1000
      });
      queryClient.prefetchQuery({
        queryKey: ['telecallerCallLogs'],
        queryFn: async () => (await api.get('/calls/my-logs')).data,
        staleTime: 2 * 60 * 1000
      });
    } else if (user.role === 'admin' || user.role === 'team_leader' || user.role === 'manager') {
      const isTeamLeader = user.role === 'team_leader' || user.role === 'manager';
      const endpoint = isTeamLeader ? '/reports/team-leader-dashboard' : '/reports/admin-dashboard';
      queryClient.prefetchQuery({
        queryKey: ['adminDashboardStats', '', user.role],
        queryFn: async () => (await api.get(endpoint)).data,
        staleTime: 5 * 60 * 1000
      });
      queryClient.prefetchQuery({
        queryKey: ['adminLeadsList', 'All', '', '', ''],
        queryFn: async () => (await api.get('/leads')).data,
        staleTime: 2 * 60 * 1000
      });
      queryClient.prefetchQuery({
        queryKey: ['telecallersList', user.role],
        queryFn: async () => (await api.get('/telecallers')).data,
        staleTime: 2 * 60 * 1000
      });
    }
  }, [isAuthenticated, user?.role]);

  // Register Remote Push Token (wakes screen even when phone locked) & listen for deep-links
  useEffect(() => {
    if (!isAuthenticated || !user) return;

    registerDeviceForPushNotifications().catch(() => {});

    const navigateFromNotificationData = (data) => {
      if (!data) return;
      queryClient.invalidateQueries({ queryKey: ['telecallerLeadsBase'] });
      queryClient.invalidateQueries({ queryKey: ['telecallerDashboardStats'] });
      if (data.leadId) {
        router.push(`/lead/${data.leadId}`);
      } else if (data.screen) {
        router.push(data.screen);
      }
    };

    let receivedSub;
    let responseSub;
    try {
      if (Platform.OS !== 'web') {
        receivedSub = Notifications.addNotificationReceivedListener(() => {
          queryClient.invalidateQueries({ queryKey: ['telecallerLeadsBase'] });
          queryClient.invalidateQueries({ queryKey: ['telecallerDashboardStats'] });
        });

        responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
          const data = response?.notification?.request?.content?.data;
          navigateFromNotificationData(data);
        });

        Notifications.getLastNotificationResponseAsync().then((response) => {
          if (response) {
            const data = response?.notification?.request?.content?.data;
            navigateFromNotificationData(data);
          }
        }).catch(() => {});
      }
    } catch {}

    return () => {
      try {
        receivedSub?.remove?.();
        responseSub?.remove?.();
      } catch {}
    };
  }, [isAuthenticated, user?.id, user?._id]);

  // Handle routing based on authentication and role
  useEffect(() => {
    if (isLoading || !navigationState?.key || !appReady) return;

    const inLogin = segments[0] === 'login';

    const handleRoute = () => {
      if (!isAuthenticated) {
        if (!inLogin) router.replace('/login');
      } else {
        if (inLogin || segments.length === 0 || segments[0] === undefined) {
          if (user?.role === 'admin' || user?.role === 'team_leader' || user?.role === 'manager') {
            router.replace('/(admin)/dashboard');
          } else {
            router.replace('/(telecaller)/dashboard');
          }
        } else if (user?.role === 'telecaller' && segments[0] === '(admin)') {
          router.replace('/(telecaller)/dashboard');
        }
      }
    };

    const timeout = setTimeout(handleRoute, 0);
    return () => clearTimeout(timeout);
  }, [isLoading, isAuthenticated, user, segments, navigationState?.key, appReady]);

  const isDark = theme === 'dark';

  if (!appReady || isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} className={`flex-1 items-center justify-center ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ActivityIndicator size="large" color="#FB7185" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }} className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-slate-50'}`}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Slot />
      {isAuthenticated && user?.role === 'telecaller' && <VoiceReminderService />}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <QueryClientProvider client={queryClient}>
        <RootLayoutNav />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
