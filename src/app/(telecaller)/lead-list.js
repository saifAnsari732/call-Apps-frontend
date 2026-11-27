import React, { useState, useMemo, useCallback } from 'react';
import { View, Text, FlatList, TextInput, TouchableOpacity, ActivityIndicator, RefreshControl, Linking, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import { Search, MapPin, ChevronRight, ChevronDown, ChevronUp, Phone, MessageCircle, X, Star, Zap, Flame, Award } from 'lucide-react-native';
import OfflineBanner from '../../components/OfflineBanner';
import ScreenHeader from '../../components/ScreenHeader';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';

const getStatusBadge = (status) => {
  switch (status) {
    case 'New':
    case 'Fresh Lead':
      return { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-slate-700' };
    case 'Contacted':
      return { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-slate-700' };
    case 'Interested':
    case 'Qualified':
      return { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-slate-700' };
    case 'Follow Up':
    case 'Follow-up Required':
    case 'Callback':
      return { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-slate-700' };
    case 'Converted':
    case 'Closed':
      return { bg: 'bg-teal-50', border: 'border-teal-200', text: 'text-slate-700' };
    case 'Demo Scheduled':
      return { bg: 'bg-violet-50', border: 'border-violet-200', text: 'text-slate-700' };
    case 'Payment Pending':
      return { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-slate-700' };
    case 'Wrong Number':
    case 'Not Interested':
    case 'Lost':
    case 'Rejected':
      return { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-slate-700' };
    default:
      return { bg: 'bg-slate-100', border: 'border-slate-200', text: 'text-slate-700' };
  }
};

const TelecallerLeadCard = React.memo(({ item, isDark, onOpenLead, onCall, onWhatsApp }) => {
  const [expanded, setExpanded] = useState(false);
  const badge = getStatusBadge(item.status);
  const leadId = item.id || item._id;

  return (
    <View
      className={`rounded-2xl mb-2.5 border shadow-xs ${
        isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'
      }`}
    >
      {/* COMPACT COLLAPSED HEADER (Sleek ~54px height - tap to expand/collapse) */}
      <TouchableOpacity
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.7}
        className="p-3 flex-row items-center justify-between"
      >
        <View className="flex-row items-center flex-1 mr-2">
          <Image
            source={require('../../../assets/images/avatar-customer.png')}
            style={{ width: 36, height: 36, borderRadius: 18, marginRight: 10, borderWidth: 1, borderColor: isDark ? '#64748B' : '#E2E8F0', flexShrink: 0 }}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View className="flex-row items-center gap-1.5 flex-wrap">
              <Text className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-800'}`} numberOfLines={1}>
                {item.name || 'Unnamed Prospect'}
              </Text>
              {item.lead_id && (
                <View className={`border px-1 py-0.2 rounded ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                  <Text className={`text-[9px] font-mono font-bold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{item.lead_id}</Text>
                </View>
              )}
            </View>
            <Text className={`text-[11px] font-medium mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-500'}`} numberOfLines={1}>
              +91 {item.mobile} {item.city ? `• ${item.city}` : ''}
            </Text>
          </View>
        </View>

        <View className="flex-row items-center gap-2">
          <View className={`px-2 py-0.5 rounded-full border ${isDark ? 'bg-slate-600 border-slate-500' : `${badge.bg} ${badge.border}`}`}>
            <Text className={`text-[9px] font-bold uppercase ${isDark ? 'text-white' : badge.text}`}>
              {item.status || 'New'}
            </Text>
          </View>
          <View className={`w-7 h-7 rounded-full items-center justify-center ${isDark ? 'bg-slate-600' : 'bg-slate-100'}`}>
            {expanded ? (
              <ChevronUp size={15} color={isDark ? '#E2E8F0' : '#475569'} />
            ) : (
              <ChevronDown size={15} color={isDark ? '#E2E8F0' : '#475569'} />
            )}
          </View>
        </View>
      </TouchableOpacity>

      {/* EXPANDED CONTENT (Revealed on click) */}
      {expanded && (
        <View className={`px-3.5 pb-3.5 pt-1 border-t ${isDark ? 'border-slate-600' : 'border-slate-100'}`}>
          {/* Details Row: Location & Product Interest */}
          <View className="flex-row items-center justify-between py-2 border-b border-slate-100 mb-2.5">
            <View className="flex-row items-center flex-1 pr-2">
              <MapPin size={12} color={isDark ? '#CBD5E1' : '#64748B'} />
              <Text className={`text-xs font-medium ml-1.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`} numberOfLines={1}>
                {item.city ? `${item.city}${item.state ? `, ${item.state}` : ''}` : 'Location N/A'}
              </Text>
            </View>
            <Text className={`text-xs font-bold ${isDark ? 'text-slate-200' : 'text-slate-700'}`} numberOfLines={1}>
              {item.product_interest || item.business_type || 'General Inquiry'}
            </Text>
          </View>

          {item.alternate_mobile ? (
            <View className="flex-row items-center mb-2 px-1">
              <Text className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Alternate Mobile: <Text className="font-bold text-slate-700">+91 {item.alternate_mobile}</Text>
              </Text>
            </View>
          ) : null}

          {/* Action Buttons Row: Direct Call, WhatsApp & Open Details */}
          <View className="flex-row items-center gap-2 pt-1">
            <TouchableOpacity
              onPress={() => onCall(item.mobile)}
              activeOpacity={0.8}
              className="flex-1 bg-rose-400 active:bg-rose-500 py-2.5 rounded-xl flex-row items-center justify-center shadow-xs shadow-rose-200/60"
            >
              <Phone size={13} color="#ffffff" fill="#ffffff" />
              <Text className="text-white text-xs font-bold ml-1.5">Direct Call</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onWhatsApp(item)}
              activeOpacity={0.8}
              className="w-11 h-10 rounded-xl bg-[#25D366] active:bg-emerald-600 items-center justify-center shadow-xs"
            >
              <MessageCircle size={17} color="#ffffff" fill="#ffffff" />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => onOpenLead(leadId)}
              activeOpacity={0.8}
              className={`px-3 py-2.5 rounded-xl border flex-row items-center ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}
            >
              <Text className={`text-xs font-bold mr-1 ${isDark ? 'text-white' : 'text-slate-700'}`}>View</Text>
              <ChevronRight size={14} color={isDark ? '#E2E8F0' : '#475569'} />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
});

export default function TelecallerLeadList() {
  const router = useRouter();
  const { category, tag } = useLocalSearchParams();
  const { theme } = useThemeStore();
  const { token } = useAuthStore();
  const isDark = theme === 'dark';

  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL'); // 'ALL' | 'HOT' | 'UNCONTACTED' | 'INTERESTED' | 'CONVERTED'

  // Single fast cached query; search & filter run instantaneously at 0ms in memory
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['telecallerLeadsBase'],
    enabled: !!token,
    queryFn: async () => {
      const response = await api.get('/leads');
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

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');

    return (data?.leads || []).filter((lead) => {
      if (q) {
        const matched =
          (lead.name || '').toLowerCase().includes(q) ||
          (lead.mobile || '').toLowerCase().includes(q) ||
          (lead.alternate_mobile || '').toLowerCase().includes(q) ||
          (lead.city || '').toLowerCase().includes(q) ||
          (lead.lead_id || '').toLowerCase().includes(q) ||
          (digits.length >= 4 && ((lead.mobile || '').includes(digits) || (lead.alternate_mobile || '').includes(digits)));
        if (!matched) return false;
      }

      if (tag) {
        return lead.tags && lead.tags.includes(tag);
      }

      const st = lead.status || '';
      if (category === 'Uncontacted') {
        if (lead.call_attempts > 0 || ['Interested', 'Contacted', 'Follow Up', 'Converted', 'Closed'].includes(st)) return false;
      } else if (category === 'Connected') {
        if (lead.call_attempts === 0 || ['Not Connected', 'Call Not Connected', 'Wrong Number', 'Busy'].includes(st)) return false;
      } else if (category === 'Follow-up') {
        if (!['Follow Up', 'Follow-up Required', 'Callback', 'Callback Scheduled', 'Demo Scheduled'].includes(st)) return false;
      } else if (category === 'Not Connected') {
        if (!['Not Connected', 'Call Not Connected', 'Busy', 'Wrong Number', 'Switched off', 'No answer'].includes(st)) return false;
      } else if (category === 'Interested') {
        if (!['Interested', 'Qualified', 'Demo Scheduled', 'Demo/Meeting Scheduled', 'Payment Pending'].includes(st)) return false;
      } else if (category === 'Closed' || category === 'Converted') {
        if (!['Converted', 'Closed'].includes(st)) return false;
      } else if (category === 'Rejected' || category === 'Lost') {
        if (!['Rejected', 'Not Interested', 'Lost', 'Invalid Lead', 'Duplicate Lead', 'Duplicate'].includes(st)) return false;
      }

      if (activeFilter === 'HOT') {
        const p = (lead.priority || '').toLowerCase();
        return p.includes('hot') || p.includes('high') || p.includes('vip');
      }
      if (activeFilter === 'UNCONTACTED') {
        return (lead.call_attempts || 0) === 0 || ['New', 'Fresh Lead', 'Assigned'].includes(st);
      }
      if (activeFilter === 'INTERESTED') {
        return ['Interested', 'Qualified', 'Demo/Meeting Scheduled', 'Demo Scheduled', 'Payment Pending'].includes(st);
      }
      if (activeFilter === 'CONVERTED') {
        return ['Converted', 'Closed'].includes(st);
      }

      return true;
    });
  }, [data?.leads, searchQuery, category, tag, activeFilter]);

  const handleCall = useCallback((mobile) => {
    const clean = String(mobile || '').replace(/\D/g, '').slice(-10);
    if (clean) Linking.openURL(`tel:${clean}`).catch(() => {});
  }, []);

  const handleWhatsApp = useCallback(async (lead) => {
    let clean = String(lead.mobile || '').replace(/\D/g, '');
    if (!clean) return;
    if (clean.length === 10) clean = '91' + clean;
    const msg = encodeURIComponent(`Namaste ${lead.name || 'Sir'} ji, KisanConnect me inquiry karne ke liye dhanyawad (${lead.product_interest || 'Bulk Oil'}). Rate list share kar raha hoon.`);
    const nativeUrl = `whatsapp://send?phone=${clean}&text=${msg}`;
    const webUrl = `https://wa.me/${clean}?text=${msg}`;
    try {
      const supported = await Linking.canOpenURL(nativeUrl);
      await Linking.openURL(supported ? nativeUrl : webUrl);
    } catch {
      Linking.openURL(webUrl).catch(() => {});
    }
  }, []);

  const handleOpenLead = useCallback((leadId) => {
    router.push(`/lead/${leadId}`);
  }, [router]);

  return (
    <View style={{ flex: 1 }} className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
      <OfflineBanner />

      <ScreenHeader
        title={category ? `${category} Leads` : tag ? `${tag} Leads` : 'All Leads Directory'}
        subtitle={`${filteredLeads.length} prospects matching`}
        showBack={true}
        onBack={() => {
          if (router.canGoBack && router.canGoBack()) {
            router.back();
          } else {
            router.replace('/(telecaller)/dashboard');
          }
        }}
        isDark={isDark}
      >
        <View className={`mt-3.5 flex-row items-center border rounded-xl px-3.5 py-2.5 ${isDark ? 'bg-slate-800 border-slate-600' : 'bg-slate-50 border-slate-200'}`}>
          <Search size={16} color={isDark ? '#CBD5E1' : '#64748B'} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search by 10-digit mobile number, name, or city..."
            placeholderTextColor="#94A3B8"
            className={`flex-1 ml-2.5 text-xs font-medium ${isDark ? 'text-white' : 'text-slate-800'}`}
            keyboardType="default"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} className="p-1">
              <X size={14} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </ScreenHeader>

      {/* Filter Chips Bar */}
      <View className={`px-3 py-2.5 border-b shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200'}`}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2">
            {[
              { key: 'ALL', label: 'All Leads', icon: null },
              { key: 'HOT', label: 'Hot & VIP', icon: Flame },
              { key: 'UNCONTACTED', label: 'Fresh & Uncalled', icon: Zap },
              { key: 'INTERESTED', label: 'Interested', icon: Star },
              { key: 'CONVERTED', label: 'Converted', icon: Award }
            ].map((chip) => {
              const isSelected = activeFilter === chip.key;
              const ChipIcon = chip.icon;
              return (
                <TouchableOpacity
                  key={chip.key}
                  onPress={() => setActiveFilter(chip.key)}
                  className={`px-3 py-1.5 rounded-full border flex-row items-center ${
                    isSelected
                      ? 'bg-rose-400 border-rose-400'
                      : isDark
                        ? 'bg-slate-600 border-slate-500'
                        : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  {ChipIcon && (
                    <ChipIcon
                      size={12}
                      color={isSelected ? '#FFFFFF' : isDark ? '#E2E8F0' : '#64748B'}
                      style={{ marginRight: 5 }}
                    />
                  )}
                  <Text className={`text-xs font-semibold ${isSelected ? 'text-white' : isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>

      {isLoading && !data ? (
        <View className="py-24 items-center justify-center">
          <ActivityIndicator size="large" color="#FB7185" />
          <Text className={`text-xs font-medium mt-3 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Loading leads...</Text>
        </View>
      ) : error && !data ? (
        <View className="flex-1 justify-center items-center p-6">
          <Text className={`font-semibold text-sm mb-2 ${isDark ? 'text-white' : 'text-slate-700'}`}>Error loading leads</Text>
          <TouchableOpacity onPress={() => refetch()} className="bg-rose-400 active:bg-rose-500 px-6 py-2.5 rounded-xl shadow-xs">
            <Text className="text-white text-xs font-semibold">Retry</Text>
          </TouchableOpacity>
        </View>
      ) : filteredLeads.length === 0 ? (
        <View className="flex-1 justify-center items-center p-6">
          <Image
            source={require('../../../assets/images/empty-leads.png')}
            style={{ width: 140, height: 140, marginBottom: 12 }}
            contentFit="contain"
            cachePolicy="memory-disk"
          />
          <Text className={`font-bold text-base mt-2 ${isDark ? 'text-white' : 'text-slate-800'}`}>No Matching Leads</Text>
          <Text className={`text-xs mt-1 text-center ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
            Try searching by 10-digit mobile number, name, or select another filter chip.
          </Text>
        </View>
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={filteredLeads}
          keyExtractor={(item) => (item.id || item._id).toString()}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          contentContainerStyle={{ padding: 14, paddingBottom: 120 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FB7185" />}
          renderItem={({ item }) => (
            <TelecallerLeadCard
              item={item}
              isDark={isDark}
              onOpenLead={handleOpenLead}
              onCall={handleCall}
              onWhatsApp={handleWhatsApp}
            />
          )}
        />
      )}
    </View>
  );
}
