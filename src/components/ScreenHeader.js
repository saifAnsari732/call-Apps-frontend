import React from 'react';
import { View, Text, TouchableOpacity, Platform } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { useRouter } from 'expo-router';

export default function ScreenHeader({
  title,
  subtitle,
  badge,
  showBack = false,
  onBack,
  showLogo = true,
  avatarSource = null,
  rightActions = null,
  isDark = false,
  children = null
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const topPad = Platform.OS === 'web' ? 18 : Math.max(insets.top + 8, 28);

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    if (router.canGoBack && router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <View
      style={{ paddingTop: topPad }}
      className={`pb-3.5 px-5 border-b shadow-xs z-20 ${
        isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'
      }`}
    >
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center flex-1 pr-3">
          {showBack && (
            <TouchableOpacity
              onPress={handleBack}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              className={`mr-3 w-10 h-10 rounded-xl items-center justify-center border ${
                isDark
                  ? 'bg-slate-600 border-slate-500 active:bg-slate-500'
                  : 'bg-slate-100 border-slate-200 active:bg-slate-200'
              }`}
            >
              <ChevronLeft size={20} color={isDark ? '#E2E8F0' : '#334155'} strokeWidth={2.2} />
            </TouchableOpacity>
          )}

          {avatarSource ? (
            <View className="relative mr-3">
              <Image
                source={avatarSource}
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  borderWidth: 2,
                  borderColor: isDark ? '#64748B' : '#FECDD3'
                }}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
              <View className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white" />
            </View>
          ) : showLogo ? (
            <View
              className={`mr-3 p-0.5 rounded-xl border ${
                isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <Image
                source={require('../../assets/images/logo-3d.png')}
                style={{ width: 34, height: 34, borderRadius: 9 }}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            </View>
          ) : null}

          <View className="flex-1">
            <View className="flex-row items-center flex-wrap gap-2">
              <Text
                numberOfLines={1}
                className={`text-[19px] font-bold tracking-tight ${
                  isDark ? 'text-white' : 'text-slate-800'
                }`}
              >
                {title}
              </Text>
              {badge ? (
                <View
                  className={`px-2 py-0.5 rounded-full border ${
                    isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  <Text
                    className={`text-[10px] font-semibold uppercase tracking-wider ${
                      isDark ? 'text-slate-200' : 'text-slate-700'
                    }`}
                  >
                    {badge}
                  </Text>
                </View>
              ) : null}
            </View>
            {subtitle ? (
              <Text
                numberOfLines={1}
                className={`text-xs font-medium mt-0.5 ${
                  isDark ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        {rightActions ? (
          <View className="flex-row items-center gap-2">{rightActions}</View>
        ) : null}
      </View>

      {children}
    </View>
  );
}
