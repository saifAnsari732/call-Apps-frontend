import React, { useState, useMemo, useRef, useEffect } from 'react';
import { View, Text, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator, TextInput, Alert } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Audio } from 'expo-av';
import api from '../../services/api';
import { Search, PhoneOutgoing, Play, Square, X } from 'lucide-react-native';
import OfflineBanner from '../../components/OfflineBanner';
import ScreenHeader from '../../components/ScreenHeader';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';

export default function CallLogsPage() {
  const router = useRouter();
  const { theme } = useThemeStore();
  const { token } = useAuthStore();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [playingUrl, setPlayingUrl] = useState(null);
  const soundRef = useRef(null);

  useEffect(() => {
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(() => {});
      }
    };
  }, []);

  const { data: logs, isLoading, error, refetch } = useQuery({
    queryKey: ['telecallerCallLogs'],
    enabled: !!token,
    queryFn: async () => {
      const response = await api.get('/calls/my-logs');
      return response.data;
    },
    staleTime: 2 * 60 * 1000,
    placeholderData: (prev) => prev
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const handleTogglePlay = async (url) => {
    try {
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
        if (playingUrl === url) {
          setPlayingUrl(null);
          return;
        }
      }
      const fullUrl = url.startsWith('http')
        ? url
        : `${(api.defaults.baseURL || '').replace(/\/api\/?$/, '')}${url.startsWith('/') ? '' : '/'}${url}`;
      setPlayingUrl(url);
      const { sound } = await Audio.Sound.createAsync({ uri: fullUrl }, { shouldPlay: true });
      soundRef.current = sound;
      sound.setOnPlaybackStatusUpdate((st) => {
        if (st.didJustFinish) {
          setPlayingUrl(null);
          soundRef.current = null;
        }
      });
    } catch {
      setPlayingUrl(null);
      Alert.alert('Playback Notice', 'Recording could not be streamed.');
    }
  };

  const tabs = ['ALL', 'CONNECTED', 'NOT CONNECTED', 'OUTGOING'];

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (logs || []).filter((log) => {
      if (activeTab === 'CONNECTED') {
        const st = (log.status || '').toLowerCase();
        if (!(log.duration > 0 || st === 'completed' || st.includes('interest') || st.includes('connect'))) return false;
      } else if (activeTab === 'NOT CONNECTED') {
        const st = (log.status || '').toLowerCase();
        if (log.duration > 0 || st === 'completed') return false;
      }
      if (!q) return true;
      return (
        (log.lead_name || '').toLowerCase().includes(q) ||
        (log.lead_mobile || '').includes(q) ||
        (log.notes || '').toLowerCase().includes(q)
      );
    });
  }, [logs, activeTab, searchQuery]);

  return (
    <View style={{ flex: 1 }} className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
      <OfflineBanner />

      <ScreenHeader
        title="Call Logs"
        subtitle={`${filteredLogs.length} recorded dial attempts`}
        showBack={true}
        isDark={isDark}
        rightActions={
          <TouchableOpacity
            onPress={() => setShowSearch(!showSearch)}
            className={`w-10 h-10 rounded-xl border items-center justify-center ${
              showSearch ? 'bg-rose-400 border-rose-400' : isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'
            }`}
          >
            <Search size={17} color={showSearch ? '#FFFFFF' : isDark ? '#E2E8F0' : '#475569'} />
          </TouchableOpacity>
        }
      >
        {showSearch && (
          <View className={`mt-3 flex-row items-center border rounded-xl px-3.5 h-10 ${isDark ? 'bg-slate-800 border-slate-600' : 'bg-slate-50 border-slate-200'}`}>
            <Search size={14} color="#94A3B8" />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Filter logs by name, number, or remarks..."
              placeholderTextColor="#94A3B8"
              className={`flex-1 ml-2 text-xs ${isDark ? 'text-white' : 'text-slate-800'}`}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={14} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3">
          <View className="flex-row gap-2">
            {tabs.map((tab) => {
              const active = activeTab === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  onPress={() => setActiveTab(tab)}
                  className={`px-3.5 py-1.5 rounded-full border ${
                    active ? 'bg-rose-400 border-rose-400' : isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  <Text className={`text-[11px] font-semibold tracking-wider ${active ? 'text-white' : isDark ? 'text-slate-200' : 'text-slate-600'}`}>
                    {tab}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </ScreenHeader>

      {isLoading && !logs ? (
        <View className="flex-1 justify-center items-center">
          <ActivityIndicator size="large" color="#FB7185" />
        </View>
      ) : error && !logs ? (
        <View className="flex-1 justify-center items-center">
          <Text className={`font-semibold ${isDark ? 'text-white' : 'text-slate-700'}`}>Failed to load logs</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#FB7185']} tintColor="#FB7185" />}
          showsVerticalScrollIndicator={false}
        >
          {filteredLogs.length === 0 ? (
            <View className="py-20 items-center justify-center">
              <Image
                source={require('../../../assets/images/all-caught-up.png')}
                style={{ width: 140, height: 140, marginBottom: 14 }}
                contentFit="contain"
                cachePolicy="memory-disk"
              />
              <Text className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-800'}`}>No Call History Found</Text>
              <Text className={`text-xs mt-1 text-center ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                New incoming and outgoing call attempts will appear here.
              </Text>
            </View>
          ) : (
            filteredLogs.map((log, index) => {
              const dt = new Date(log.start_time || Date.now());
              const timeString = dt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
              const dateString = dt.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

              return (
                <TouchableOpacity
                  key={`call-log-${log.id || log._id || 'log'}-${index}`}
                  onPress={() => log.lead_id && router.push(`/lead/${log.lead_id}`)}
                  activeOpacity={0.85}
                  className={`p-4 rounded-2xl mb-3 shadow-xs border flex-row justify-between items-start ${
                    isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/80'
                  }`}
                >
                  <Image
                    source={require('../../../assets/images/avatar-customer.png')}
                    style={{ width: 40, height: 40, borderRadius: 20, marginRight: 12, borderWidth: 1.5, borderColor: isDark ? '#64748B' : '#E2E8F0' }}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                  <View className="flex-1 pr-2">
                    <View className="flex-row justify-between items-start mb-1">
                      <Text className={`text-[15px] font-bold flex-1 mr-2 ${isDark ? 'text-white' : 'text-slate-800'}`}>{log.lead_name}</Text>
                      <View className={`px-2 py-0.5 rounded-full border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                        <Text className={`text-[10px] font-semibold ${isDark ? 'text-white' : 'text-slate-700'}`}>{log.status}</Text>
                      </View>
                    </View>
                    <Text className={`text-xs font-semibold mb-1 ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>
                      {log.lead_mobile} • {log.duration}s
                    </Text>
                    <Text className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                      {dateString} at {timeString}
                    </Text>
                    {(log.remarks || log.notes) ? (
                      <View className={`mt-2 p-2.5 rounded-xl border ${isDark ? 'bg-slate-800/60 border-slate-600' : 'bg-slate-50 border-slate-200'}`}>
                        <Text className={`text-xs font-medium ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{log.remarks || log.notes}</Text>
                      </View>
                    ) : null}

                    {log.followup_date && (
                      <View className={`mt-2 p-2 rounded-xl border flex-row items-center ${isDark ? 'bg-slate-800/60 border-slate-600' : 'bg-slate-50 border-slate-200'}`}>
                        <Text className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>Follow-up: </Text>
                        <Text className={`text-xs font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{log.followup_date} at {log.followup_time}</Text>
                      </View>
                    )}

                    {log.recording_url ? (
                      <TouchableOpacity
                        onPress={() => handleTogglePlay(log.recording_url)}
                        className="mt-2 bg-rose-400 active:bg-rose-500 px-3 py-2 rounded-xl flex-row items-center self-start shadow-xs"
                      >
                        {playingUrl === log.recording_url ? (
                          <>
                            <Square size={12} color="#FFFFFF" fill="#FFFFFF" />
                            <Text className="text-xs font-semibold text-white ml-1.5">Stop Audio</Text>
                          </>
                        ) : (
                          <>
                            <Play size={12} color="#FFFFFF" fill="#FFFFFF" />
                            <Text className="text-xs font-semibold text-white ml-1.5">Play Recording</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    ) : null}
                  </View>
                  <View className="mt-1">
                    <PhoneOutgoing size={16} color={isDark ? '#CBD5E1' : '#64748B'} />
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}
