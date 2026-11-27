import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator, Animated } from 'react-native';
import { Image } from 'expo-image';

export default function Index() {
  const fadeAnim = React.useRef(new Animated.Value(0.3)).current;
  const scaleAnim = React.useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 240, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 7, tension: 65, useNativeDriver: true })
    ]).start();
  }, []);

  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#F8FAFC'
      }}
    >
      <Animated.View
        style={{
          alignItems: 'center',
          opacity: fadeAnim,
          transform: [{ scale: scaleAnim }]
        }}
      >
        <View
          style={{
            shadowColor: '#94A3B8',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.22,
            shadowRadius: 16,
            elevation: 8,
            borderRadius: 28,
            backgroundColor: '#FFFFFF',
            padding: 6,
            marginBottom: 20,
            borderWidth: 1,
            borderColor: '#E2E8F0'
          }}
        >
          <Image
            source={require('../../assets/images/logo-3d.png')}
            style={{ width: 96, height: 96, borderRadius: 22 }}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        </View>

        <Text style={{ fontSize: 28, fontWeight: '700', color: '#1E293B', marginBottom: 4, letterSpacing: -0.3 }}>
          KisanConnect
        </Text>

        <View style={{ height: 3, width: 44, backgroundColor: '#FB7185', marginVertical: 10, borderRadius: 3 }} />

        <Text style={{ color: '#64748B', fontSize: 11, letterSpacing: 2, fontWeight: '600', textTransform: 'uppercase', marginBottom: 32 }}>
          Enterprise Lead Manager
        </Text>

        <ActivityIndicator size="small" color="#FB7185" />
      </Animated.View>
    </View>
  );
}
