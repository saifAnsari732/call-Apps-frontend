import React from 'react';
import { Tabs, Redirect } from 'expo-router';
import { LayoutDashboard, Users, Headset, BarChart2, Settings } from 'lucide-react-native';
import { View } from 'react-native';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';
import CustomBottomTabBar from '../../components/CustomBottomTabBar';

const ADMIN_TABS = [
  { name: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { name: 'leads', label: 'Leads', icon: Users },
  { name: 'users', label: 'Callers', icon: Headset },
  { name: 'reports', label: 'Reports', icon: BarChart2 },
  { name: 'settings', label: 'Settings', icon: Settings },
];

export default function AdminLayout() {
  const { theme } = useThemeStore();
  const { user } = useAuthStore();
  const isDark = theme === 'dark';

  // Role Guard: Redirect telecallers away from admin layout
  if (user?.role === 'telecaller') {
    return <Redirect href="/(telecaller)/dashboard" />;
  }

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        tabBar={(props) => <CustomBottomTabBar {...props} items={ADMIN_TABS} isDark={isDark} />}
        screenOptions={{
          headerShown: false,
          lazy: true,
          sceneStyle: {
            flex: 1,
            backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
          },
        }}
      >
        <Tabs.Screen name="dashboard" />
        <Tabs.Screen name="leads" />
        <Tabs.Screen name="users" options={{ title: 'Callers' }} />
        <Tabs.Screen name="reports" />
        <Tabs.Screen name="settings" />
        <Tabs.Screen
          name="reassign"
          options={{
            tabBarButton: () => null,
            tabBarItemStyle: { display: 'none', width: 0, height: 0, flex: 0, padding: 0, margin: 0 }
          }}
        />
      </Tabs>
    </View>
  );
}