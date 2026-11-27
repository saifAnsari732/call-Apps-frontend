import React from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { ChevronRight, Search, Users, PhoneCall, CalendarCheck, CheckCircle2, PhoneOff, XCircle, Star, AlertCircle, MessageSquare } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import ScreenHeader from '../../components/ScreenHeader';
import OfflineBanner from '../../components/OfflineBanner';
import { useThemeStore } from '../../store/themeStore';

export default function LeadsCategories() {
  const router = useRouter();
  const { theme } = useThemeStore();
  const isDark = theme === 'dark';

  const { data: dashData } = useQuery({
    queryKey: ['telecallerDashboardStats'],
    queryFn: async () => (await api.get('/reports/telecaller-dashboard')).data,
    staleTime: 60 * 1000
  });
  const kpis = dashData?.kpis || {};

  const statusCategories = [
    {
      title: 'All Leads',
      subtitle: 'Complete list of assigned leads',
      category: 'All',
      count: kpis.assignedLeads,
      icon: Users,
      bgColor: 'bg-rose-50',
      iconColor: '#E11D48'
    },
    {
      title: 'Uncontacted / Fresh',
      subtitle: 'Leads not called yet',
      category: 'Uncontacted',
      count: kpis.newUncontactedLeads ?? kpis.freshLeads,
      icon: PhoneCall,
      bgColor: 'bg-blue-50',
      iconColor: '#2563EB'
    },
    {
      title: 'Connected',
      subtitle: 'Successfully connected calls',
      category: 'Connected',
      count: kpis.interestedLeads,
      icon: CheckCircle2,
      bgColor: 'bg-emerald-50',
      iconColor: '#059669'
    },
    {
      title: 'Follow-up Scheduled',
      subtitle: 'Calls set for later date',
      category: 'Follow-up',
      count: kpis.followUps,
      icon: CalendarCheck,
      bgColor: 'bg-amber-50',
      iconColor: '#D97706'
    },
    {
      title: 'Not Connected',
      subtitle: 'Unreachable or busy numbers',
      category: 'Not Connected',
      count: kpis.notConnectedCalls,
      icon: PhoneOff,
      bgColor: 'bg-slate-100',
      iconColor: '#64748B'
    },
    {
      title: 'Rejected / Invalid',
      subtitle: 'Not interested or wrong number',
      category: 'Rejected',
      count: kpis.lostLeads,
      icon: XCircle,
      bgColor: 'bg-red-50',
      iconColor: '#DC2626'
    }
  ];

  const tagCategories = [
    {
      title: 'VIP Leads',
      subtitle: 'High priority premium prospects',
      tag: 'VIP',
      icon: Star,
      bgColor: 'bg-amber-100',
      iconColor: '#B45309'
    },
    {
      title: 'Urgent Action',
      subtitle: 'Requires immediate callback',
      tag: 'Urgent',
      icon: AlertCircle,
      bgColor: 'bg-rose-100',
      iconColor: '#BE123C'
    },
    {
      title: 'WhatsApp Needed',
      subtitle: 'Send brochure or details on WhatsApp',
      tag: 'WhatsApp',
      icon: MessageSquare,
      bgColor: 'bg-emerald-100',
      iconColor: '#047857'
    }
  ];

  return (
    <View style={{ flex: 1 }} className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
      <OfflineBanner />

      <ScreenHeader
        title="Leads Directory"
        subtitle="Browse leads by pipeline stage & tags"
        badge={kpis.assignedLeads !== undefined ? `${kpis.assignedLeads} TOTAL` : undefined}
        isDark={isDark}
        rightActions={
          <TouchableOpacity
            onPress={() => router.push('/(telecaller)/lead-list')}
            className="px-3.5 py-2 bg-rose-400 active:bg-rose-500 rounded-xl flex-row items-center shadow-xs"
          >
            <Search size={15} color="#FFFFFF" />
            <Text className="text-white text-xs font-semibold ml-1.5">Search</Text>
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingTop: 18, paddingBottom: 110 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Status Categories Section */}
        <Text className={`text-xs font-semibold uppercase tracking-wider mb-3 px-1 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
          By Status
        </Text>

        {statusCategories.map((cat, index) => {
          const Icon = cat.icon;
          return (
            <TouchableOpacity
              key={index}
              onPress={() => router.push(`/(telecaller)/lead-list?category=${cat.category}`)}
              className={`rounded-2xl p-4 mb-3 shadow-xs border flex-row items-center justify-between ${
                isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/80'
              }`}
              activeOpacity={0.75}
            >
              <View className="flex-row items-center flex-1 pr-2">
                <View className={`w-11 h-11 rounded-2xl ${cat.bgColor} items-center justify-center mr-3.5`}>
                  <Icon size={20} color={cat.iconColor} strokeWidth={2.2} />
                </View>
                <View className="flex-1">
                  <Text className={`text-[15px] font-bold mb-0.5 tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    {cat.title}
                  </Text>
                  <Text className={`text-xs font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`} numberOfLines={1}>
                    {cat.subtitle}
                  </Text>
                </View>
              </View>
              <View className="flex-row items-center gap-2">
                {cat.count !== undefined && (
                  <View className={`px-2.5 py-0.5 rounded-full border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                    <Text className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-700'}`}>{cat.count}</Text>
                  </View>
                )}
                <ChevronRight size={18} color="#94A3B8" strokeWidth={2.3} />
              </View>
            </TouchableOpacity>
          );
        })}

        {/* Tag Categories Section */}
        <Text className={`text-xs font-semibold uppercase tracking-wider mt-4 mb-3 px-1 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
          By Tags &amp; Labels
        </Text>

        {tagCategories.map((tagCat, index) => {
          const Icon = tagCat.icon;
          return (
            <TouchableOpacity
              key={index}
              onPress={() => router.push(`/(telecaller)/lead-list?tag=${tagCat.tag}`)}
              className={`rounded-2xl p-4 mb-3 shadow-xs border flex-row items-center justify-between ${
                isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/80'
              }`}
              activeOpacity={0.75}
            >
              <View className="flex-row items-center flex-1 pr-2">
                <View className={`w-11 h-11 rounded-2xl ${tagCat.bgColor} items-center justify-center mr-3.5`}>
                  <Icon size={20} color={tagCat.iconColor} strokeWidth={2.2} />
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center">
                    <Text className={`text-[15px] font-bold mb-0.5 tracking-tight mr-2 ${isDark ? 'text-white' : 'text-slate-800'}`}>
                      {tagCat.title}
                    </Text>
                    <View className={`border px-2 py-0.5 rounded-md ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                      <Text className={`text-[9px] font-semibold uppercase ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{tagCat.tag}</Text>
                    </View>
                  </View>
                  <Text className={`text-xs font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`} numberOfLines={1}>
                    {tagCat.subtitle}
                  </Text>
                </View>
              </View>
              <ChevronRight size={18} color="#94A3B8" strokeWidth={2.3} />
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}
