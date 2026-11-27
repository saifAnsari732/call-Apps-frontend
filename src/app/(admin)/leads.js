import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Modal, Alert, ActivityIndicator, FlatList, Linking } from 'react-native';
import { Image } from 'expo-image';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { Plus, Filter, CheckSquare, Square, UserCheck, Search, Phone, User, Calendar, X, ArrowRight, RotateCcw } from 'lucide-react-native';
import OfflineBanner from '../../components/OfflineBanner';
import ScreenHeader from '../../components/ScreenHeader';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';

const getStatusBorder = (status) => {
  const s = (status || '').toLowerCase();
  if (s === 'new' || s === 'fresh' || s === 'fresh lead') return 'bg-slate-400';
  if (s.includes('follow')) return 'bg-rose-300';
  if (s.includes('callback')) return 'bg-rose-400';
  if (s === 'closed' || s === 'converted') return 'bg-slate-600';
  return 'bg-slate-300';
};

const getStatusLabel = (status) => {
  const s = (status || '').toLowerCase();
  if (s === 'new') return 'Fresh';
  if (s === 'follow_up') return 'Follow Up';
  if (s === 'callback') return 'Callback';
  if (s === 'converted' || s === 'closed') return 'Closed';
  return status || 'Fresh';
};

const LeadCard = React.memo(({ item, isSelected, multiSelectMode, isDark, onToggleSelect, onOpenLead, onQuickCall }) => {
  const borderIndicator = getStatusBorder(item.status);
  const statusLabel = getStatusLabel(item.status);
  const dateStr = item.createdAt || item.created_at
    ? new Date(item.createdAt || item.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'N/A';

  return (
    <View
      className={`rounded-2xl mb-3.5 border shadow-xs overflow-hidden relative ${
        isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'
      }`}
    >
      <View className={`absolute left-0 top-5 bottom-5 w-1.5 rounded-r-full ${borderIndicator}`} />

      <View className="p-4 pl-5">
        <View className="flex-row justify-between items-start mb-3">
          <View className="flex-row items-center flex-1 pr-2">
            <Image
              source={require('../../../assets/images/avatar-customer.png')}
              style={{ width: 42, height: 42, borderRadius: 21, marginRight: 10, borderWidth: 1.5, borderColor: isDark ? '#64748B' : '#CBD5E1' }}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
            <View className="flex-1">
              <Text className={`text-[15px] font-bold ${isDark ? 'text-white' : 'text-slate-800'}`} numberOfLines={1}>
                {item.business_name || item.name || 'Unknown Business'}
              </Text>
              <Text className={`text-xs mt-0.5 font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                {item.lead_id ? `${item.lead_id} • ` : ''}+91 {item.mobile || 'N/A'}
              </Text>
              {item.tags && item.tags.length > 0 && (
                <View className="flex-row flex-wrap gap-1.5 mt-1.5">
                  {item.tags.slice(0, 3).map((t, idx) => (
                    <View
                      key={idx}
                      className={`px-2 py-0.5 rounded-md border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}
                    >
                      <Text className={`text-[9px] font-semibold uppercase tracking-wider ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{t}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
          <View className={`border px-2.5 py-1 rounded-full ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
            <Text className={`text-[10px] font-bold ${isDark ? 'text-white' : 'text-slate-700'}`}>{statusLabel}</Text>
          </View>
        </View>

        <View className={`flex-row justify-between items-center border-t pt-3 pb-3 ${isDark ? 'border-slate-600' : 'border-slate-100'}`}>
          <View className="flex-1 pr-2">
            <Text className={`text-[10px] font-semibold uppercase tracking-wider mb-1 ${isDark ? 'text-slate-300' : 'text-slate-400'}`}>Assigned To</Text>
            <View className="flex-row items-center">
              <User size={12} color={isDark ? '#CBD5E1' : '#64748B'} />
              <Text className={`text-xs font-bold ml-1.5 ${isDark ? 'text-white' : 'text-slate-800'}`} numberOfLines={1}>
                {item.assigned_to?.name || 'Unassigned'}
              </Text>
            </View>
          </View>
          <View className="flex-1">
            <Text className={`text-[10px] font-semibold uppercase tracking-wider mb-1 ${isDark ? 'text-slate-300' : 'text-slate-400'}`}>Created On</Text>
            <View className="flex-row items-center">
              <Calendar size={12} color={isDark ? '#CBD5E1' : '#64748B'} />
              <Text className={`text-xs font-medium ml-1.5 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{dateStr}</Text>
            </View>
          </View>
        </View>

        <View className={`flex-row justify-between items-center border-t pt-3 ${isDark ? 'border-slate-600' : 'border-slate-100'}`}>
          <View className="flex-row gap-2">
            <TouchableOpacity
              onPress={() => onQuickCall(item.mobile)}
              className={`w-10 h-10 rounded-xl border justify-center items-center ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-50 border-slate-200'}`}
            >
              <Phone size={16} color={isDark ? '#E2E8F0' : '#475569'} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            className="bg-rose-400 active:bg-rose-500 px-5 py-2.5 rounded-xl flex-row items-center shadow-xs shadow-rose-200/60"
            onPress={() => onOpenLead(item._id || item.id)}
          >
            <Text className="text-white font-semibold text-xs mr-1.5">View Details</Text>
            <ArrowRight size={14} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {multiSelectMode && (
        <TouchableOpacity
          className="absolute inset-0 bg-transparent justify-center items-end pr-4"
          onPress={() => onToggleSelect(item.id || item._id)}
        >
          <View className={`w-6 h-6 rounded-md border-2 justify-center items-center ${isSelected ? 'bg-rose-400 border-rose-400' : 'border-slate-300 bg-white'}`}>
            {isSelected && <CheckSquare size={14} color="#FFFFFF" />}
          </View>
        </TouchableOpacity>
      )}
    </View>
  );
});

export default function AdminLeads() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const localParams = useLocalSearchParams();

  const { theme } = useThemeStore();
  const { user, token } = useAuthStore();
  const isDark = theme === 'dark';
  const isTeamLeader = user?.role === 'team_leader' || user?.role === 'manager';

  const [activeTab, setActiveTab] = useState('All'); // 'All', 'Fresh', 'Follow Up', 'Callback'
  const [searchQuery, setSearchQuery] = useState('');
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedLeads, setSelectedLeads] = useState([]);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState('');
  const [businessFilter, setBusinessFilter] = useState(localParams.business_type || '');
  const [statusParam, setStatusParam] = useState(localParams.status || '');

  // Create Lead Modal state
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [newLead, setNewLead] = useState({
    name: '',
    mobile: '',
    city: '',
    business_type: 'Distributor',
    product_interest: 'Mustard Oil (15L Tin)'
  });

  const isAdminOrTL = user?.role === 'admin' || user?.role === 'team_leader' || user?.role === 'manager';

  const { data: leadsData, isLoading: leadsLoading, refetch: refetchLeads } = useQuery({
    queryKey: ['adminLeadsList', activeTab, statusParam, businessFilter, priorityFilter],
    enabled: !!token && isAdminOrTL,
    queryFn: async () => {
      let statusFilter = statusParam || '';
      if (activeTab === 'Fresh') statusFilter = 'New';
      if (activeTab === 'Follow Up') statusFilter = 'Follow Up';
      if (activeTab === 'Callback') statusFilter = 'Callback';

      const response = await api.get('/leads', {
        params: {
          status: statusFilter || undefined,
          business_type: businessFilter || undefined,
          priority: priorityFilter || undefined
        }
      });
      return response.data;
    },
    staleTime: 2 * 60 * 1000,
    placeholderData: (prev) => prev
  });

  const createLeadMutation = useMutation({
    mutationFn: (payload) => api.post('/leads', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminLeadsList'] });
      queryClient.invalidateQueries({ queryKey: ['adminDashboardStats'] });
      setAddModalVisible(false);
      setNewLead({ name: '', mobile: '', city: '', business_type: 'Distributor', product_interest: 'Mustard Oil (15L Tin)' });
      Alert.alert('Lead Created', 'Lead added to pipeline successfully.');
    },
    onError: (err) => {
      Alert.alert('Error', err.response?.data?.error || 'Failed to add lead.');
    }
  });

  const displayLeads = leadsData?.leads || [];

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return displayLeads;
    return displayLeads.filter(l =>
      (l.name || '').toLowerCase().includes(q) ||
      (l.mobile || '').includes(q) ||
      (l.city || '').toLowerCase().includes(q) ||
      (l.lead_id || '').toLowerCase().includes(q)
    );
  }, [displayLeads, searchQuery]);

  const toggleSelect = useCallback((id) => {
    setSelectedLeads(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }, []);

  const handleOpenLead = useCallback((leadId) => {
    router.push(`/lead/${leadId}`);
  }, [router]);

  const handleQuickCall = useCallback((mobile) => {
    const clean = String(mobile || '').replace(/\D/g, '').slice(-10);
    if (clean) Linking.openURL(`tel:${clean}`).catch(() => {});
  }, []);

  const hasActiveFilter = Boolean(statusParam || businessFilter || priorityFilter);

  return (
    <View style={{ flex: 1 }} className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
      <OfflineBanner />

      <ScreenHeader
        title="Manage Leads"
        subtitle="Pipeline tracking & distribution"
        badge={isTeamLeader ? 'TEAM' : `${filteredLeads.length} LEADS`}
        isDark={isDark}
        rightActions={
          <TouchableOpacity
            onPress={() => router.push('/(admin)/reassign')}
            className="flex-row items-center bg-rose-400 active:bg-rose-500 px-3.5 py-2.5 rounded-xl shadow-xs shadow-rose-200/60"
          >
            <UserCheck size={15} color="#FFFFFF" />
            <Text className="text-white font-semibold ml-1.5 text-xs">Reassign</Text>
          </TouchableOpacity>
        }
      >
        <View className="flex-row items-center mt-3.5 gap-2">
          <View className={`flex-1 flex-row items-center border rounded-xl px-3.5 h-11 ${isDark ? 'bg-slate-800 border-slate-600' : 'bg-slate-50 border-slate-200'}`}>
            <Search size={16} color={isDark ? '#CBD5E1' : '#64748B'} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search name, mobile, city, ID..."
              placeholderTextColor="#94A3B8"
              className={`flex-1 ml-2 text-xs font-medium ${isDark ? 'text-white' : 'text-slate-800'}`}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={14} color="#94A3B8" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            onPress={() => setFilterModalVisible(true)}
            className={`w-11 h-11 rounded-xl border items-center justify-center ${
              hasActiveFilter
                ? 'bg-rose-400 border-rose-400'
                : isDark
                  ? 'bg-slate-600 border-slate-500'
                  : 'bg-white border-slate-200'
            }`}
          >
            <Filter size={17} color={hasActiveFilter ? '#FFFFFF' : isDark ? '#E2E8F0' : '#475569'} />
          </TouchableOpacity>
        </View>
      </ScreenHeader>

      {hasActiveFilter && (
        <View className="px-4 pt-3 flex-row items-center justify-between">
          <Text className={`text-xs font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            Filtered: {[statusParam, businessFilter, priorityFilter].filter(Boolean).join(' • ')}
          </Text>
          <TouchableOpacity
            onPress={() => { setStatusParam(''); setBusinessFilter(''); setPriorityFilter(''); setActiveTab('All'); }}
            className="flex-row items-center bg-slate-200 px-2.5 py-1 rounded-lg"
          >
            <RotateCcw size={11} color="#475569" />
            <Text className="text-[11px] font-semibold text-slate-700 ml-1">Reset</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Status Filter Pills */}
      <View className="px-4 pt-3 pb-2">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2">
            {['All', 'Fresh', 'Follow Up', 'Callback'].map(tab => {
              const active = activeTab === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  onPress={() => {
                    setActiveTab(tab);
                    if (tab !== 'All') setStatusParam('');
                  }}
                  className={`px-4 py-2 rounded-full border ${
                    active
                      ? 'bg-rose-400 border-rose-400'
                      : isDark
                        ? 'bg-slate-700 border-slate-600'
                        : 'bg-white border-slate-200'
                  }`}
                >
                  <Text className={`text-xs font-semibold ${active ? 'text-white' : isDark ? 'text-slate-200' : 'text-slate-600'}`}>{tab}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>

      {/* Multi-select Toggle */}
      <View className="px-4 pb-2 flex-row items-center justify-between">
        <TouchableOpacity
          className="flex-row items-center py-1"
          onPress={() => {
            setMultiSelectMode(!multiSelectMode);
            if (multiSelectMode) setSelectedLeads([]);
          }}
        >
          {multiSelectMode ? <CheckSquare size={17} color="#FB7185" /> : <Square size={17} color="#64748B" />}
          <Text className={`font-medium ml-2 text-xs ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>
            Multi-select ({selectedLeads.length})
          </Text>
        </TouchableOpacity>

        {multiSelectMode && (
          <View className="flex-row gap-1.5">
            <TouchableOpacity
              onPress={() => setSelectedLeads(filteredLeads.slice(0, 10).map(l => l.id || l._id))}
              className="bg-slate-200 px-2.5 py-1 rounded-lg"
            >
              <Text className="text-[11px] font-bold text-slate-700">10</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setSelectedLeads(filteredLeads.map(l => l.id || l._id))}
              className="bg-rose-400 px-2.5 py-1 rounded-lg"
            >
              <Text className="text-[11px] font-bold text-white">All</Text>
            </TouchableOpacity>
            {selectedLeads.length > 0 && (
              <TouchableOpacity
                onPress={() => setSelectedLeads([])}
                className="bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg"
              >
                <Text className="text-[11px] font-bold text-slate-700">Clear</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      <FlatList
        style={{ flex: 1 }}
        data={filteredLeads}
        keyExtractor={(item, index) => (item.id || item._id || index).toString()}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        renderItem={({ item }) => (
          <LeadCard
            item={item}
            isSelected={selectedLeads.includes(item.id || item._id)}
            multiSelectMode={multiSelectMode}
            isDark={isDark}
            onToggleSelect={toggleSelect}
            onOpenLead={handleOpenLead}
            onQuickCall={handleQuickCall}
          />
        )}
        ListEmptyComponent={
          !leadsLoading ? (
            <View className="py-16 items-center justify-center">
              <Image
                source={require('../../../assets/images/empty-leads.png')}
                style={{ width: 130, height: 130, marginBottom: 12 }}
                contentFit="contain"
                cachePolicy="memory-disk"
              />
              <Text className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-800'}`}>No Leads Found</Text>
              <Text className={`text-xs mt-1 text-center ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                Try clearing search or switching status filters.
              </Text>
            </View>
          ) : (
            <View className="py-16 items-center justify-center">
              <ActivityIndicator size="large" color="#FB7185" />
            </View>
          )
        }
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 110 }}
        showsVerticalScrollIndicator={false}
        refreshing={leadsLoading}
        onRefresh={() => refetchLeads()}
        ListFooterComponent={
          filteredLeads.length > 0 ? (
            <Text className={`text-center text-xs font-medium py-3 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
              Showing {filteredLeads.length} of {displayLeads.length} leads
            </Text>
          ) : null
        }
      />

      <TouchableOpacity
        onPress={() => setAddModalVisible(true)}
        className="absolute bottom-6 right-5 w-14 h-14 bg-rose-400 active:bg-rose-500 rounded-full justify-center items-center shadow-lg shadow-rose-200/70 z-50 border-2 border-white"
      >
        <Plus size={26} color="#FFFFFF" />
      </TouchableOpacity>

      <Modal visible={filterModalVisible} transparent animationType="slide" onRequestClose={() => setFilterModalVisible(false)}>
        <View className="flex-1 justify-end bg-slate-800/45">
          <View className={`rounded-t-3xl p-6 ${isDark ? 'bg-slate-800 border-t border-slate-700' : 'bg-white'}`}>
            <View className="flex-row justify-between items-center mb-5">
              <Text className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>Filter Leads</Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)} className={`p-2 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-100'}`}>
                <X size={18} color={isDark ? '#E2E8F0' : '#475569'} />
              </TouchableOpacity>
            </View>

            <Text className={`text-xs font-bold uppercase mb-2 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Priority</Text>
            <View className="flex-row flex-wrap gap-2 mb-4">
              {['', 'Hot', 'Warm', 'Cold'].map((p) => (
                <TouchableOpacity
                  key={p || 'any'}
                  onPress={() => setPriorityFilter(p)}
                  className={`px-3.5 py-2 rounded-xl border ${
                    priorityFilter === p ? 'bg-rose-400 border-rose-400' : isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <Text className={`text-xs font-semibold ${priorityFilter === p ? 'text-white' : isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                    {p || 'All Priorities'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text className={`text-xs font-bold uppercase mb-2 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Business Type</Text>
            <View className="flex-row flex-wrap gap-2 mb-6">
              {['', 'Distributor', 'Trader', 'Agriculture / Farmer'].map((b) => (
                <TouchableOpacity
                  key={b || 'all'}
                  onPress={() => setBusinessFilter(b)}
                  className={`px-3.5 py-2 rounded-xl border ${
                    businessFilter === b ? 'bg-rose-400 border-rose-400' : isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <Text className={`text-xs font-semibold ${businessFilter === b ? 'text-white' : isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                    {b || 'All Types'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              onPress={() => setFilterModalVisible(false)}
              className="bg-rose-400 active:bg-rose-500 py-3.5 rounded-xl items-center"
            >
              <Text className="text-white font-bold text-sm">Apply Filters</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={addModalVisible} transparent animationType="slide" onRequestClose={() => setAddModalVisible(false)}>
        <View className="flex-1 justify-end bg-slate-800/45">
          <View className={`rounded-t-3xl p-6 max-h-[85%] ${isDark ? 'bg-slate-800 border-t border-slate-700' : 'bg-white'}`}>
            <View className="flex-row justify-between items-center mb-4">
              <Text className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>Add New Lead</Text>
              <TouchableOpacity onPress={() => setAddModalVisible(false)} className={`p-2 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-100'}`}>
                <X size={18} color={isDark ? '#E2E8F0' : '#475569'} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                { key: 'name', label: 'Lead / Business Name *', placeholder: 'e.g. Rajesh Traders' },
                { key: 'mobile', label: 'Mobile Number (10 digits) *', placeholder: 'e.g. 9876543210' },
                { key: 'city', label: 'City', placeholder: 'e.g. Indore' },
                { key: 'business_type', label: 'Business Type', placeholder: 'Distributor / Trader' },
                { key: 'product_interest', label: 'Product Interest', placeholder: 'Mustard Oil (15L Tin)' }
              ].map((f) => (
                <View key={f.key} className="mb-3.5">
                  <Text className={`text-xs font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{f.label}</Text>
                  <TextInput
                    value={newLead[f.key]}
                    onChangeText={(val) => setNewLead({ ...newLead, [f.key]: val })}
                    placeholder={f.placeholder}
                    placeholderTextColor="#94A3B8"
                    keyboardType={f.key === 'mobile' ? 'numeric' : 'default'}
                    className={`border rounded-xl px-3.5 py-2.5 text-sm ${
                      isDark ? 'bg-slate-700 border-slate-600 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}
                  />
                </View>
              ))}

              <TouchableOpacity
                onPress={() => {
                  if (!newLead.name.trim() || !newLead.mobile.trim()) {
                    return Alert.alert('Required', 'Name and Mobile are required.');
                  }
                  createLeadMutation.mutate(newLead);
                }}
                disabled={createLeadMutation.isPending}
                className="bg-rose-400 active:bg-rose-500 py-3.5 rounded-xl items-center mt-2 mb-6"
              >
                {createLeadMutation.isPending ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="text-white font-bold text-sm">Create &amp; Auto-Assign Lead</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
