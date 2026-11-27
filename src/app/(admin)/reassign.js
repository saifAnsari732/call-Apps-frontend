import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { Image } from 'expo-image';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { Calendar, UserCheck, ArrowRight, CheckSquare, Square, Users } from 'lucide-react-native';
import SimpleCalendarModal from '../../components/SimpleCalendarModal';
import ScreenHeader from '../../components/ScreenHeader';
import OfflineBanner from '../../components/OfflineBanner';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';

export default function BulkReassign() {
  const queryClient = useQueryClient();
  const { theme } = useThemeStore();
  const { token } = useAuthStore();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState('By Date'); // 'By Date', 'Caller Transfer'
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [customDate, setCustomDate] = useState('');

  // Tab 1 state
  const [selectedLeads, setSelectedLeads] = useState([]);
  const [targetCallerTab1, setTargetCallerTab1] = useState('');

  // Tab 2 state
  const [fromCaller, setFromCaller] = useState('');
  const [toCaller, setToCaller] = useState('');

  const isAdminOrTL = user?.role === 'admin' || user?.role === 'team_leader' || user?.role === 'manager';

  const { data: callersData, isLoading: callersLoading } = useQuery({
    queryKey: ['adminTelecallersList'],
    enabled: !!token && isAdminOrTL,
    queryFn: async () => {
      const response = await api.get('/telecallers');
      return response.data;
    },
    staleTime: 2 * 60 * 1000
  });
  const telecallers = callersData?.telecallers || [];

  const { data: leadsData, isLoading: leadsLoading } = useQuery({
    queryKey: ['reassignLeadsList', customDate],
    enabled: !!token && isAdminOrTL,
    queryFn: async () => {
      const response = await api.get('/leads', {
        params: customDate ? { startDate: customDate, endDate: customDate } : {}
      });
      return response.data;
    },
    staleTime: 60 * 1000
  });
  const leads = leadsData?.leads || [];

  const assignMutation = useMutation({
    mutationFn: (data) => api.patch('/leads/bulk-assign', data),
    onSuccess: (res) => {
      Alert.alert('Success', res?.data?.message || 'Leads assigned successfully!');
      setSelectedLeads([]);
      setTargetCallerTab1('');
      queryClient.invalidateQueries({ queryKey: ['reassignLeadsList'] });
      queryClient.invalidateQueries({ queryKey: ['adminLeadsList'] });
      queryClient.invalidateQueries({ queryKey: ['adminTelecallersList'] });
    },
    onError: (error) => Alert.alert('Error', error.response?.data?.error || 'Failed to assign leads')
  });

  const transferMutation = useMutation({
    mutationFn: (data) => api.patch('/leads/transfer-caller', data),
    onSuccess: (res) => {
      Alert.alert('Success', res?.data?.message || 'Leads transferred successfully!');
      setFromCaller('');
      setToCaller('');
      queryClient.invalidateQueries({ queryKey: ['adminTelecallersList'] });
      queryClient.invalidateQueries({ queryKey: ['adminLeadsList'] });
    },
    onError: (error) => Alert.alert('Error', error.response?.data?.error || 'Failed to transfer leads')
  });

  const handleBulkAssign = () => {
    if (selectedLeads.length === 0) return Alert.alert('Wait', 'Please select at least 1 lead.');
    if (!targetCallerTab1) return Alert.alert('Wait', 'Please select a telecaller to assign to.');
    assignMutation.mutate({ leadIds: selectedLeads, callerId: targetCallerTab1 });
  };

  const handleTransfer = () => {
    if (!fromCaller || !toCaller) return Alert.alert('Wait', 'Please select both Source and Destination callers.');
    if (fromCaller === toCaller) return Alert.alert('Wait', 'Source and Destination cannot be the same.');

    Alert.alert(
      'Confirm Transfer',
      'Are you sure you want to transfer ALL leads from the selected caller to the new caller?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Transfer All',
          style: 'destructive',
          onPress: () => transferMutation.mutate({ fromCallerId: fromCaller, toCallerId: toCaller })
        }
      ]
    );
  };

  const toggleLeadSelect = (id) => {
    setSelectedLeads(prev => prev.includes(id) ? prev.filter(l => l !== id) : [...prev, id]);
  };

  return (
    <View style={{ flex: 1 }} className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
      <OfflineBanner />

      <ScreenHeader
        title="Bulk Reassign"
        subtitle="Reassign leads by date or transfer portfolio"
        showBack={true}
        isDark={isDark}
      >
        <View className={`flex-row rounded-xl p-1 mt-3.5 ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
          {['By Date', 'Caller Transfer'].map(tab => {
            const active = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                className={`flex-1 py-2.5 rounded-lg items-center ${active ? 'bg-rose-400 shadow-xs' : 'bg-transparent'}`}
                onPress={() => setActiveTab(tab)}
              >
                <Text className={`text-xs font-bold ${active ? 'text-white' : isDark ? 'text-slate-300' : 'text-slate-600'}`}>{tab}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScreenHeader>

      <ScrollView className="flex-1 p-4" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 110 }}>
        {activeTab === 'By Date' && (
          <View>
            <View className="flex-row items-center justify-between mb-2">
              <Text className={`text-xs uppercase tracking-wider font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>1. Select Date (Optional)</Text>
              {customDate ? (
                <TouchableOpacity onPress={() => setCustomDate('')} className="bg-slate-200 px-2.5 py-1 rounded-lg">
                  <Text className="text-[11px] font-bold text-slate-700">Clear Date (Show All)</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={() => setCalendarVisible(true)}
              className={`flex-row items-center border p-4 rounded-2xl mb-5 shadow-xs ${
                isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200'
              }`}
            >
              <Calendar size={18} color={isDark ? '#CBD5E1' : '#64748B'} />
              <Text className={`ml-3 font-bold text-sm ${isDark ? 'text-white' : 'text-slate-800'}`}>
                {customDate ? customDate : 'All Dates (Tap to filter by date)'}
              </Text>
            </TouchableOpacity>

            <View>
              <View className="flex-row justify-between items-center mb-3">
                <Text className={`text-xs uppercase tracking-wider font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                  2. Select Leads ({leads.length} found)
                </Text>

                {leads.length > 0 && (
                  <View className="flex-row gap-1.5">
                    <TouchableOpacity onPress={() => setSelectedLeads(leads.slice(0, 10).map(l => l._id || l.id))} className="bg-slate-200 px-2.5 py-1 rounded-lg">
                      <Text className="text-xs font-bold text-slate-700">10</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setSelectedLeads(leads.slice(0, 20).map(l => l._id || l.id))} className="bg-slate-200 px-2.5 py-1 rounded-lg">
                      <Text className="text-xs font-bold text-slate-700">20</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setSelectedLeads(leads.map(l => l._id || l.id))} className="bg-rose-400 px-2.5 py-1 rounded-lg">
                      <Text className="text-xs font-bold text-white">All</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {leadsLoading ? (
                <ActivityIndicator size="large" color="#FB7185" className="my-6" />
              ) : leads.length === 0 ? (
                <View className={`p-6 rounded-2xl items-center mb-5 border border-dashed ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-100 border-slate-200'}`}>
                  <Text className={`font-bold text-xs ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>No leads found on this date.</Text>
                </View>
              ) : (
                <View className={`border rounded-2xl mb-5 max-h-[280px] overflow-hidden ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200'}`}>
                  <ScrollView nestedScrollEnabled className="p-2">
                    {leads.map(lead => {
                      const lId = lead._id || lead.id;
                      return (
                        <TouchableOpacity
                          key={lId}
                          onPress={() => toggleLeadSelect(lId)}
                          className={`flex-row items-center p-3 border-b ${isDark ? 'border-slate-600' : 'border-slate-100'}`}
                        >
                          {selectedLeads.includes(lId) ? (
                            <CheckSquare size={18} color="#FB7185" />
                          ) : (
                            <Square size={18} color="#CBD5E1" />
                          )}
                          <View className="ml-3 flex-1">
                            <Text className={`font-bold text-sm ${isDark ? 'text-white' : 'text-slate-800'}`} numberOfLines={1}>{lead.name}</Text>
                            <Text className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>{lead.mobile} • {lead.status}</Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              <Text className={`text-xs uppercase tracking-wider mb-2 font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>3. Select Destination Caller</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-6">
                {telecallers.map(caller => {
                  const cId = caller._id || caller.id;
                  const selected = targetCallerTab1 === cId;
                  return (
                    <TouchableOpacity
                      key={cId}
                      onPress={() => setTargetCallerTab1(cId)}
                      className={`mr-3 p-3.5 rounded-2xl border min-w-[148px] ${
                        selected
                          ? 'bg-rose-50/70 border-rose-400'
                          : isDark
                            ? 'bg-slate-700 border-slate-600'
                            : 'bg-white border-slate-200'
                      }`}
                    >
                      <View className="flex-row justify-between items-center mb-2">
                        <Image
                          source={require('../../../assets/images/avatar-telecaller.png')}
                          style={{ width: 30, height: 30, borderRadius: 15 }}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                        />
                        {selected && <UserCheck size={16} color="#FB7185" />}
                      </View>
                      <Text className={`font-bold text-sm ${selected ? 'text-slate-800' : isDark ? 'text-white' : 'text-slate-700'}`}>{caller.name}</Text>
                      <Text className={`text-xs mt-0.5 ${selected ? 'text-slate-600' : isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                        {caller.assigned_leads_count} Leads
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <TouchableOpacity
                onPress={handleBulkAssign}
                disabled={assignMutation.isPending || selectedLeads.length === 0 || !targetCallerTab1}
                className={`py-4 rounded-xl items-center ${(assignMutation.isPending || selectedLeads.length === 0 || !targetCallerTab1) ? 'bg-slate-300' : 'bg-rose-400 active:bg-rose-500 shadow-sm shadow-rose-200/60'}`}
              >
                {assignMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text className="text-white font-bold text-sm">ASSIGN {selectedLeads.length} LEADS</Text>}
              </TouchableOpacity>
            </View>
          </View>
        )}

        {activeTab === 'Caller Transfer' && (
          <View>
            <View className={`p-4 rounded-2xl border mb-5 flex-row ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200'}`}>
              <Users size={18} color={isDark ? '#CBD5E1' : '#64748B'} className="mt-0.5" />
              <Text className={`ml-3 leading-5 flex-1 text-xs font-medium ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>
                Transfer all leads from one telecaller to another instantly when shifting workloads.
              </Text>
            </View>

            {callersLoading ? (
              <ActivityIndicator size="large" color="#FB7185" className="my-8" />
            ) : (
              <>
                <Text className={`text-xs uppercase tracking-wider mb-2 font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>From (Source Caller)</Text>
                <View className={`rounded-2xl border mb-4 overflow-hidden ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200'}`}>
                  {telecallers.map(caller => {
                    const cId = caller._id || caller.id;
                    return (
                    <TouchableOpacity
                      key={`from-${cId}`}
                      onPress={() => setFromCaller(cId)}
                      className={`p-3.5 border-b flex-row justify-between items-center ${isDark ? 'border-slate-600' : 'border-slate-100'}`}
                    >
                      <View className="flex-row items-center">
                        <Image
                          source={require('../../../assets/images/avatar-telecaller.png')}
                          style={{ width: 32, height: 32, borderRadius: 16, marginRight: 10 }}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                        />
                        <View>
                          <Text className={`font-bold text-sm ${isDark ? 'text-white' : 'text-slate-800'}`}>{caller.name}</Text>
                          <Text className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>{caller.assigned_leads_count || 0} Total Leads</Text>
                        </View>
                      </View>
                      <View className={`w-5 h-5 rounded-full border-2 justify-center items-center ${fromCaller === cId ? 'border-rose-400' : 'border-slate-300'}`}>
                        {fromCaller === cId && <View className="w-2.5 h-2.5 bg-rose-400 rounded-full" />}
                      </View>
                    </TouchableOpacity>
                    );
                  })}
                </View>

                <View className="items-center mb-4">
                  <View className={`w-9 h-9 rounded-full justify-center items-center border ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-100 border-slate-200'}`}>
                    <ArrowRight size={18} color={isDark ? '#E2E8F0' : '#64748B'} style={{ transform: [{ rotate: '90deg' }] }} />
                  </View>
                </View>

                <Text className={`text-xs uppercase tracking-wider mb-2 font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>To (Destination Caller)</Text>
                <View className={`rounded-2xl border mb-6 overflow-hidden ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200'}`}>
                  {telecallers.map(caller => {
                    const cId = caller._id || caller.id;
                    return (
                    <TouchableOpacity
                      key={`to-${cId}`}
                      onPress={() => setToCaller(cId)}
                      className={`p-3.5 border-b flex-row justify-between items-center ${isDark ? 'border-slate-600' : 'border-slate-100'}`}
                    >
                      <View className="flex-row items-center">
                        <Image
                          source={require('../../../assets/images/avatar-telecaller.png')}
                          style={{ width: 32, height: 32, borderRadius: 16, marginRight: 10 }}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                        />
                        <View>
                          <Text className={`font-bold text-sm ${isDark ? 'text-white' : 'text-slate-800'}`}>{caller.name}</Text>
                          <Text className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>{caller.assigned_leads_count || 0} Total Leads</Text>
                        </View>
                      </View>
                      <View className={`w-5 h-5 rounded-full border-2 justify-center items-center ${toCaller === cId ? 'border-rose-400' : 'border-slate-300'}`}>
                        {toCaller === cId && <View className="w-2.5 h-2.5 bg-rose-400 rounded-full" />}
                      </View>
                    </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  onPress={handleTransfer}
                  disabled={transferMutation.isPending || !fromCaller || !toCaller}
                  className={`py-4 rounded-xl items-center ${(transferMutation.isPending || !fromCaller || !toCaller) ? 'bg-slate-300' : 'bg-rose-400 active:bg-rose-500 shadow-sm shadow-rose-200/60'}`}
                >
                  {transferMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text className="text-white font-bold text-sm tracking-wide">TRANSFER ALL LEADS</Text>}
                </TouchableOpacity>
              </>
            )}
          </View>
        )}
      </ScrollView>

      <SimpleCalendarModal
        visible={calendarVisible}
        onClose={() => setCalendarVisible(false)}
        onSelect={(date) => {
          setCustomDate(date);
          setCalendarVisible(false);
        }}
        isDark={isDark}
        title="Select Date"
      />
    </View>
  );
}
