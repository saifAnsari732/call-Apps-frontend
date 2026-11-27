import React from 'react';
import { Tabs } from 'expo-router';
import { Users, CalendarCheck, User, Home } from 'lucide-react-native';
import { View } from 'react-native';
import GlobalReminderFAB from '../../components/GlobalReminderFAB';
import { useThemeStore } from '../../store/themeStore';
import CustomBottomTabBar from '../../components/CustomBottomTabBar';

const TELECALLER_TABS = [
  { name: 'dashboard', label: 'Home', icon: Home },
  { name: 'leads', label: 'Leads', icon: Users },
  { name: 'followups', label: 'Follow-ups', icon: CalendarCheck },
  { name: 'profile', label: 'Profile', icon: User },
];

export default function TelecallerLayout() {
  const { theme } = useThemeStore();
  const isDark = theme === 'dark';

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        tabBar={(props) => <CustomBottomTabBar {...props} items={TELECALLER_TABS} isDark={isDark} />}
        screenOptions={{
          headerShown: false,
          lazy: false,
          sceneStyle: {
            flex: 1,
            backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
          },
        }}
      >
        <Tabs.Screen name="dashboard" />
        <Tabs.Screen name="leads" />
        <Tabs.Screen name="followups" />
        <Tabs.Screen
          name="calls"
          options={{
            tabBarButton: () => null,
            tabBarItemStyle: { display: 'none', width: 0, height: 0, flex: 0, padding: 0, margin: 0 }
          }}
        />
        <Tabs.Screen
          name="reports"
          options={{
            tabBarButton: () => null,
            tabBarItemStyle: { display: 'none', width: 0, height: 0, flex: 0, padding: 0, margin: 0 }
          }}
        />
        <Tabs.Screen
          name="lead-list"
          options={{
            tabBarButton: () => null,
            tabBarItemStyle: { display: 'none', width: 0, height: 0, flex: 0, padding: 0, margin: 0 }
          }}
        />
        <Tabs.Screen name="profile" />
      </Tabs>
      <GlobalReminderFAB />
    </View>
  );
}
