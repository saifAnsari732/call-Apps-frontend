import React, { useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity, Modal, TextInput, Alert, Platform, Linking } from 'react-native';
import { Image } from 'expo-image';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import {
  PhoneCall,
  Phone,
  MessageCircle,
  CheckSquare,
  BarChart2,
  History,
  Bell,
  Zap,
  X,
  UserPlus,
  Clock,
  ChevronRight,
  TrendingUp,
  AlertCircle,
  PhoneOff,
  UserCheck,
  CheckCircle2,
  Timer,
  Target,
  Award
} from 'lucide-react-native';
import OfflineBanner from '../../components/OfflineBanner';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';

export default function TelecallerDashboard() {
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 18 : Math.max(insets.top + 8, 28);
  const { theme } = useThemeStore();
  const isDark = theme === 'dark';

  const [refreshing, setRefreshing] = useState(false);
  const [walkinModalVisible, setWalkinModalVisible] = useState(false);
  const [powerDialerVisible, setPowerDialerVisible] = useState(false);
  const [walkinForm, setWalkinForm] = useState({
    name: '',
    mobile: '',
    alternate_mobile: '',
    city: '',
    state: '',
    business_type: 'Distributor',
    product_interest: 'Mustard Oil (15L Tin)',
    notes: ''
  });

  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, updateUser, token } = useAuthStore();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['telecallerDashboardStats'],
    enabled: !!token,
    queryFn: async () => {
      const response = await api.get('/reports/telecaller-dashboard');
      return response.data;
    },
    staleTime: 60 * 1000,
    placeholderData: (prev) => prev
  });

  const { data: powerQueueData, isLoading: loadingQueue, refetch: refetchQueue } = useQuery({
    queryKey: ['powerQueue'],
    queryFn: async () => {
      const res = await api.get('/leads/power-queue');
      return res.data;
    },
    enabled: powerDialerVisible && !!token
  });

  const shiftMutation = useMutation({
    mutationFn: (shift_status) => api.patch('/auth/shift', { shift_status }),
    onSuccess: (res) => {
      if (res.data?.user) {
        updateUser(res.data.user);
      }
      queryClient.invalidateQueries({ queryKey: ['telecallerDashboardStats'] });
    }
  });

  const createWalkinMutation = useMutation({
    mutationFn: (payload) => api.post('/leads', { ...payload, assignToSelf: true, lead_source: 'Walk-in Lead' }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['telecallerDashboardStats'] });
      queryClient.invalidateQueries({ queryKey: ['telecallerLeadsList'] });
      queryClient.invalidateQueries({ queryKey: ['telecallerLeadsBase'] });
      setWalkinModalVisible(false);
      setWalkinForm({
        name: '',
        mobile: '',
        alternate_mobile: '',
        city: '',
        state: '',
        business_type: 'Distributor',
        product_interest: 'Mustard Oil (15L Tin)',
        notes: ''
      });
      const newId = res.data?.leadId;
      Alert.alert('Walk-in Lead Added', 'Lead has been assigned to your workspace.', [
        { text: 'Close' },
        ...(newId ? [{ text: 'Open Lead', onPress: () => router.push(`/lead/${newId}`) }] : [])
      ]);
    },
    onError: (err) => {
      Alert.alert('Error', err.response?.data?.error || err.message || 'Could not add lead');
    }
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const currentShift = data?.kpis?.shiftStatus || user?.shift_status || 'Clocked In';

  const cycleShiftStatus = () => {
    const order = ['Clocked In', 'On Break', 'Clocked Out'];
    const next = order[(order.indexOf(currentShift) + 1) % order.length];
    shiftMutation.mutate(next);
  };

  const handleStartPowerDialer = () => {
    setPowerDialerVisible(true);
    refetchQueue();
  };

  const handleAddWalkin = () => {
    if (!walkinForm.name.trim() || !walkinForm.mobile.trim()) {
      Alert.alert('Required', 'Please enter Customer Name and 10-digit Mobile Number.');
      return;
    }
    createWalkinMutation.mutate(walkinForm);
  };

  // KPIs Extract
  const kpis = data?.kpis || {};
  const todaysCalls = kpis.todaysCallsCount || 0;
  const callTarget = kpis.dailyCallTarget || user?.daily_call_target || 50;
  const callProgressPct = Math.min(100, Math.round((todaysCalls / callTarget) * 100));

  const closedDeals = kpis.convertedLeads || kpis.closed || 0;
  const convTarget = kpis.dailyConversionTarget || user?.daily_conversion_target || 5;

  const todayAssigned = kpis.todayAssignedLeads || 0;
  const newUncontacted = kpis.newUncontactedLeads || kpis.freshLeads || 0;
  const todayFollowups = kpis.todayFollowupsCount || (data?.todaysFollowups?.filter(f => !f.isOverdue)?.length || 0);
  const overdueFollowups = kpis.overdueFollowupsCount || (data?.todaysFollowups?.filter(f => f.isOverdue)?.length || 0);
  const connectedCalls = kpis.connectedCalls || 0;
  const notConnectedCalls = kpis.notConnectedCalls || 0;
  const interestedLeads = kpis.interestedLeads || kpis.interested || 0;
  const lostLeads = kpis.lostLeads || 0;
  const responseTimeMin = kpis.leadResponseTimeMinutes || 12;
  const conversionRate = kpis.conversionPercentage || 0;

  const menuItems = [
    {
      title: 'My Leads',
      subtitle: `${kpis.assignedLeads || 0} Total`,
      icon: PhoneCall,
      bgColor: 'bg-blue-50',
      iconColor: '#3B82F6',
      action: () => router.push('/(telecaller)/leads')
    },
    {
      title: 'My Tasks',
      subtitle: `${todayFollowups + overdueFollowups} Pending`,
      icon: CheckSquare,
      bgColor: 'bg-rose-50',
      iconColor: '#F43F5E',
      action: () => router.push('/(telecaller)/followups')
    },
    {
      title: 'My Report',
      subtitle: `${todaysCalls} Calls Today`,
      icon: BarChart2,
      bgColor: 'bg-rose-50',
      iconColor: '#E11D48',
      action: () => router.push('/(telecaller)/reports')
    },
    {
      title: 'Call Logs',
      subtitle: 'Audio & History',
      icon: History,
      bgColor: 'bg-purple-50',
      iconColor: '#8B5CF6',
      action: () => router.push('/(telecaller)/calls')
    },
    {
      title: 'Walk-in Leads',
      subtitle: 'Add Prospect',
      icon: UserPlus,
      bgColor: 'bg-amber-50',
      iconColor: '#F59E0B',
      action: () => setWalkinModalVisible(true)
    },
    {
      title: 'Fresh Queue',
      subtitle: `${newUncontacted} Uncontacted`,
      icon: Zap,
      bgColor: 'bg-emerald-50',
      iconColor: '#10B981',
      action: () => router.push('/(telecaller)/lead-list?category=Uncontacted')
    }
  ];

  return (
    <View className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F1F5F9]'}`}>
      <OfflineBanner />

      {/* Sleek Executive Top Header */}
      <View
        style={{ paddingTop: topPad }}
        className={`pb-4 px-5 border-b shadow-xs z-20 ${
          isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'
        }`}
      >
        <View className="flex-row items-center justify-between mb-3.5">
          <View className="flex-row items-center flex-1 mr-3">
            <View className="relative mr-3">
              <Image
                source={require('../../../assets/images/avatar-telecaller.png')}
                style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: '#FECDD3' }}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
              <View className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text className={`text-base font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`} numberOfLines={1}>
                {user?.name || 'Telecaller'}
              </Text>
              <Text className={`text-[11px] font-semibold ${isDark ? 'text-slate-300' : 'text-slate-500'}`} numberOfLines={1}>
                {user?.team || 'Sales Floor'} • {user?.employee_id || 'EMP101'}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-2">
            <TouchableOpacity
              onPress={cycleShiftStatus}
              className={`px-3 py-1.5 rounded-full flex-row items-center border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}
            >
              <View
                className={`w-2 h-2 rounded-full mr-1.5 ${
                  currentShift === 'Clocked In' ? 'bg-emerald-500' : currentShift === 'On Break' ? 'bg-amber-400' : 'bg-slate-400'
                }`}
              />
              <Text className={`text-[11px] font-bold ${isDark ? 'text-white' : 'text-slate-700'}`}>{currentShift}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/(telecaller)/followups')}
              className={`w-9 h-9 rounded-xl border items-center justify-center relative ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}
            >
              <Bell size={17} color={isDark ? '#E2E8F0' : '#475569'} />
              {(overdueFollowups + todayFollowups) > 0 && (
                <View className="absolute -top-1 -right-1 bg-rose-400 w-4 h-4 rounded-full border border-white justify-center items-center">
                  <Text className="text-[8px] font-bold text-white">{overdueFollowups + todayFollowups}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Daily Calling Goal & Progress Bar */}
        <View className={`w-full rounded-2xl p-3 mb-3 border ${isDark ? 'bg-slate-800/70 border-slate-600' : 'bg-slate-50 border-slate-200'}`}>
          <View className="flex-row justify-between items-center mb-1.5">
            <View className="flex-row items-center">
              <Target size={14} color="#FB7185" />
              <Text className={`text-xs font-bold ml-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                Calling Target: {todaysCalls} / {callTarget} calls
              </Text>
            </View>
            <Text className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
              {callProgressPct}% • Enrolled: {closedDeals}/{convTarget}
            </Text>
          </View>
          <View className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-600' : 'bg-slate-200'}`}>
            <View className="bg-rose-400 h-full rounded-full" style={{ width: `${Math.max(callProgressPct, todaysCalls > 0 ? 6 : 0)}%` }} />
          </View>
        </View>

        <TouchableOpacity
          onPress={handleStartPowerDialer}
          activeOpacity={0.85}
          className="bg-rose-400 w-full py-3.5 rounded-xl shadow-sm shadow-rose-200/60 flex-row justify-center items-center active:bg-rose-500"
        >
          <Zap size={16} color="#FFFFFF" fill="#FFFFFF" />
          <Text className="text-white text-sm font-bold tracking-wide ml-2">Start Power Calling Now</Text>
        </TouchableOpacity>
      </View>

      {/* Scroll Area */}
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 115 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FB7185" />}
      >
        {isLoading && !data ? (
          <View className="py-20 justify-center items-center">
            <ActivityIndicator size="large" color="#FB7185" />
            <Text className={`text-sm mt-4 font-medium tracking-wide ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
              Syncing Telecaller Floor...
            </Text>
          </View>
        ) : (
          <>
            {/* 1. DAILY CALLING MATRIX (Clean & Uncluttered 4 Core Action Cards) */}
            <View className="mb-6">
              <View className="flex-row items-center justify-between mb-3 px-1">
                <Text className={`text-[17px] font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  Daily Calling Matrix
                </Text>
              </View>

              {/* Row 1: Urgent Follow-ups & Fresh Uncontacted */}
              <View className="flex-row gap-2.5 mb-2.5">
                <TouchableOpacity
                  onPress={() => router.push('/(telecaller)/followups')}
                  style={{ flex: 1 }}
                  activeOpacity={0.8}
                  className={`flex-1 p-4 rounded-3xl border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/80 shadow-slate-100'}`}
                >
                  <View className="flex-row justify-between items-center mb-2.5">
                    <View className="w-9 h-9 rounded-2xl bg-amber-50 border border-amber-200/80 items-center justify-center">
                      <Clock size={17} color="#D97706" />
                    </View>
                    {overdueFollowups > 0 && (
                      <View className="bg-rose-50 border border-rose-200/90 px-2.5 py-0.5 rounded-full flex-row items-center">
                        <View className="w-1.5 h-1.5 rounded-full bg-rose-500 mr-1" />
                        <Text className="text-[10px] font-bold text-rose-600">{overdueFollowups} OVERDUE</Text>
                      </View>
                    )}
                  </View>
                  <Text style={{ fontVariant: ['tabular-nums'] }} className={`text-[28px] font-extrabold leading-8 tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    {todayFollowups + overdueFollowups}
                  </Text>
                  <Text className={`text-[13px] font-bold mt-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                    Follow-ups Due
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => router.push('/(telecaller)/lead-list?category=Uncontacted')}
                  style={{ flex: 1 }}
                  activeOpacity={0.8}
                  className={`flex-1 p-4 rounded-3xl border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/80 shadow-slate-100'}`}
                >
                  <View className="flex-row justify-between items-center mb-2.5">
                    <View className="w-9 h-9 rounded-2xl bg-indigo-50 border border-indigo-200/80 items-center justify-center">
                      <Zap size={17} color="#4F46E5" />
                    </View>
                  </View>
                  <Text style={{ fontVariant: ['tabular-nums'] }} className={`text-[28px] font-extrabold leading-8 tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    {newUncontacted}
                  </Text>
                  <Text className={`text-[13px] font-bold mt-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                    Fresh Leads
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Row 2: Connected Calls & Converted / Won */}
              <View className="flex-row gap-2.5">
                <TouchableOpacity
                  onPress={() => router.push('/(telecaller)/calls')}
                  style={{ flex: 1 }}
                  activeOpacity={0.8}
                  className={`flex-1 p-4 rounded-3xl border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/80 shadow-slate-100'}`}
                >
                  <View className="flex-row justify-between items-center mb-2.5">
                    <View className="w-9 h-9 rounded-2xl bg-emerald-50 border border-emerald-200/80 items-center justify-center">
                      <CheckCircle2 size={17} color="#059669" />
                    </View>
                  </View>
                  <Text style={{ fontVariant: ['tabular-nums'] }} className={`text-[28px] font-extrabold leading-8 tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    {connectedCalls}
                  </Text>
                  <Text className={`text-[13px] font-bold mt-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                    Connected Calls
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => router.push('/(telecaller)/lead-list?category=Interested')}
                  style={{ flex: 1 }}
                  activeOpacity={0.8}
                  className={`flex-1 p-4 rounded-3xl border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/80 shadow-slate-100'}`}
                >
                  <View className="flex-row justify-between items-center mb-2.5">
                    <View className="w-9 h-9 rounded-2xl bg-rose-50 border border-rose-200/80 items-center justify-center">
                      <Award size={17} color="#E11D48" />
                    </View>
                  </View>
                  <Text style={{ fontVariant: ['tabular-nums'] }} className={`text-[28px] font-extrabold leading-8 tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    {closedDeals}
                  </Text>
                  <Text className={`text-[13px] font-bold mt-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                    Converted Leads
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Upcoming Follow-ups Section (1-Tap Call & WhatsApp) */}
            {data?.todaysFollowups && data.todaysFollowups.length > 0 ? (
              <View className="mb-6">
                <View className="flex-row justify-between items-end mb-3 px-1">
                  <Text className={`text-base font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>Today's Calling Agenda</Text>
                  <TouchableOpacity onPress={() => router.push('/(telecaller)/followups')}>
                    <Text className={`text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                      View All ({data.todaysFollowups.length})
                    </Text>
                  </TouchableOpacity>
                </View>

                {data.todaysFollowups.slice(0, 4).map((f, i) => (
                  <View
                    key={`agenda-${f._id || f.id || f.lead || 'item'}-${i}`}
                    className={`p-3.5 rounded-2xl mb-2.5 shadow-xs border ${
                      isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/80'
                    }`}
                  >
                    <TouchableOpacity
                      onPress={() => router.push(`/lead/${f.lead}`)}
                      className="flex-row justify-between items-start mb-2.5"
                    >
                      <View className="flex-1 pr-2">
                        <View className="flex-row items-center flex-wrap gap-1.5 mb-1">
                          <Text className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{f.lead_name}</Text>
                          {f.isOverdue ? (
                            <View className="bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md">
                              <Text className="text-[9px] font-bold text-rose-600">OVERDUE</Text>
                            </View>
                          ) : (
                            <View className="bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
                              <Text className="text-[9px] font-bold text-amber-700">DUE TODAY</Text>
                            </View>
                          )}
                        </View>
                        <Text className={`text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-500'}`} numberOfLines={1}>
                          +91 {f.lead_mobile} • {f.notes || 'Scheduled Follow-up'}
                        </Text>
                      </View>
                      <View className={`px-2.5 py-1 rounded-xl border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                        <Text className={`font-bold text-xs ${isDark ? 'text-white' : 'text-slate-700'}`}>{f.time || '11:00'}</Text>
                      </View>
                    </TouchableOpacity>

                    {/* Quick Action Row: Call Now & WhatsApp Directly */}
                    <View className="flex-row items-center gap-2 pt-2 border-t border-slate-100">
                      <TouchableOpacity
                        onPress={() => {
                          const cleanNum = String(f.lead_mobile || '').replace(/\D/g, '').slice(-10);
                          if (cleanNum) Linking.openURL(`tel:${cleanNum}`);
                          router.push(`/lead/${f.lead}`);
                        }}
                        className="flex-1 bg-emerald-500 active:bg-emerald-600 py-2.5 rounded-xl flex-row items-center justify-center"
                      >
                        <Phone size={14} color="#ffffff" />
                        <Text className="text-white text-xs font-bold ml-1.5">Call Now</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => {
                          const cleanNum = String(f.lead_mobile || '').replace(/\D/g, '').slice(-10);
                          if (cleanNum) {
                            Linking.openURL(`https://wa.me/91${cleanNum}?text=Hello%20${encodeURIComponent(f.lead_name || '')},%20following%20up%20from%20KisanConnect.`);
                          }
                        }}
                        className="flex-1 bg-[#25D366] active:bg-emerald-600 py-2.5 rounded-xl flex-row items-center justify-center"
                      >
                        <MessageCircle size={14} color="#ffffff" />
                        <Text className="text-white text-xs font-bold ml-1.5">WhatsApp</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() => router.push(`/lead/${f.lead}`)}
                        className={`px-3 py-2.5 rounded-xl border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}
                      >
                        <ChevronRight size={16} color={isDark ? '#E2E8F0' : '#475569'} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View className={`mb-6 p-4 rounded-3xl border shadow-xs flex-row items-center ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/80'}`}>
                <Image
                  source={require('../../../assets/images/all-caught-up.png')}
                  style={{ width: 56, height: 56, borderRadius: 14, marginRight: 14 }}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                />
                <View className="flex-1 pr-2">
                  <Text className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>All Follow-ups Cleared!</Text>
                  <Text className={`text-xs mt-0.5 leading-4 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                    Zero overdue calls right now. Great job keeping your calling pipeline clean!
                  </Text>
                </View>
              </View>
            )}

            {/* Quick Actions Grid - Compact 2-Col Rows */}
            <Text className={`text-sm font-bold mb-2.5 px-1 tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>
              Workspace Navigation
            </Text>
            {menuItems.reduce((rows, item, idx) => {
              if (idx % 2 === 0) rows.push(menuItems.slice(idx, idx + 2));
              return rows;
            }, []).map((row, rIdx) => (
              <View key={`nav-row-${rIdx}`} className="flex-row gap-2.5 mb-2.5">
                {row.map((item, cIdx) => {
                  const Icon = item.icon;
                  return (
                    <TouchableOpacity
                      key={cIdx}
                      activeOpacity={0.75}
                      onPress={item.action}
                      style={{ flex: 1 }}
                      className={`p-3 rounded-2xl shadow-xs border flex-row items-center ${
                        isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/80'
                      }`}
                    >
                      <View className={`w-10 h-10 rounded-xl ${item.bgColor} items-center justify-center mr-2.5`}>
                        <Icon size={18} color={item.iconColor} strokeWidth={2.2} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text className={`font-bold text-xs tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text className={`font-semibold text-[10px] mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-500'}`} numberOfLines={1}>
                          {item.subtitle}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
                {row.length === 1 && <View style={{ flex: 1 }} />}
              </View>
            ))}
          </>
        )}
      </ScrollView>

      {/* POWER DIALER AUTO-QUEUE MODAL */}
      <Modal
        visible={powerDialerVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setPowerDialerVisible(false)}
      >
        <View className="flex-1 justify-end bg-slate-800/45">
          <View className={`rounded-t-3xl p-6 max-h-[82%] ${isDark ? 'bg-slate-800 border-t border-slate-700' : 'bg-white'}`}>
            <View className="flex-row justify-between items-center mb-4">
              <View className="flex-row items-center">
                <View className={`w-9 h-9 rounded-full items-center justify-center mr-3 ${isDark ? 'bg-slate-700' : 'bg-slate-100'}`}>
                  <Zap size={18} color="#FB7185" fill="#FB7185" />
                </View>
                <View>
                  <Text className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>Power Calling Queue</Text>
                  <Text className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Auto-prioritized by Overdue &amp; Fresh Inquiries</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setPowerDialerVisible(false)} className={`p-2 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-100'}`}>
                <X size={18} color={isDark ? '#E2E8F0' : '#475569'} />
              </TouchableOpacity>
            </View>

            {loadingQueue ? (
              <View className="py-12 items-center">
                <ActivityIndicator size="large" color="#FB7185" />
                <Text className={`text-xs mt-3 font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Building priority queue...</Text>
              </View>
            ) : !powerQueueData?.queue || powerQueueData.queue.length === 0 ? (
              <View className="py-12 items-center">
                <CheckCircle2 size={32} color="#10B981" />
                <Text className={`text-sm font-bold mt-2 ${isDark ? 'text-white' : 'text-slate-800'}`}>All caught up!</Text>
                <Text className={`text-xs mt-1 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>No pending uncontacted leads or due follow-ups.</Text>
              </View>
            ) : (
              <>
                <TouchableOpacity
                  onPress={() => {
                    const first = powerQueueData.queue[0];
                    setPowerDialerVisible(false);
                    router.push(`/lead/${first.id}?powerQueue=1`);
                  }}
                  className="bg-rose-400 active:bg-rose-500 py-3.5 rounded-xl flex-row items-center justify-center mb-4 shadow-sm shadow-rose-200/60"
                >
                  <PhoneCall size={17} color="#fff" />
                  <Text className="text-white font-semibold text-sm ml-2">
                    Launch Calling Session ({powerQueueData.queue.length} Leads)
                  </Text>
                </TouchableOpacity>

                <ScrollView showsVerticalScrollIndicator={false}>
                  {powerQueueData.queue.map((item, idx) => (
                    <TouchableOpacity
                      key={`queue-item-${item.id || item._id || 'lead'}-${idx}`}
                      onPress={() => {
                        setPowerDialerVisible(false);
                        router.push(`/lead/${item.id}?powerQueue=1`);
                      }}
                      className={`p-3.5 rounded-2xl border mb-2.5 flex-row items-center justify-between ${
                        isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200/80'
                      }`}
                    >
                      <View className="flex-1 pr-3">
                        <View className="flex-row items-center mb-0.5">
                          <Text className={`text-xs font-bold mr-2 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>#{idx + 1}</Text>
                          <Text className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{item.name}</Text>
                        </View>
                        <Text className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                          +91 {item.mobile} • {item.city || 'India'}
                        </Text>
                        <Text className={`text-[10px] font-semibold mt-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{item.queueReason}</Text>
                      </View>
                      <ChevronRight size={18} color="#94A3B8" />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* WALKIN LEAD MODAL */}
      <Modal
        visible={walkinModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setWalkinModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-slate-800/45">
          <View className={`rounded-t-3xl p-6 max-h-[85%] ${isDark ? 'bg-slate-800 border-t border-slate-700' : 'bg-white'}`}>
            <View className="flex-row justify-between items-center mb-4">
              <Text className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>Add Walk-in Prospect</Text>
              <TouchableOpacity onPress={() => setWalkinModalVisible(false)} className={`p-2 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-100'}`}>
                <X size={18} color={isDark ? '#E2E8F0' : '#475569'} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                { key: 'name', label: 'Customer Name *' },
                { key: 'mobile', label: 'Mobile Number (10 Digits) *' },
                { key: 'alternate_mobile', label: 'Alternate Mobile Number' },
                { key: 'city', label: 'City' },
                { key: 'state', label: 'State' },
                { key: 'product_interest', label: 'Product Interest' },
                { key: 'notes', label: 'Initial Remarks' }
              ].map((f) => (
                <View key={f.key} className="mb-3">
                  <Text className={`text-xs font-semibold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{f.label}</Text>
                  <TextInput
                    value={walkinForm[f.key]}
                    onChangeText={(val) => setWalkinForm({ ...walkinForm, [f.key]: val })}
                    placeholderTextColor="#94A3B8"
                    className={`border rounded-xl px-3.5 py-2.5 text-xs ${
                      isDark ? 'bg-slate-700 border-slate-600 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  />
                </View>
              ))}

              <TouchableOpacity
                onPress={handleAddWalkin}
                disabled={createWalkinMutation.isPending}
                className="bg-rose-400 active:bg-rose-500 py-3.5 rounded-xl items-center justify-center mt-2 mb-6 shadow-sm shadow-rose-200/60"
              >
                {createWalkinMutation.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text className="text-white font-semibold text-xs uppercase tracking-wider">Create &amp; Assign to Me</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
