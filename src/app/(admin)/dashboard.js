import React, { useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, TouchableOpacity, Platform } from 'react-native';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import { TelecallerPerformanceChart, ConversionDonutChart } from '../../components/SvgCharts';
import OfflineBanner from '../../components/OfflineBanner';
import {
  RefreshCw, TrendingUp, PhoneCall, Award, Users, UserPlus, UserCheck,
  Calendar, PhoneForwarded, CheckCircle2, Briefcase, PhoneOff,
  Calendar as CalendarIcon, Target, Zap, ArrowRight
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SimpleCalendarModal from '../../components/SimpleCalendarModal';

export default function AdminDashboard() {
  const { theme } = useThemeStore();
  const { user, token } = useAuthStore();
  const isDark = theme === 'dark';
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 18 : Math.max(insets.top + 8, 28);

  const [refreshing, setRefreshing] = useState(false);
  const [dateFilter, setDateFilter] = useState(''); // '', 'today', 'yesterday', 'last7', 'thisMonth', 'custom'
  const [customDate, setCustomDate] = useState('');
  const [calendarVisible, setCalendarVisible] = useState(false);
  const router = useRouter();

  const handleNavigation = (label) => {
    let params = {};
    if (label === 'Fresh Leads') params.status = 'Fresh Lead';
    if (label === 'Assigned Leads') params.status = 'Assigned';
    if (label === 'Interested') params.status = 'Interested';
    if (label === 'Follow Ups') params.status = 'Follow Up';
    if (label === 'Callbacks') params.status = 'Callback';
    if (label === 'Closed Leads') params.status = 'Closed';
    if (label === 'Not Connected') params.status = 'Not Connected';
    if (label === 'Distributor Int.') params.business_type = 'Distributor';
    if (label === 'Trader Int.') params.business_type = 'Trader';

    router.push({ pathname: '/(admin)/leads', params });
  };

  const isTeamLeader = user?.role === 'team_leader' || user?.role === 'manager';

  const isAdminOrTL = user?.role === 'admin' || user?.role === 'team_leader' || user?.role === 'manager';

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['adminDashboardStats', dateFilter, customDate, user?.role],
    enabled: !!token && isAdminOrTL,
    queryFn: async () => {
      let startDate = undefined;
      let endDate = undefined;

      const today = new Date();
      if (dateFilter === 'today') {
        startDate = today.toISOString().split('T')[0];
        endDate = startDate;
      } else if (dateFilter === 'yesterday') {
        const d = new Date();
        d.setDate(today.getDate() - 1);
        startDate = d.toISOString().split('T')[0];
        endDate = startDate;
      } else if (dateFilter === 'last7') {
        const d = new Date();
        d.setDate(today.getDate() - 7);
        startDate = d.toISOString().split('T')[0];
        endDate = today.toISOString().split('T')[0];
      } else if (dateFilter === 'thisMonth') {
        startDate = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
        endDate = today.toISOString().split('T')[0];
      } else if (dateFilter === 'custom' && customDate) {
        startDate = customDate;
        endDate = customDate;
      }

      const endpoint = isTeamLeader ? '/reports/team-leader-dashboard' : '/reports/admin-dashboard';
      const response = await api.get(endpoint, {
        params: { startDate, endDate }
      });
      return response.data;
    },
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  if (error && !data) {
    return (
      <View className={`flex-1 justify-center items-center px-6 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
        <Text className={`text-sm font-semibold mb-2 ${isDark ? 'text-white' : 'text-slate-800'}`}>Failed to load analytics</Text>
        <Text className={`text-xs text-center mb-6 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>{error.message}</Text>
        <TouchableOpacity onPress={() => refetch()} className="bg-rose-400 active:bg-rose-500 px-6 py-3 rounded-xl shadow-sm shadow-rose-200/60">
          <Text className="text-white text-xs font-semibold uppercase tracking-wider">Retry Load</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const kpis = data?.kpis || {};
  const performanceChart = data?.performanceChart || [];
  const leaderboard = data?.leaderboard || [];
  const conversionAnalytics = data?.conversionAnalytics || {
    connectedCalls: kpis.connectedCalls || 0,
    notConnectedCalls: Math.max(0, (kpis.totalCalls || 0) - (kpis.connectedCalls || 0)),
    conversionRate: kpis.conversionRate || 0,
    avgTalkTime: kpis.avgFirstResponseTimeMinutes ? kpis.avgFirstResponseTimeMinutes * 60 : 120
  };
  const rankings = data?.rankings || {
    topPerformer: leaderboard[0]?.name || 'N/A',
    topCloser: leaderboard[0]?.name || 'N/A',
    topTelecaller: leaderboard[0]?.name || 'N/A'
  };

  const totalLeadsCount = Math.max(1, kpis.totalLeads ?? kpis.teamTotalLeads ?? 1);
  const todaysCalls = kpis.todaysCalls ?? conversionAnalytics.todaysCalls ?? 0;
  const teamDailyTarget = kpis.teamDailyTarget || 150;
  const targetProgressPct = kpis.targetProgressPct ?? Math.min(100, Math.round((todaysCalls / Math.max(1, teamDailyTarget)) * 100));

  const kpiItems = [
    { label: isTeamLeader ? 'Team Leads' : 'Total Leads', value: kpis.totalLeads ?? kpis.teamTotalLeads ?? 0, gradient: ['#6366F1', '#818CF8'], tag: 'Pipeline', Icon: Users },
    { label: 'Fresh Leads', value: kpis.freshLeads ?? kpis.newLeads ?? 0, gradient: ['#3B82F6', '#60A5FA'], tag: 'Uncontacted', Icon: UserPlus },
    { label: 'Assigned Leads', value: kpis.assignedLeads ?? kpis.teamTotalLeads ?? 0, gradient: ['#8B5CF6', '#A855F7'], tag: 'Active', Icon: UserCheck },
    { label: 'Interested', value: kpis.interestedLeads || 0, gradient: ['#10B981', '#34D399'], tag: 'Hot Stage', Icon: Award },
    { label: 'Follow Ups', value: kpis.followUpLeads ?? kpis.todayFollowupsCount ?? 0, gradient: ['#F59E0B', '#FBBF24'], tag: 'Scheduled', Icon: Calendar },
    { label: 'Callbacks', value: kpis.callbackLeads ?? kpis.overdueFollowupsCount ?? 0, gradient: ['#EAB308', '#FDE047'], tag: 'Priority', Icon: PhoneForwarded },
    { label: 'Closed Leads', value: kpis.closedLeads ?? kpis.convertedLeads ?? 0, gradient: ['#14B8A6', '#2DD4BF'], tag: 'Won', Icon: CheckCircle2 },
    { label: 'Not Connected', value: kpis.notConnectedLeads ?? kpis.lostLeads ?? 0, gradient: ['#FB7185', '#FDA4AF'], tag: 'Retry', Icon: PhoneOff },
    { label: 'Distributor Int.', value: kpis.distributorInterestedLeads || 0, gradient: ['#EC4899', '#F472B6'], tag: 'Channel', Icon: Briefcase },
    { label: 'Trader Int.', value: kpis.traderInterestedLeads || 0, gradient: ['#F43F5E', '#FB7185'], tag: 'Wholesale', Icon: TrendingUp },
  ];

  const formatTalkTime = (seconds) => {
    if (!seconds) return '0s';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  };

  return (
    <View className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F1F5F9]'}`}>
      <OfflineBanner />

      {/* Fixed Flat Top Bar */}
      <View
        style={{ paddingTop: topPad }}
        className={`pb-3.5 px-5 shadow-xs z-10 border-b ${
          isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'
        }`}
      >
        <View className="flex-row justify-between items-center">
          <View className="flex-1 pr-3">
            <View className="flex-row items-center mb-2">
              <View className="relative mr-3">
                <Image
                  source={
                    isTeamLeader
                      ? require('../../../assets/images/avatar-teamleader.png')
                      : require('../../../assets/images/avatar-admin.png')
                  }
                  style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: '#FECDD3' }}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
                <View className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white" />
              </View>
              <View className="flex-1">
                <Text className={`text-[11px] uppercase font-semibold tracking-wider ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                  Welcome Back, {isTeamLeader ? 'Team Leader ' + (user?.name?.split(' ')[0] || '') : (user?.name?.split(' ')[0] || 'Admin')}
                </Text>
                <Text className={`text-[11px] font-medium mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                  {user?.team ? `${user.team} • ` : ''}{user?.role ? user.role.replace('_', ' ').toUpperCase() : 'MANAGEMENT'}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center flex-wrap gap-2">
              <Text className={`text-[22px] font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>
                {isTeamLeader ? 'Team Matrix' : 'Overview Matrix'}
              </Text>
              <View className={`flex-row items-center px-2.5 py-0.5 rounded-full border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                <View className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5" />
                <Text className={`text-[10px] font-semibold tracking-wider uppercase ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>LIVE CRM</Text>
              </View>
            </View>
          </View>

          <View className="flex-row items-center gap-2">
            <View className={`p-0.5 rounded-xl border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-50 border-slate-200'}`}>
              <Image
                source={require('../../../assets/images/logo-3d.png')}
                style={{ width: 34, height: 34, borderRadius: 9 }}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            </View>
            <TouchableOpacity
              onPress={() => refetch()}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="w-10 h-10 rounded-xl bg-rose-400 active:bg-rose-500 items-center justify-center shadow-xs shadow-rose-200/60"
            >
              {isFetching && !refreshing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <RefreshCw size={17} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: 110, paddingTop: 14 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FB7185" colors={['#FB7185']} />
        }
      >
        {isLoading && !data ? (
          <View className="py-20 justify-center items-center">
            <ActivityIndicator size="large" color="#FB7185" />
            <Text className={`text-sm mt-3 font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Loading Analytics...</Text>
          </View>
        ) : (
          <View className="px-4 space-y-4">
            {/* Date Filters */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row mb-1">
              {[
                { key: '', label: 'All Time' },
                { key: 'today', label: 'Today' },
                { key: 'yesterday', label: 'Yesterday' },
                { key: 'last7', label: 'Last 7 Days' },
                { key: 'thisMonth', label: 'This Month' }
              ].map((item) => {
                const active = dateFilter === item.key;
                return (
                  <TouchableOpacity
                    key={item.key || 'all'}
                    onPress={() => setDateFilter(dateFilter === item.key && item.key !== '' ? '' : item.key)}
                    className={`px-3.5 py-2 rounded-xl border mr-2 shadow-xs ${
                      active
                        ? 'bg-rose-400 border-rose-400 shadow-rose-200/60'
                        : isDark
                          ? 'bg-slate-700 border-slate-600'
                          : 'bg-white border-slate-200'
                    }`}
                  >
                    <Text className={`text-[11px] font-semibold uppercase tracking-wider ${active ? 'text-white' : isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <TouchableOpacity
                onPress={() => setCalendarVisible(true)}
                className={`px-3.5 py-2 rounded-xl border shadow-xs flex-row items-center mr-4 ${
                  dateFilter === 'custom'
                    ? 'bg-rose-400 border-rose-400 shadow-rose-200/60'
                    : isDark
                      ? 'bg-slate-700 border-slate-600'
                      : 'bg-white border-slate-200'
                }`}
              >
                <CalendarIcon size={12} color={dateFilter === 'custom' ? '#FFFFFF' : isDark ? '#CBD5E1' : '#64748B'} style={{ marginRight: 4 }} />
                <Text className={`text-[11px] font-semibold uppercase tracking-wider ${dateFilter === 'custom' ? 'text-white' : isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                  {dateFilter === 'custom' && customDate ? customDate : 'Custom Date'}
                </Text>
              </TouchableOpacity>
            </ScrollView>

            <SimpleCalendarModal
              visible={calendarVisible}
              onClose={() => setCalendarVisible(false)}
              isDark={isDark}
              title="Select Specific Date"
              onSelect={(date) => {
                setCustomDate(date);
                setDateFilter('custom');
                setCalendarVisible(false);
              }}
            />

            {/* Daily Team Goal & Boost Card */}
            <View className={`px-3.5 py-3 rounded-2xl border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
              <View className="flex-row items-center justify-between mb-2">
                <View className="flex-row items-center">
                  <View className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 items-center justify-center mr-2.5">
                    <Target size={16} color="#FB7185" />
                  </View>
                  <View>
                    <Text className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                      {isTeamLeader ? 'Team Daily Calling Goal' : 'Org Calling Goal & Boost'}
                    </Text>
                    <Text className={`text-[10px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                      {todaysCalls} / {teamDailyTarget} calls today • Conversion {conversionAnalytics.conversionRate}%
                    </Text>
                  </View>
                </View>
                <View className={`px-2 py-0.5 rounded-full border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                  <Text className={`text-[11px] font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{targetProgressPct}%</Text>
                </View>
              </View>

              <View className={`w-full h-1.5 rounded-full overflow-hidden mb-2.5 ${isDark ? 'bg-slate-600' : 'bg-slate-100'}`}>
                <View className="h-full rounded-full bg-rose-400" style={{ width: `${Math.max(targetProgressPct, todaysCalls > 0 ? 8 : 0)}%` }} />
              </View>

              <View className="flex-row gap-2">
                <TouchableOpacity
                  onPress={() => router.push('/(admin)/leads')}
                  className="flex-1 bg-rose-400 active:bg-rose-500 py-2 rounded-xl flex-row items-center justify-center shadow-xs"
                >
                  <Zap size={13} color="#FFFFFF" />
                  <Text className="text-white text-xs font-semibold ml-1.5">Assign &amp; Boost Leads</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => router.push('/(admin)/users')}
                  className={`flex-1 py-2 rounded-xl border flex-row items-center justify-center ${
                    isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <Text className={`text-xs font-semibold mr-1 ${isDark ? 'text-white' : 'text-slate-700'}`}>View Team</Text>
                  <ArrowRight size={12} color={isDark ? '#FFFFFF' : '#475569'} />
                </TouchableOpacity>
              </View>
            </View>

            {/* KPI Card Grid — Explicit 2-Column Compact Rows */}
            <View>
              {Array.from({ length: Math.ceil(kpiItems.length / 2) }, (_, rowIdx) => (
                <View key={rowIdx} className="flex-row gap-2.5 mb-2">
                  {kpiItems.slice(rowIdx * 2, rowIdx * 2 + 2).map((kpi, colIdx) => {
                    const idx = rowIdx * 2 + colIdx;
                    const Icon = kpi.Icon;
                    const colorTheme = kpi.gradient[0];
                    const pct = idx === 0
                      ? 100
                      : (kpi.value || 0) > 0
                        ? Math.max(14, Math.min(100, Math.round(((kpi.value || 0) / totalLeadsCount) * 100)))
                        : 0;
                    return (
                      <TouchableOpacity
                        key={idx}
                        activeOpacity={0.75}
                        onPress={() => handleNavigation(kpi.label)}
                        style={{ flex: 1 }}
                        className={`flex-1 px-3 py-2.5 rounded-2xl border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}
                      >
                        <View className="flex-row justify-between items-center mb-1.5">
                          <View
                            className="w-7 h-7 rounded-lg items-center justify-center"
                            style={{ backgroundColor: `${colorTheme}18`, borderWidth: 1, borderColor: `${colorTheme}35` }}
                          >
                            <Icon size={14} color={colorTheme} strokeWidth={2.2} />
                          </View>
                          <View className={`px-1.5 py-0.5 rounded border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                            <Text className={`text-[9px] font-semibold ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>
                              {kpi.tag}
                            </Text>
                          </View>
                        </View>
                        <View className="flex-row items-baseline justify-between">
                          <Text className={`text-[11px] font-semibold tracking-wide flex-1 pr-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`} numberOfLines={1}>
                            {kpi.label}
                          </Text>
                          <Text
                            style={{ fontVariant: ['tabular-nums'] }}
                            className={`text-lg font-bold leading-5 ${isDark ? 'text-white' : 'text-slate-800'}`}
                          >
                            {kpi.value}
                          </Text>
                        </View>
                        <View className={`w-full h-1 rounded-full mt-1.5 overflow-hidden ${isDark ? 'bg-slate-600' : 'bg-slate-100'}`}>
                          <View
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: colorTheme }}
                          />
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* Conversion Analytics Card */}
            <View className={`p-5 rounded-3xl shadow-xs border ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
              <View className="flex-row items-center mb-4">
                <View className="p-2.5 bg-rose-50 border border-rose-100 rounded-xl mr-3">
                  <TrendingUp size={18} color="#F43F5E" />
                </View>
                <Text className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  Conversion Analytics
                </Text>
              </View>

              <ConversionDonutChart
                connected={conversionAnalytics.connectedCalls}
                notConnected={conversionAnalytics.notConnectedCalls}
                conversionRate={conversionAnalytics.conversionRate}
                isDark={isDark}
              />

              {/* Sub-KPI Row */}
              <View className={`flex-row justify-between border-t pt-4 mt-4 ${isDark ? 'border-slate-600' : 'border-slate-100'}`}>
                <View className="items-center w-[30%]">
                  <Text className={`text-[10px] uppercase tracking-wider font-semibold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Avg Duration</Text>
                  <Text className={`text-sm font-bold mt-1.5 ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    {formatTalkTime(conversionAnalytics.avgTalkTime)}
                  </Text>
                </View>
                <View className={`items-center w-[30%] border-x ${isDark ? 'border-slate-600' : 'border-slate-100'}`}>
                  <Text className={`text-[10px] uppercase tracking-wider font-semibold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Connected</Text>
                  <Text className={`text-sm font-bold mt-1.5 ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    {conversionAnalytics.connectedCalls}
                  </Text>
                </View>
                <View className="items-center w-[30%]">
                  <Text className={`text-[10px] uppercase tracking-wider font-semibold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Unanswered</Text>
                  <Text className={`text-sm font-bold mt-1.5 ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    {conversionAnalytics.notConnectedCalls}
                  </Text>
                </View>
              </View>
            </View>

            {/* Telecaller Performance Chart Card */}
            <View className={`p-5 rounded-3xl shadow-xs border ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
              <View className="flex-row items-center mb-4">
                <View className="p-2.5 bg-indigo-50 border border-indigo-100 rounded-xl mr-3">
                  <Users size={18} color="#6366F1" />
                </View>
                <Text className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  Team Output
                </Text>
              </View>
              <View className="pr-2">
                <TelecallerPerformanceChart data={performanceChart} isDark={isDark} />
              </View>
            </View>

            {/* Rankings / Leaderboard Widget */}
            <View className={`p-5 rounded-3xl shadow-xs border ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
              <View className="flex-row items-center justify-between mb-4">
                <View className="flex-row items-center">
                  <View className="p-2.5 bg-amber-50 border border-amber-100 rounded-xl mr-3">
                    <Award size={18} color="#D97706" />
                  </View>
                  <Text className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    Leaderboard
                  </Text>
                </View>
                <Text className={`text-[11px] font-semibold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                  Top Performers
                </Text>
              </View>

              <View className="space-y-3">
                {[
                  { rank: '1st', name: rankings.topCloser, role: 'Top Closer', Icon: CheckCircle2, iconColor: '#D97706', ring: '#FDE68A' },
                  { rank: '2nd', name: rankings.topTelecaller, role: 'Most Interested', Icon: Award, iconColor: '#6366F1', ring: '#C7D2FE' },
                  { rank: '3rd', name: rankings.topPerformer, role: 'Most Active', Icon: PhoneCall, iconColor: '#059669', ring: '#A7F3D0' }
                ].map((row, idx) => {
                  const RowIcon = row.Icon;
                  return (
                    <View
                      key={idx}
                      className={`flex-row justify-between items-center p-3.5 rounded-2xl border ${
                        isDark ? 'bg-slate-600/50 border-slate-500' : 'bg-slate-50/90 border-slate-200/80'
                      }`}
                    >
                      <View className="flex-row items-center flex-1">
                        <View className={`w-8 h-8 rounded-full justify-center items-center border mr-2.5 ${isDark ? 'bg-slate-500 border-slate-400' : 'bg-white border-slate-200'}`}>
                          <Text className={`font-bold text-xs ${isDark ? 'text-white' : 'text-slate-700'}`}>{row.rank}</Text>
                        </View>
                        <Image
                          source={require('../../../assets/images/avatar-telecaller.png')}
                          style={{ width: 36, height: 36, borderRadius: 18, marginRight: 10, borderWidth: 1.5, borderColor: row.ring }}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                        />
                        <View className="flex-1 pr-2">
                          <Text className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-800'}`} numberOfLines={1}>{row.name}</Text>
                          <Text className={`text-[10px] font-semibold uppercase tracking-wider mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>{row.role}</Text>
                        </View>
                      </View>
                      <RowIcon size={18} color={row.iconColor} />
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
