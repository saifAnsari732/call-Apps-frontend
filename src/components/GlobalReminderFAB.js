import React from 'react';
import { View, TouchableOpacity, Alert, Linking, Platform } from 'react-native';
import { PhoneCall } from 'lucide-react-native';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function GlobalReminderFAB() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomInset = Platform.OS === 'web' ? 8 : Math.max(insets.bottom, 10);

  const { data } = useQuery({
    queryKey: ['telecallerDashboardStats'],
    queryFn: async () => {
      const response = await api.get('/reports/telecaller-dashboard');
      return response.data;
    },
    staleTime: 60 * 1000
  });

  const todaysFollowups = data?.todaysFollowups || [];

  const showReminder = () => {
    if (todaysFollowups.length > 0) {
      const activeFollowup = todaysFollowups[0];
      const leadId = activeFollowup.lead?._id || activeFollowup.lead;
      const rawMobile = activeFollowup.lead_mobile;
      const cleanMobile = String(rawMobile || '').replace(/\D/g, '').slice(-10);

      Alert.alert(
        'Follow-up Reminder',
        `Lead: ${activeFollowup.lead_name}\nMobile: ${cleanMobile ? `+91 ${cleanMobile}` : (rawMobile || 'N/A')}\nScheduled Time: ${activeFollowup.time}\nNotes: ${activeFollowup.notes || 'Routine follow-up call'}`,
        [
          ...(cleanMobile ? [{
            text: 'Call Now',
            onPress: () => {
              Linking.openURL(`tel:${cleanMobile}`).catch(() => {});
              if (leadId) router.push(`/lead/${leadId}`);
            }
          }] : []),
          { text: 'Open Lead', onPress: () => { if (leadId) router.push(`/lead/${leadId}`); } },
          { text: 'Dismiss', style: 'cancel' }
        ]
      );
    } else {
      Alert.alert('Follow-ups', 'You have no pending follow-up reminders right now. All caught up.');
    }
  };

  return (
    <TouchableOpacity
      onPress={showReminder}
      activeOpacity={0.85}
      style={{ bottom: 76 + bottomInset }}
      className="absolute right-4 w-13 h-13 w-[52px] h-[52px] rounded-full justify-center items-center shadow-lg z-50 border-2 border-white bg-rose-400 active:bg-rose-500 shadow-rose-200/70"
    >
      <PhoneCall size={20} color="#ffffff" fill="#ffffff" />
      {todaysFollowups.length > 0 && (
        <View className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-white rounded-full border-2 border-rose-400 items-center justify-center">
          <View className="w-1.5 h-1.5 bg-rose-500 rounded-full" />
        </View>
      )}
    </TouchableOpacity>
  );
}
