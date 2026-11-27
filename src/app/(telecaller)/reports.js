import React, { useState } from 'react';
import { View, Text, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator, Modal, TouchableWithoutFeedback, Share, Alert, Platform } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import api from '../../services/api';
import { Share2, Download, Calendar as CalendarIcon, Check, CheckCircle2 } from 'lucide-react-native';
import ScreenHeader from '../../components/ScreenHeader';
import OfflineBanner from '../../components/OfflineBanner';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';

const DATE_FILTERS = [
  { label: 'Today', value: 'today' },
  { label: 'Yesterday', value: 'yesterday' },
  { label: 'Last 7 Days', value: 'last7' },
  { label: 'This Month', value: 'thisMonth' },
  { label: 'All Time', value: 'all' }
];

export default function MyReportsPage() {
  const { theme } = useThemeStore();
  const { token } = useAuthStore();
  const isDark = theme === 'dark';

  const [refreshing, setRefreshing] = useState(false);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [exporting, setExporting] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');

  const getDates = (filter) => {
    const end = new Date();
    let start = new Date();
    if (filter === 'yesterday') {
      start.setDate(start.getDate() - 1);
      end.setDate(end.getDate() - 1);
    } else if (filter === 'last7') {
      start.setDate(start.getDate() - 7);
    } else if (filter === 'thisMonth') {
      start.setDate(1);
    } else if (filter === 'all') {
      start = new Date('2020-01-01');
    }
    return {
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0]
    };
  };

  const { data: stats, isLoading, error, refetch } = useQuery({
    queryKey: ['telecallerMyReports', selectedFilter],
    enabled: !!token,
    queryFn: async () => {
      const { startDate, endDate } = getDates(selectedFilter);
      const response = await api.get('/reports/my-reports', {
        params: { startDate, endDate }
      });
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

  const handleSelectFilter = (val) => {
    setSelectedFilter(val);
    setFilterModalVisible(false);
  };

  const currentFilterLabel = DATE_FILTERS.find(f => f.value === selectedFilter)?.label;

  const formatDuration = (seconds) => {
    if (!seconds) return '00:00:00';
    const h = Math.floor(seconds / 3600).toString().padStart(2, '0');
    const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const s = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  };

  const formatEarliestTime = (isoString) => {
    if (!isoString) return '00:00:00';
    return new Date(isoString).toLocaleTimeString('en-US', { hour12: false });
  };

  const handleShareReport = async () => {
    const summary = `KisanConnect Report (${currentFilterLabel})\nTotal Calls: ${stats?.totalCalls || 0}\nConnected: ${stats?.connectedCalls || 0}\nTalk Time: ${formatDuration(stats?.totalCallTime)}\nInterested Leads: ${stats?.leadStats?.interested || 0}\nClosed: ${stats?.leadStats?.closed || 0}`;
    try {
      if (Platform.OS === 'web') {
        if (navigator.clipboard) await navigator.clipboard.writeText(summary);
        setStatusBanner('Report summary copied to clipboard.');
        setTimeout(() => setStatusBanner(''), 3500);
      } else {
        await Share.share({ message: summary });
      }
    } catch {}
  };

  const handleDownloadCsv = async () => {
    setExporting(true);
    setStatusBanner('');
    try {
      const params = selectedFilter !== 'all' ? getDates(selectedFilter) : {};
      const res = await api.get('/reports/export', {
        params: { ...params, reportType: 'daily_leads', format: 'csv' },
        responseType: 'text'
      });
      const csvData = '\uFEFF' + res.data;
      const lineCount = Math.max(0, String(res.data || '').trim().split(/\r?\n/).length - 1);
      const filename = `my_leads_${Date.now()}.csv`;
      if (Platform.OS === 'web') {
        const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        setStatusBanner(`Downloaded CSV (${lineCount} lead${lineCount === 1 ? '' : 's'})`);
        setTimeout(() => setStatusBanner(''), 4000);
      } else {
        const uri = `${FileSystem.documentDirectory}${filename}`;
        await FileSystem.writeAsStringAsync(uri, csvData);
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'text/csv' });
        } else {
          Alert.alert('Saved', `Saved CSV at ${uri}`);
        }
      }
    } catch {
      Alert.alert('Export Error', 'Could not export CSV right now.');
    } finally {
      setExporting(false);
    }
  };

  const cardCls = `flex-1 rounded-2xl px-3.5 py-2.5 shadow-xs border ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`;
  const valCls = `text-lg font-bold mb-0.5 ${isDark ? 'text-white' : 'text-slate-800'}`;
  const lblCls = `text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`;

  return (
    <View style={{ flex: 1 }} className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
      <OfflineBanner />

      <ScreenHeader
        title="My Reports"
        subtitle={`Performance • ${currentFilterLabel}`}
        showBack={true}
        isDark={isDark}
        rightActions={
          <View className="flex-row gap-2">
            <TouchableOpacity
              onPress={handleShareReport}
              className={`w-10 h-10 rounded-xl border items-center justify-center ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}
            >
              <Share2 size={17} color={isDark ? '#E2E8F0' : '#475569'} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleDownloadCsv}
              disabled={exporting}
              className="w-10 h-10 rounded-xl bg-rose-400 active:bg-rose-500 items-center justify-center shadow-xs"
            >
              {exporting ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Download size={17} color="#FFFFFF" />}
            </TouchableOpacity>
          </View>
        }
      />

      {isLoading && !stats ? (
        <View className="flex-1 justify-center items-center">
          <ActivityIndicator size="large" color="#FB7185" />
        </View>
      ) : error && !stats ? (
        <View className="flex-1 justify-center items-center">
          <Text className={`font-semibold ${isDark ? 'text-white' : 'text-slate-700'}`}>Failed to load reports</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 110 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#FB7185']} tintColor="#FB7185" />}
        >
          {statusBanner ? (
            <View className={`flex-row items-center px-3.5 py-2.5 rounded-xl mb-3 border ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-rose-50 border-rose-200'}`}>
              <CheckCircle2 size={15} color="#FB7185" />
              <Text className={`ml-2 text-xs font-semibold ${isDark ? 'text-white' : 'text-slate-800'}`}>{statusBanner}</Text>
            </View>
          ) : null}

          <View className="flex-row items-center justify-between mb-5 mt-1">
            <Text className={`text-base font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>
              Performance Summary
            </Text>
            <TouchableOpacity
              onPress={() => setFilterModalVisible(true)}
              className="bg-rose-400 active:bg-rose-500 px-3.5 py-2 rounded-xl flex-row items-center shadow-xs shadow-rose-200/60"
            >
              <CalendarIcon size={15} color="#FFFFFF" />
              <Text className="ml-2 font-semibold text-white text-xs">{currentFilterLabel}</Text>
            </TouchableOpacity>
          </View>

          <Text className={`text-sm font-bold mb-3 tracking-tight ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
            Call Overview
          </Text>

          <View className="mb-3">
            <View className="flex-row gap-2.5 mb-2">
              <View style={{ flex: 1 }} className={cardCls}>
                <Text className={valCls}>{stats?.totalCalls || 0}</Text>
                <Text className={lblCls}>Total Calls</Text>
              </View>
              <View style={{ flex: 1 }} className={cardCls}>
                <Text className={valCls}>{stats?.connectedCalls || 0}</Text>
                <Text className={lblCls}>Connected Calls</Text>
              </View>
            </View>
            <View className="flex-row gap-2.5 mb-2">
              <View style={{ flex: 1 }} className={cardCls}>
                <Text className={valCls}>{formatDuration(stats?.totalCallTime)}</Text>
                <Text className={lblCls}>Total Call Time</Text>
              </View>
              <View style={{ flex: 1 }} className={cardCls}>
                <Text className={valCls}>{stats?.unconnectedCalls || 0}</Text>
                <Text className={lblCls}>Unconnected Calls</Text>
              </View>
            </View>
            <View className="flex-row gap-2.5">
              <View style={{ flex: 1 }} className={cardCls}>
                <Text className={valCls}>{formatDuration(stats?.avgCallDuration)}</Text>
                <Text className={lblCls}>Avg. Call Duration</Text>
              </View>
              <View style={{ flex: 1 }} className={cardCls}>
                <Text className={valCls}>{formatEarliestTime(stats?.firstCallTime)}</Text>
                <Text className={lblCls}>First Call Time</Text>
              </View>
            </View>
          </View>

          <Text className={`text-sm font-bold mb-2.5 tracking-tight ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
            Lead Status Overview
          </Text>

          <View>
            <View className="flex-row gap-2.5 mb-2">
              <View style={{ flex: 1 }} className={cardCls}>
                <Text className={valCls}>{stats?.leadStats?.followUps || 0}</Text>
                <Text className={lblCls}>Follow Ups</Text>
              </View>
              <View style={{ flex: 1 }} className={cardCls}>
                <Text className={valCls}>{stats?.leadStats?.interested || 0}</Text>
                <Text className={lblCls}>Interested Leads</Text>
              </View>
            </View>
            <View className="flex-row gap-2.5 mb-2">
              <View style={{ flex: 1 }} className={cardCls}>
                <Text className={valCls}>{stats?.leadStats?.callbackLeads || 0}</Text>
                <Text className={lblCls}>Callback Requests</Text>
              </View>
              <View style={{ flex: 1 }} className={cardCls}>
                <Text className={valCls}>{stats?.leadStats?.notConnectedLeads || 0}</Text>
                <Text className={lblCls}>Not Connected (Leads)</Text>
              </View>
            </View>
            <View className="flex-row gap-2.5">
              <View style={{ flex: 1 }} className={cardCls}>
                <Text className={valCls}>{stats?.leadStats?.closed || 0}</Text>
                <Text className={lblCls}>Closed Leads</Text>
              </View>
              <View style={{ flex: 1 }} className={cardCls}>
                <Text className={valCls}>{stats?.leadStats?.conversionRate || 0}%</Text>
                <Text className={lblCls}>Conversion Rate</Text>
              </View>
            </View>
          </View>
        </ScrollView>
      )}

      <Modal visible={filterModalVisible} transparent animationType="fade" onRequestClose={() => setFilterModalVisible(false)}>
        <TouchableWithoutFeedback onPress={() => setFilterModalVisible(false)}>
          <View className="flex-1 bg-slate-800/45 justify-end">
            <View className={`rounded-t-3xl p-6 pb-10 ${isDark ? 'bg-slate-800 border-t border-slate-700' : 'bg-white'}`}>
              <Text className={`text-lg font-bold mb-5 ${isDark ? 'text-white' : 'text-slate-800'}`}>Select Date Range</Text>
              {DATE_FILTERS.map(f => (
                <TouchableOpacity
                  key={f.value}
                  onPress={() => handleSelectFilter(f.value)}
                  className={`py-4 border-b flex-row justify-between items-center ${isDark ? 'border-slate-700' : 'border-slate-100'}`}
                >
                  <Text className={`text-sm ${selectedFilter === f.value ? (isDark ? 'font-bold text-white' : 'font-bold text-slate-800') : (isDark ? 'font-semibold text-slate-300' : 'font-semibold text-slate-600')}`}>
                    {f.label}
                  </Text>
                  {selectedFilter === f.value && <Check size={18} color="#FB7185" />}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}
