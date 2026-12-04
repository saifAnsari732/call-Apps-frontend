import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Switch, Alert, Platform } from 'react-native';
import { Image } from 'expo-image';
import { User, Bell, Settings, LogOut, ChevronRight, BarChart2, History } from 'lucide-react-native';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { useRouter } from 'expo-router';
import ScreenHeader from '../../components/ScreenHeader';
import OfflineBanner from '../../components/OfflineBanner';
import { registerDeviceForPushNotifications, triggerPushVerificationTest } from '../../services/pushNotifications';

export default function TelecallerProfile() {
  const { user, logout } = useAuthStore();
  const { theme, setTheme } = useThemeStore();
  const router = useRouter();
  const isDark = theme === 'dark';

  const [callReminders, setCallReminders] = useState(true);
  const [emailAlerts, setEmailAlerts] = useState(false);
  const [language, setLanguage] = useState('English');
  const [pushBusy, setPushBusy] = useState(false);

  const handleTestPushNotification = async () => {
    setPushBusy(true);
    try {
      await registerDeviceForPushNotifications();
      const res = await triggerPushVerificationTest();
      const msg = res?.mode === 'REMOTE_FCM_PUSH'
        ? 'High-Priority Remote Push sent! Your phone will chime even with screen OFF.'
        : 'Notification Channel ("lead-alerts-max") verified locally.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Push Alert Verified', msg);
    } catch (e) {
      if (Platform.OS === 'web') window.alert('Push error: ' + e.message);
      else Alert.alert('Push Error', e.message);
    } finally {
      setPushBusy(false);
    }
  };

  const handleLogout = async () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Are you sure you want to log out of KisanConnect?')) {
        await logout();
        router.replace('/login');
      }
    } else {
      Alert.alert('Sign Out', 'Are you sure you want to log out of KisanConnect?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/login');
          }
        }
      ]);
    }
  };

  return (
    <View style={{ flex: 1 }} className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
      <OfflineBanner />

      <ScreenHeader
        title="My Profile"
        subtitle="Agent workspace & preferences"
        badge={user?.shift_status || 'Active'}
        isDark={isDark}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
        {/* Profile Header Card */}
        <View className={`rounded-3xl p-6 items-center mb-5 border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
          <View className="relative mb-3.5">
            <Image
              source={require('../../../assets/images/avatar-telecaller.png')}
              style={{ width: 88, height: 88, borderRadius: 44, borderWidth: 3, borderColor: isDark ? '#64748B' : '#FECDD3' }}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
            <View className="absolute bottom-1 right-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-white" />
          </View>

          <Text className={`text-xl font-bold mb-1 ${isDark ? 'text-white' : 'text-slate-800'}`}>{user?.name || 'Telecaller'}</Text>
          <Text className={`text-xs font-semibold mb-3 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>{user?.team || 'Sales Team'}</Text>

          <View className="flex-row items-center gap-2">
            <View className={`border px-3 py-1 rounded-full ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
              <Text className={`text-[11px] font-bold uppercase ${isDark ? 'text-white' : 'text-slate-700'}`}>{user?.role || 'Telecaller'}</Text>
            </View>
            <View className={`border px-3 py-1 rounded-full ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
              <Text className={`text-[11px] font-bold ${isDark ? 'text-white' : 'text-slate-700'}`}>{user?.shift_status || 'Clocked In'}</Text>
            </View>
          </View>
        </View>

        {/* Quick Shortcuts */}
        <View className="flex-row gap-2.5 mb-5">
          <TouchableOpacity
            onPress={() => router.push('/(telecaller)/reports')}
            className={`flex-1 p-4 rounded-2xl border shadow-xs flex-row items-center justify-between ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}
          >
            <View className="flex-row items-center">
              <BarChart2 size={17} color="#FB7185" />
              <Text className={`text-xs font-bold ml-2 ${isDark ? 'text-white' : 'text-slate-800'}`}>My Reports</Text>
            </View>
            <ChevronRight size={15} color="#94A3B8" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/(telecaller)/calls')}
            className={`flex-1 p-4 rounded-2xl border shadow-xs flex-row items-center justify-between ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}
          >
            <View className="flex-row items-center">
              <History size={17} color="#FB7185" />
              <Text className={`text-xs font-bold ml-2 ${isDark ? 'text-white' : 'text-slate-800'}`}>Call Logs</Text>
            </View>
            <ChevronRight size={15} color="#94A3B8" />
          </TouchableOpacity>
        </View>

        {/* Personal Details */}
        <View className={`rounded-3xl p-5 mb-5 border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
          <View className="flex-row items-center mb-4">
            <User size={18} color={isDark ? '#CBD5E1' : '#64748B'} />
            <Text className={`text-base font-bold ml-2.5 ${isDark ? 'text-white' : 'text-slate-800'}`}>Personal Details</Text>
          </View>

          <View>
            <View className={`flex-row justify-between items-center border-b pb-3.5 mb-3.5 ${isDark ? 'border-slate-600' : 'border-slate-100'}`}>
              <Text className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Mobile</Text>
              <Text className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{user?.mobile || 'N/A'}</Text>
            </View>

            <View className={`flex-row justify-between items-center border-b pb-3.5 mb-3.5 ${isDark ? 'border-slate-600' : 'border-slate-100'}`}>
              <Text className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Email</Text>
              <Text className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{user?.email || 'Not linked'}</Text>
            </View>

            <View className="flex-row justify-between items-center">
              <Text className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Employee ID</Text>
              <Text className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{user?.employee_id || 'N/A'}</Text>
            </View>
          </View>
        </View>

        {/* Notifications */}
        <View className={`rounded-3xl p-5 mb-5 border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
          <View className="flex-row items-center mb-4">
            <Bell size={18} color={isDark ? '#CBD5E1' : '#64748B'} />
            <Text className={`text-base font-bold ml-2.5 ${isDark ? 'text-white' : 'text-slate-800'}`}>Notifications</Text>
          </View>

          <View className="flex-row justify-between items-center mb-4">
            <Text className={`text-xs font-medium ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>Call &amp; Voice Reminders</Text>
            <Switch
              value={callReminders}
              onValueChange={setCallReminders}
              trackColor={{ false: '#CBD5E1', true: '#FB7185' }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View className="flex-row justify-between items-center mb-4">
            <Text className={`text-xs font-medium ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>Email Alerts</Text>
            <Switch
              value={emailAlerts}
              onValueChange={setEmailAlerts}
              trackColor={{ false: '#CBD5E1', true: '#FB7185' }}
              thumbColor="#FFFFFF"
            />
          </View>

          <TouchableOpacity
            onPress={handleTestPushNotification}
            disabled={pushBusy}
            className={`mt-1 p-3.5 rounded-2xl border flex-row items-center justify-between ${isDark ? 'bg-slate-800 border-slate-600' : 'bg-blue-50/70 border-blue-200'}`}
          >
            <View className="flex-1 pr-3">
              <Text className={`text-xs font-bold ${isDark ? 'text-blue-300' : 'text-blue-900'}`}>
                Test Real-Time Screen-OFF Push Alert
              </Text>
              <Text className={`text-[11px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-blue-700'}`}>
                Verify lockscreen &amp; Doze wake-up sound channel
              </Text>
            </View>
            <View className="px-3 py-1.5 rounded-xl bg-blue-600">
              <Text className="text-white text-[11px] font-bold">
                {pushBusy ? 'Testing...' : 'Test Push'}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* App Settings */}
        <View className={`rounded-3xl p-5 mb-6 border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
          <View className="flex-row items-center mb-4">
            <Settings size={18} color={isDark ? '#CBD5E1' : '#64748B'} />
            <Text className={`text-base font-bold ml-2.5 ${isDark ? 'text-white' : 'text-slate-800'}`}>App Settings</Text>
          </View>

          <View className="flex-row justify-between items-center mb-4">
            <Text className={`text-xs font-medium ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>Theme</Text>
            <View className={`flex-row rounded-xl p-1 ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
              {[
                { key: 'light', label: 'Light' },
                { key: 'dark', label: 'Dark' }
              ].map((mode) => {
                const active = theme === mode.key;
                return (
                  <TouchableOpacity
                    key={mode.key}
                    onPress={() => setTheme(mode.key)}
                    className={`px-4 py-1.5 rounded-lg ${active ? 'bg-rose-400 shadow-xs' : ''}`}
                  >
                    <Text className={`text-xs font-bold ${active ? 'text-white' : isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                      {mode.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View className="flex-row justify-between items-center">
            <Text className={`text-xs font-medium ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>Voice Prompt Language</Text>
            <View className={`flex-row rounded-xl p-1 ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
              {['English', 'Hindi'].map((lang) => (
                <TouchableOpacity
                  key={lang}
                  onPress={() => setLanguage(lang)}
                  className={`px-3 py-1.5 rounded-lg ${language === lang ? 'bg-rose-400 shadow-xs' : ''}`}
                >
                  <Text className={`text-xs font-bold ${language === lang ? 'text-white' : isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    {lang}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Logout Button */}
        <TouchableOpacity
          onPress={handleLogout}
          className="bg-rose-400 active:bg-rose-500 rounded-2xl py-4 flex-row justify-center items-center shadow-sm shadow-rose-200/60"
        >
          <LogOut size={17} color="#FFFFFF" />
          <Text className="text-white font-bold ml-2 text-sm">Sign Out Account</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
