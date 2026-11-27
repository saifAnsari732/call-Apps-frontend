import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Switch, ActivityIndicator, Alert, Platform } from 'react-native';
import { Image } from 'expo-image';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import api from '../services/api';
import { LogOut, Moon, Sun, Lock, Bell, Phone, BadgeCheck } from 'lucide-react-native';
import ScreenHeader from './ScreenHeader';

export default function SettingsScreen() {
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const isDark = theme === 'dark';

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passError, setPassError] = useState('');
  const [passSuccess, setPassSuccess] = useState('');

  // Notification Preferences
  const [leadsNotification, setLeadsNotification] = useState(true);
  const [remindersNotification, setRemindersNotification] = useState(true);

  const handlePasswordChange = async () => {
    setPassError('');
    setPassSuccess('');

    if (!oldPassword || !newPassword) {
      setPassError('Both old and new passwords are required.');
      return;
    }

    if (newPassword.length < 6) {
      setPassError('New password must be at least 6 characters.');
      return;
    }

    setUpdatingPassword(true);
    try {
      await api.put('/auth/change-password', {
        oldPassword,
        newPassword
      });

      setPassSuccess('Password updated successfully!');
      setOldPassword('');
      setNewPassword('');
    } catch (error) {
      setPassError(error.response?.data?.error || 'Password update failed. Verify credentials.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      const confirmLogout = window.confirm('Are you sure you want to log out of KisanConnect?');
      if (confirmLogout) {
        logout();
      }
    } else {
      Alert.alert(
        'Sign Out',
        'Are you sure you want to log out of KisanConnect?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Logout', style: 'destructive', onPress: () => logout() }
        ]
      );
    }
  };

  return (
    <View style={{ flex: 1 }} className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
      <ScreenHeader
        title="Settings"
        subtitle="Account, security & preferences"
        badge={user?.role ? user.role.replace('_', ' ').toUpperCase() : 'ADMIN'}
        isDark={isDark}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110 }}>
        {/* Profile Details Card */}
        <View className={`p-5 rounded-3xl border shadow-xs mb-5 mt-1 ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
          <View className="flex-row items-center mb-4">
            <Image
              source={
                user?.role === 'admin'
                  ? require('../../assets/images/avatar-admin.png')
                  : user?.role === 'team_leader' || user?.role === 'manager'
                    ? require('../../assets/images/avatar-teamleader.png')
                    : require('../../assets/images/avatar-telecaller.png')
              }
              style={{ width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: isDark ? '#64748B' : '#FECDD3' }}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
            <View className="ml-4 flex-1">
              <Text className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{user?.name || 'User'}</Text>
              <Text className={`text-[10px] font-semibold uppercase tracking-wider mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                {user?.role ? user.role.replace('_', ' ') : 'Account'} • {user?.team || 'Operations HQ'}
              </Text>
            </View>
          </View>

          <View className={`space-y-2.5 border-t pt-4 ${isDark ? 'border-slate-600' : 'border-slate-100'}`}>
            <View className="flex-row items-center">
              <BadgeCheck size={15} color={isDark ? '#CBD5E1' : '#64748B'} />
              <Text className={`text-xs font-semibold ml-2.5 ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>
                Employee ID: {user?.employee_id || 'N/A'}
              </Text>
            </View>
            <View className="flex-row items-center">
              <Phone size={15} color={isDark ? '#CBD5E1' : '#64748B'} />
              <Text className={`text-xs font-semibold ml-2.5 ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>
                Mobile: {user?.mobile || 'N/A'}
              </Text>
            </View>
          </View>
        </View>

        {/* Theme Settings Panel */}
        <View className={`p-5 rounded-3xl border shadow-xs mb-5 ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
          <View className="flex-row justify-between items-center">
            <View className="flex-row items-center">
              {isDark ? <Moon size={18} color="#CBD5E1" /> : <Sun size={18} color="#64748B" />}
              <View className="ml-3">
                <Text className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>Dark Theme Mode</Text>
                <Text className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                  {isDark ? 'Slate dark workspace active' : 'Crisp daylight workspace active'}
                </Text>
              </View>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: '#CBD5E1', true: '#FB7185' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Notification Preferences */}
        <View className={`p-5 rounded-3xl border shadow-xs mb-5 ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
          <View className="flex-row items-center mb-4">
            <Bell size={18} color={isDark ? '#CBD5E1' : '#64748B'} />
            <Text className={`text-sm font-bold ml-2.5 ${isDark ? 'text-white' : 'text-slate-800'}`}>Notifications</Text>
          </View>

          <View className="space-y-4">
            <View className="flex-row justify-between items-center">
              <Text className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>Leads Alerts</Text>
              <Switch
                value={leadsNotification}
                onValueChange={setLeadsNotification}
                trackColor={{ false: '#CBD5E1', true: '#FB7185' }}
                thumbColor="#FFFFFF"
              />
            </View>
            <View className="flex-row justify-between items-center">
              <Text className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>Follow-up Reminders</Text>
              <Switch
                value={remindersNotification}
                onValueChange={setRemindersNotification}
                trackColor={{ false: '#CBD5E1', true: '#FB7185' }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </View>

        {/* Change Password Panel */}
        <View className={`p-5 rounded-3xl border shadow-xs mb-5 ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
          <View className="flex-row items-center mb-4">
            <Lock size={18} color={isDark ? '#CBD5E1' : '#64748B'} />
            <Text className={`text-sm font-bold ml-2.5 ${isDark ? 'text-white' : 'text-slate-800'}`}>Update Password</Text>
          </View>

          {passError ? (
            <Text className="text-slate-700 text-[11px] font-semibold mb-3 bg-slate-100 border border-slate-200 p-2.5 rounded-lg text-center">{passError}</Text>
          ) : null}
          {passSuccess ? (
            <Text className="text-slate-700 text-[11px] font-semibold mb-3 bg-slate-100 border border-slate-200 p-2.5 rounded-lg text-center">{passSuccess}</Text>
          ) : null}

          <View className="space-y-3.5 mb-4">
            <View>
              <Text className={`text-[10px] uppercase font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Old Password</Text>
              <TextInput
                className={`border rounded-xl px-3.5 py-2.5 text-xs ${isDark ? 'border-slate-600 bg-slate-800 text-white' : 'border-slate-200 bg-slate-50 text-slate-800'}`}
                secureTextEntry
                value={oldPassword}
                onChangeText={setOldPassword}
                placeholder="••••••••"
                placeholderTextColor="#94A3B8"
              />
            </View>
            <View>
              <Text className={`text-[10px] uppercase font-bold mb-1 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>New Password</Text>
              <TextInput
                className={`border rounded-xl px-3.5 py-2.5 text-xs ${isDark ? 'border-slate-600 bg-slate-800 text-white' : 'border-slate-200 bg-slate-50 text-slate-800'}`}
                secureTextEntry
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="••••••••"
                placeholderTextColor="#94A3B8"
              />
            </View>
          </View>

          <TouchableOpacity
            onPress={handlePasswordChange}
            disabled={updatingPassword}
            className="bg-rose-400 active:bg-rose-500 py-3.5 rounded-xl flex-row justify-center items-center shadow-sm shadow-rose-200/60"
          >
            {updatingPassword ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text className="text-white text-xs font-bold">Change Password</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Logout button */}
        <TouchableOpacity
          onPress={handleLogout}
          className="bg-rose-400 active:bg-rose-500 py-4 rounded-2xl flex-row justify-center items-center mb-10 shadow-sm shadow-rose-200/60"
        >
          <LogOut size={16} color="#FFFFFF" />
          <Text className="text-white text-xs font-bold uppercase tracking-wider ml-2.5">Sign Out Account</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
