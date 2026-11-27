import React from 'react';
import { Platform, View, Text, TouchableOpacity } from 'react-native';

const AUXILIARY_PARENT_MAP = {
  reassign: 'leads',
  'lead-list': 'leads',
  calls: 'profile',
  reports: 'profile',
};

/**
 * World-Class Shared Bottom Tab Bar
 * Elegant, minimalist capsule pill navigation designed for modern mobile CRM experience.
 */
export default function CustomBottomTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  items = [],
  isDark = false,
}) {
  const bottomPad = Platform.OS === 'web' ? 8 : Math.max(insets?.bottom || 0, 8);
  const currentRouteName = state?.routes?.[state?.index]?.name;
  const activeTabName = items.some((item) => item.name === currentRouteName)
    ? currentRouteName
    : AUXILIARY_PARENT_MAP[currentRouteName] || currentRouteName;

  return (
    <View
      style={{
        backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
        borderTopWidth: 1,
        borderTopColor: isDark ? 'rgba(51, 65, 85, 0.7)' : 'rgba(226, 232, 240, 0.85)',
        paddingBottom: bottomPad,
        paddingTop: 6,
        paddingHorizontal: 8,
        minHeight: 58 + bottomPad,
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: -3 },
        shadowOpacity: isDark ? 0.25 : 0.05,
        shadowRadius: 10,
        elevation: 8,
        zIndex: 40,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }}>
        {items.map((item) => {
          const Icon = item.icon;
          const route = state?.routes?.find((r) => r.name === item.name);
          const focused = activeTabName === item.name;

          const onPress = () => {
            if (!route) return;
            const event = emitter?.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (currentRouteName !== item.name && !event?.defaultPrevented) {
              if (typeof navigateToTab === 'function') {
                navigateToTab(route.key);
              } else {
                descriptors?.[route.key]?.navigation?.navigate(route.name, route.params);
              }
            }
          };

          const onLongPress = () => {
            if (!route) return;
            emitter?.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TouchableOpacity
              key={item.name}
              style={{ flex: 1 }}
              activeOpacity={0.7}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={item.label}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="items-center justify-center py-1"
            >
              {/* Active Pill Capsule for Icon */}
              <View
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 4,
                  borderRadius: 9999,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 3,
                  backgroundColor: focused
                    ? isDark
                      ? 'rgba(244, 63, 94, 0.16)'
                      : '#FFF1F2'
                    : 'transparent',
                  borderWidth: focused ? 1 : 0,
                  borderColor: focused
                    ? isDark
                      ? 'rgba(244, 63, 94, 0.3)'
                      : '#FFE4E6'
                    : 'transparent',
                }}
              >
                <Icon
                  size={20}
                  color={
                    focused
                      ? isDark
                        ? '#FB7185'
                        : '#E11D48'
                      : isDark
                        ? '#94A3B8'
                        : '#64748B'
                  }
                  strokeWidth={focused ? 2.3 : 1.85}
                />
              </View>

              {/* Label */}
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 11,
                  fontWeight: focused ? '700' : '500',
                  letterSpacing: -0.2,
                  color: focused
                    ? isDark
                      ? '#FB7185'
                      : '#E11D48'
                    : isDark
                      ? '#94A3B8'
                      : '#64748B',
                }}
              >
                {item.label}
              </Text>

              {/* Subtle Active Micro-dot Indicator */}
              <View
                style={{
                  width: 4,
                  height: 4,
                  borderRadius: 2,
                  marginTop: 3,
                  backgroundColor: focused
                    ? isDark
                      ? '#FB7185'
                      : '#E11D48'
                    : 'transparent',
                }}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
