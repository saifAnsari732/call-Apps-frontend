import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, RefreshControl, ActivityIndicator, Alert, Linking } from 'react-native';
import { Image } from 'expo-image';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { PhoneCall, Check, Clock, RefreshCw, MessageCircle, ArrowRight, Tag } from 'lucide-react-native';
import OfflineBanner from '../../components/OfflineBanner';
import ScreenHeader from '../../components/ScreenHeader';
import CallModal from '../../components/CallModal';
import { useRouter } from 'expo-router';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';

export default function TelecallerFollowups() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { theme } = useThemeStore();
  const { token } = useAuthStore();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState('today'); // 'today' | 'overdue' | 'tomorrow' | 'thisWeek'
  const [refreshing, setRefreshing] = useState(false);

  const [selectedLeadForCall, setSelectedLeadForCall] = useState(null);
  const [callModalVisible, setCallModalVisible] = useState(false);

  const todayDate = new Date().toISOString().split('T')[0];
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['telecallerFollowupsList', todayDate],
    enabled: !!token,
    queryFn: async () => {
      const response = await api.get('/followups', {
        params: { todayDate }
      });
      return response.data;
    },
    staleTime: 60 * 1000,
    placeholderData: (prev) => prev
  });

  const completeMutation = useMutation({
    mutationFn: (followupId) => api.patch(`/followups/${followupId}/complete`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telecallerFollowupsList'] });
      queryClient.invalidateQueries({ queryKey: ['telecallerDashboardStats'] });
      Alert.alert('Follow-up Completed', 'Marked task as completed.');
    }
  });

  const disposeMutation = useMutation({
    mutationFn: (details) => api.post('/calls', details),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telecallerFollowupsList'] });
      queryClient.invalidateQueries({ queryKey: ['telecallerDashboardStats'] });
      queryClient.invalidateQueries({ queryKey: ['telecallerLeadsList'] });
      queryClient.invalidateQueries({ queryKey: ['telecallerLeadsBase'] });
      Alert.alert('Success', 'Call outcome logged & follow-up updated!');
    }
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const list = data?.[activeTab] || [];

  const handleCall = (item) => {
    const rawMobile = item.lead_mobile || item.lead?.mobile;
    const cleanMobile = String(rawMobile || '').replace(/\D/g, '').slice(-10);
    const leadId = item.lead?._id || item.lead;
    const leadObj = {
      id: leadId,
      name: item.lead_name || item.lead?.name || 'Lead',
      mobile: cleanMobile || rawMobile
    };
    setSelectedLeadForCall(leadObj);

    if (cleanMobile) {
      Linking.openURL(`tel:${cleanMobile}`).catch(() => {});
    }
    setTimeout(() => {
      setCallModalVisible(true);
    }, 600);
  };

  const handleWhatsApp = (item) => {
    const mobile = String(item.lead_mobile || item.lead?.mobile || '').replace(/\D/g, '').slice(-10);
    if (!mobile || mobile.length < 10) {
      Alert.alert('No Mobile', 'Valid 10-digit mobile number not found for this lead.');
      return;
    }
    const name = item.lead_name || item.lead?.name || 'Sir';
    const text = encodeURIComponent(`Namaste ${name} ji, KisanConnect se aapke scheduled follow-up ke liye sampark kar rahe hain.`);
    const nativeUrl = `whatsapp://send?phone=91${mobile}&text=${text}`;
    const webUrl = `https://wa.me/91${mobile}?text=${text}`;

    Linking.canOpenURL(nativeUrl)
      .then((supported) => Linking.openURL(supported ? nativeUrl : webUrl))
      .catch(() => Linking.openURL(webUrl).catch(() => {}));
  };

  const tabOptions = [
    { key: 'today', label: 'Today', count: data?.today?.length || 0 },
    { key: 'overdue', label: 'Overdue', count: data?.overdue?.length || 0 },
    { key: 'tomorrow', label: 'Tomorrow', count: data?.tomorrow?.length || 0 },
    { key: 'thisWeek', label: 'This Week', count: data?.thisWeek?.length || 0 }
  ];

  return (
    <View style={{ flex: 1 }} className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
      <OfflineBanner />

      <ScreenHeader
        title="Follow-ups & Callbacks"
        subtitle="Scheduled tasks & callback queue"
        isDark={isDark}
        rightActions={
          <TouchableOpacity
            onPress={onRefresh}
            className={`w-10 h-10 rounded-xl border items-center justify-center ${
              isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'
            }`}
          >
            <RefreshCw size={17} color={isDark ? '#E2E8F0' : '#475569'} />
          </TouchableOpacity>
        }
      >
        <View className={`flex-row rounded-xl p-1 mt-3.5 ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
          {tabOptions.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                className={`flex-1 py-2 rounded-lg items-center justify-center ${
                  isActive ? 'bg-rose-400 shadow-xs' : 'bg-transparent'
                }`}
              >
                <Text className={`text-[11px] font-semibold ${isActive ? 'text-white' : isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                  {tab.label}
                </Text>
                <Text className={`text-[10px] font-bold ${isActive ? 'text-white/90' : isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                  {tab.count}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScreenHeader>

      {isLoading && !data ? (
        <View className="py-20 items-center justify-center">
          <ActivityIndicator size="large" color="#FB7185" />
          <Text className={`text-xs font-medium mt-3 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Loading follow-ups...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FB7185" />}
        >
          {list.map((item, index) => {
            const isOverdue = activeTab === 'overdue' || item.isOverdue;
            const leadId = item.lead?._id || item.lead;
            const leadName = item.lead_name || item.lead?.name || 'Prospect';
            const leadPhone = item.lead_mobile || item.lead?.mobile || '';

            return (
              <View
                key={`followup-${item.id || item._id || leadId || 'item'}-${index}`}
                className={`rounded-2xl p-4 mb-3 border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}
              >
                <TouchableOpacity
                  onPress={() => leadId && router.push(`/lead/${leadId}`)}
                  className="flex-row justify-between items-start mb-2.5"
                >
                  <View className="flex-row items-center flex-1 pr-2">
                    <Image
                      source={require('../../../assets/images/avatar-customer.png')}
                      style={{ width: 40, height: 40, borderRadius: 20, marginRight: 10, borderWidth: 1.5, borderColor: isDark ? '#64748B' : '#E2E8F0' }}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                    <View className="flex-1">
                      <View className="flex-row items-center flex-wrap gap-1.5">
                        <Text className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{leadName}</Text>
                        {item.lead_code ? (
                          <View className={`border px-1.5 py-0.5 rounded ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                            <Text className={`text-[10px] font-mono font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{item.lead_code}</Text>
                          </View>
                        ) : null}
                        {isOverdue && (
                          <View className="bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                            <Text className="text-[9px] font-bold text-slate-700 uppercase">OVERDUE</Text>
                          </View>
                        )}
                      </View>
                      <Text className={`text-xs font-medium mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                        +91 {leadPhone} {item.lead_city ? `• ${item.lead_city}` : ''}
                      </Text>
                    </View>
                  </View>

                  <View className="items-end">
                    <View className={`px-2.5 py-1 rounded-lg border flex-row items-center ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                      <Clock size={11} color={isDark ? '#CBD5E1' : '#64748B'} />
                      <Text className={`font-bold text-xs ml-1 ${isDark ? 'text-white' : 'text-slate-700'}`}>{item.time}</Text>
                    </View>
                    <Text className={`text-[10px] font-medium mt-1 ${isDark ? 'text-slate-300' : 'text-slate-400'}`}>{item.date}</Text>
                  </View>
                </TouchableOpacity>

                <View className="flex-row flex-wrap items-center gap-1.5 mb-2.5">
                  <View className={`border px-2 py-0.5 rounded-md flex-row items-center ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                    <Tag size={10} color={isDark ? '#CBD5E1' : '#64748B'} />
                    <Text className={`text-[10px] font-semibold ml-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                      {item.reason || 'Callback'}
                    </Text>
                  </View>
                  {item.priority === 'High' && (
                    <View className="bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                      <Text className="text-[10px] font-semibold text-slate-700">High Priority</Text>
                    </View>
                  )}
                  {item.lead_product ? (
                    <View className={`px-2 py-0.5 rounded-md border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                      <Text className={`text-[10px] font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{item.lead_product}</Text>
                    </View>
                  ) : null}
                </View>

                {item.notes ? (
                  <View className={`rounded-xl p-2.5 mb-3 border ${isDark ? 'bg-slate-800/60 border-slate-600' : 'bg-slate-50 border-slate-200'}`}>
                    <Text className={`text-xs italic ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>"{item.notes}"</Text>
                  </View>
                ) : null}

                <View className={`flex-row items-center gap-2 pt-2.5 border-t ${isDark ? 'border-slate-600' : 'border-slate-100'}`}>
                  <TouchableOpacity
                    onPress={() => handleCall(item)}
                    className="flex-1 bg-rose-400 active:bg-rose-500 py-2.5 rounded-xl flex-row items-center justify-center shadow-xs shadow-rose-200/60"
                  >
                    <PhoneCall size={14} color="#ffffff" fill="#ffffff" />
                    <Text className="text-white text-xs font-semibold ml-1.5">Call &amp; Dispose</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleWhatsApp(item)}
                    className="w-10 h-10 rounded-xl bg-[#25D366] items-center justify-center shadow-xs"
                  >
                    <MessageCircle size={18} color="#ffffff" fill="#ffffff" />
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => completeMutation.mutate(item.id)}
                    className={`w-10 h-10 rounded-xl border items-center justify-center ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}
                  >
                    <Check size={18} color={isDark ? '#E2E8F0' : '#475569'} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => leadId && router.push(`/lead/${leadId}`)}
                    className={`w-10 h-10 rounded-xl border items-center justify-center ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}
                  >
                    <ArrowRight size={16} color={isDark ? '#E2E8F0' : '#475569'} />
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}

          {list.length === 0 && (
            <View className="py-16 items-center justify-center">
              <Image
                source={require('../../../assets/images/all-caught-up.png')}
                style={{ width: 140, height: 140, marginBottom: 14 }}
                contentFit="contain"
                cachePolicy="memory-disk"
              />
              <Text className={`font-bold text-base mt-2 ${isDark ? 'text-white' : 'text-slate-800'}`}>
                All Caught Up in {activeTab.toUpperCase()}!
              </Text>
              <Text className={`text-xs mt-1 text-center ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                No pending callbacks or overdue tasks in this queue.
              </Text>
            </View>
          )}
        </ScrollView>
      )}

      {selectedLeadForCall && (
        <CallModal
          visible={callModalVisible}
          onClose={() => {
            setCallModalVisible(false);
            setSelectedLeadForCall(null);
          }}
          lead={selectedLeadForCall}
          isDark={isDark}
          onSubmit={async (payload) => {
            await disposeMutation.mutateAsync(payload);
          }}
          initialDuration={30}
        />
      )}
    </View>
  );
}
