import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { Image } from 'expo-image';
import { useForm, Controller } from 'react-hook-form';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import api from '../services/api';
import { Smartphone, Lock, Eye, EyeOff, CheckSquare, Square, LogIn } from 'lucide-react-native';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { login } = useAuthStore();
  const { theme } = useThemeStore();
  const isDark = theme === 'dark';

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { control, handleSubmit, setValue, formState: { errors } } = useForm({
    defaultValues: { mobile: '', password: '' }
  });

  const onSubmit = async (data) => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const response = await api.post('/auth/login', {
        mobile: data.mobile,
        password: data.password
      });

      const { token, user } = response.data;
      await login(token, user, rememberMe);
    } catch (error) {
      if (error.response && error.response.data && error.response.data.error) {
        setErrorMsg(error.response.data.error);
      } else {
        setErrorMsg('Network error. Check your connection.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = () => {
    const msg = 'Please contact your System Administrator or Team Leader to reset your KisanConnect CRM password.';
    if (Platform.OS === 'web') window.alert(msg);
    else Alert.alert('Reset Password', msg);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: Platform.OS === 'web' ? 24 : Math.max(insets.top + 12, 24),
          paddingBottom: Math.max(insets.bottom + 16, 24)
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-1 justify-center w-full max-w-[440px] self-center px-5 py-4">
          {/* Header Branding */}
          <View className="items-center mb-6">
            <View className={`rounded-[22px] shadow-md mb-3.5 p-1 border ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200'}`}>
              <Image
                source={require('../../assets/images/logo-3d.png')}
                style={{ width: 76, height: 76, borderRadius: 18 }}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            </View>
            <Text className={`text-2xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>KisanConnect</Text>
            <Text className={`text-[11px] mt-1 tracking-wider font-semibold uppercase ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
              Enterprise Calling &amp; Lead CRM
            </Text>
          </View>

          {/* Form Container */}
          <View className={`p-6 rounded-3xl border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
            <Text className={`text-xl font-bold mb-1 tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>
              Welcome back
            </Text>
            <Text className={`text-sm mb-6 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
              Sign in to your account to continue
            </Text>

            {errorMsg && (
              <View className="bg-red-50 border border-red-200 p-3 rounded-xl mb-5">
                <Text className="text-slate-700 text-xs font-semibold">{errorMsg}</Text>
              </View>
            )}

            {/* Mobile Number Field */}
            <View className="mb-4">
              <Text className={`text-xs font-semibold mb-2 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>Mobile Number</Text>
              <Controller
                control={control}
                name="mobile"
                rules={{
                  required: 'Mobile number is required',
                  pattern: { value: /^[0-9]{10}$/, message: 'Must be a 10-digit number' }
                }}
                render={({ field: { onChange, onBlur, value } }) => (
                  <View
                    className={`flex-row items-center border rounded-xl px-4 h-12 ${
                      errors.mobile
                        ? 'border-red-400 bg-red-50/50'
                        : isDark
                          ? 'border-slate-600 bg-slate-800'
                          : 'border-slate-200 bg-slate-50/80'
                    }`}
                  >
                    <Smartphone size={18} color={errors.mobile ? '#EF4444' : isDark ? '#CBD5E1' : '#64748B'} className="mr-3" />
                    <TextInput
                      className={`flex-1 text-sm font-medium h-full ${isDark ? 'text-white' : 'text-slate-800'}`}
                      placeholder="Enter 10-digit mobile number"
                      placeholderTextColor="#94A3B8"
                      keyboardType="numeric"
                      maxLength={10}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                      editable={!isSubmitting}
                    />
                  </View>
                )}
              />
              {errors.mobile && <Text className={`text-xs mt-1.5 font-medium ml-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{errors.mobile.message}</Text>}
            </View>

            {/* Password Field */}
            <View className="mb-4">
              <Text className={`text-xs font-semibold mb-2 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>Password</Text>
              <Controller
                control={control}
                name="password"
                rules={{ required: 'Password is required' }}
                render={({ field: { onChange, onBlur, value } }) => (
                  <View
                    className={`flex-row items-center border rounded-xl px-4 h-12 ${
                      errors.password
                        ? 'border-red-400 bg-red-50/50'
                        : isDark
                          ? 'border-slate-600 bg-slate-800'
                          : 'border-slate-200 bg-slate-50/80'
                    }`}
                  >
                    <Lock size={18} color={errors.password ? '#EF4444' : isDark ? '#CBD5E1' : '#64748B'} className="mr-3" />
                    <TextInput
                      className={`flex-1 text-sm font-medium h-full ${isDark ? 'text-white' : 'text-slate-800'}`}
                      placeholder="••••••••"
                      placeholderTextColor="#94A3B8"
                      secureTextEntry={!showPassword}
                      onBlur={onBlur}
                      onChangeText={onChange}
                      value={value}
                      editable={!isSubmitting}
                    />
                    <TouchableOpacity onPress={() => setShowPassword(!showPassword)} className="p-2 -mr-2">
                      {showPassword ? (
                        <EyeOff size={18} color={isDark ? '#CBD5E1' : '#64748B'} />
                      ) : (
                        <Eye size={18} color={isDark ? '#CBD5E1' : '#64748B'} />
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              />
              {errors.password && <Text className={`text-xs mt-1.5 font-medium ml-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{errors.password.message}</Text>}
            </View>

            {/* Remember Me & Forgot Password */}
            <View className="flex-row justify-between items-center mb-6">
              <TouchableOpacity
                className="flex-row items-center"
                onPress={() => setRememberMe(!rememberMe)}
                disabled={isSubmitting}
              >
                {rememberMe ? (
                  <CheckSquare size={18} color="#FB7185" />
                ) : (
                  <Square size={18} color="#94A3B8" />
                )}
                <Text className={`ml-2 text-xs font-medium ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>Remember Login</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={handleForgotPassword}>
                <Text className={`text-xs font-medium ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>Forgot Password?</Text>
              </TouchableOpacity>
            </View>

            {/* Login Button */}
            <TouchableOpacity
              onPress={handleSubmit(onSubmit)}
              disabled={isSubmitting}
              className={`h-12 rounded-xl justify-center items-center flex-row shadow-sm shadow-rose-200/60 ${isSubmitting ? 'bg-rose-200' : 'bg-rose-400 active:bg-rose-500'}`}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text className="text-white text-sm font-semibold mr-2">Sign In</Text>
                  <LogIn size={16} color="#FFFFFF" />
                </>
              )}
            </TouchableOpacity>

            {/* Quick Role Access Section */}
            <View className={`mt-6 border p-4 rounded-2xl ${isDark ? 'border-slate-600 bg-slate-800/60' : 'border-slate-200 bg-slate-50'}`}>
              <View className="flex-row items-center justify-between mb-3">
                <Text className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                  Quick Role Access
                </Text>
                <View className={`px-2.5 py-0.5 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-200/70'}`}>
                  <Text className={`text-[10px] font-semibold ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>3-Tier RBAC</Text>
                </View>
              </View>

              {[
                { name: 'Sanjay Gupta', sub: 'Managing Director • 9876543210', badge: 'ADMIN', mobile: '9876543210', img: require('../../assets/images/avatar-admin.png') },
                { name: 'Vikram Malhotra', sub: 'Team Leader • Delhi NCR (9876543212)', badge: 'TL NCR', mobile: '9876543212', img: require('../../assets/images/avatar-teamleader.png') },
                { name: 'Neha Kapoor', sub: 'Team Leader • West (9876543215)', badge: 'TL WEST', mobile: '9876543215', img: require('../../assets/images/avatar-teamleader.png') },
                { name: 'Amit Sharma', sub: 'Telecaller • NCR Team (9876543211)', badge: 'CALLER', mobile: '9876543211', img: require('../../assets/images/avatar-telecaller.png') }
              ].map((roleCard, idx) => (
                <TouchableOpacity
                  key={roleCard.mobile}
                  className={`flex-row items-center p-3 border rounded-xl shadow-xs ${
                    idx < 3 ? 'mb-2' : ''
                  } ${isDark ? 'bg-slate-700 border-slate-600 active:bg-slate-600' : 'bg-white border-slate-200/80 active:bg-slate-50'}`}
                  onPress={() => {
                    setValue('mobile', roleCard.mobile, { shouldValidate: true });
                    setValue('password', 'admin123', { shouldValidate: true });
                  }}
                >
                  <Image
                    source={roleCard.img}
                    style={{ width: 40, height: 40, borderRadius: 20, marginRight: 12, borderWidth: 1, borderColor: isDark ? '#64748B' : '#E2E8F0' }}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                  <View className="flex-1">
                    <Text className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-slate-800'}`}>{roleCard.name}</Text>
                    <Text className={`text-xs mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>{roleCard.sub}</Text>
                  </View>
                  <View className={`border px-2.5 py-1 rounded-md ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                    <Text className={`text-[10px] font-semibold ${isDark ? 'text-white' : 'text-slate-700'}`}>{roleCard.badge}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Footer */}
        <View className="items-center pt-4 pb-4">
          <Text className={`text-xs mb-1 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Need help accessing the panel?</Text>
          <Text className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>Contact System Administrator</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
