import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Modal, Alert, ActivityIndicator, RefreshControl, Platform } from 'react-native';
import { Image } from 'expo-image';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import { Plus, Search, Edit2, LogOut, CheckCircle2, User, Phone, Mail, CreditCard, Key, ShieldOff, Trash2, X } from 'lucide-react-native';
import OfflineBanner from '../../components/OfflineBanner';
import ScreenHeader from '../../components/ScreenHeader';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';

export default function TelecallerManagement() {
  const queryClient = useQueryClient();
  const { theme } = useThemeStore();
  const { user, token } = useAuthStore();
  const isDark = theme === 'dark';
  const isAdmin = user?.role === 'admin';

  const [modalVisible, setModalVisible] = useState(false);
  const [editingCaller, setEditingCaller] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Active' | 'On Leave' | 'Disabled'
  const [refreshing, setRefreshing] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');

  const isAdminOrTL = user?.role === 'admin' || user?.role === 'team_leader' || user?.role === 'manager';

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['telecallersList', user?.role],
    enabled: !!token && isAdminOrTL,
    queryFn: async () => {
      const response = await api.get('/telecallers');
      return response.data;
    },
    staleTime: 2 * 60 * 1000,
    placeholderData: (prev) => prev
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const addMutation = useMutation({
    mutationFn: (newTC) => api.post('/telecallers', newTC),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telecallersList'] });
      closeModal();
    },
    onError: (err) => setFormError(err.response?.data?.error || 'Failed to add telecaller.')
  });

  const editMutation = useMutation({
    mutationFn: ({ id, details }) => api.put(`/telecallers/${id}`, details),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['telecallersList'] });
      closeModal();
    },
    onError: (err) => setFormError(err.response?.data?.error || 'Failed to edit telecaller.')
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/telecallers/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['telecallersList'] }),
    onError: (err) => {
      const msg = err.response?.data?.error || 'Failed to delete telecaller.';
      if (Platform.OS === 'web') window.alert('Error: ' + msg);
      else Alert.alert('Error', msg);
    }
  });

  const toggleLeaveMutation = useMutation({
    mutationFn: ({ id, on_leave }) => api.patch(`/telecallers/${id}/leave`, { on_leave }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['telecallersList'] })
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/telecallers/${id}/status`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['telecallersList'] })
  });

  const openAddModal = () => {
    setEditingCaller(null);
    setName(''); setMobile(''); setEmail(''); setEmployeeId(''); setPassword(''); setFormError('');
    setModalVisible(true);
  };

  const openEditModal = (caller) => {
    setEditingCaller(caller);
    setName(caller.name); setMobile(caller.mobile); setEmail(caller.email); setEmployeeId(caller.employee_id); setPassword(''); setFormError('');
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setEditingCaller(null);
  };

  const handleFormSubmit = () => {
    setFormError('');
    if (!name || !mobile || !email || !employeeId) {
      setFormError('All general fields are required.');
      return;
    }
    if (!editingCaller && !password) {
      setFormError('Password is required for a new telecaller.');
      return;
    }
    const payload = {
      name,
      mobile,
      email,
      employee_id: employeeId,
      password: password || undefined
    };
    if (editingCaller) editMutation.mutate({ id: editingCaller.id, details: payload });
    else addMutation.mutate(payload);
  };

  const handleToggleLeave = (caller) => {
    const isCurrentlyOnLeave = caller.on_leave === true || caller.on_leave === 1;
    toggleLeaveMutation.mutate({ id: caller.id, on_leave: !isCurrentlyOnLeave });
  };

  const handleToggleStatus = (caller) => {
    const actionName = caller.status === 'active' ? 'disable' : 'enable';
    const nextStatus = caller.status === 'active' ? 'disabled' : 'active';
    if (Platform.OS === 'web') {
      if (window.confirm(`Are you sure you want to ${actionName} ${caller.name}?`)) {
        toggleStatusMutation.mutate({ id: caller.id, status: nextStatus });
      }
      return;
    }
    Alert.alert('Confirm Action', `Are you sure you want to ${actionName} ${caller.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: () => toggleStatusMutation.mutate({ id: caller.id, status: nextStatus }) }
    ]);
  };

  const handleDelete = (caller) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`Permanently delete ${caller.name}? Assigned leads will revert to Fresh.`)) {
        deleteMutation.mutate(caller.id);
      }
      return;
    }
    Alert.alert('Delete Telecaller', `Permanently delete ${caller.name}? Assigned leads will revert to Fresh.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(caller.id) }
    ]);
  };

  const allCallers = data?.telecallers || [];
  const filteredCallers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCallers.filter((c) => {
      const isOnLeave = c.on_leave === true || c.on_leave === 1;
      const isActive = c.status === 'active';
      if (statusFilter === 'Active' && (!isActive || isOnLeave)) return false;
      if (statusFilter === 'On Leave' && !isOnLeave) return false;
      if (statusFilter === 'Disabled' && isActive) return false;
      if (!q) return true;
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.mobile || '').includes(q) ||
        (c.employee_id || '').toLowerCase().includes(q) ||
        (c.team || '').toLowerCase().includes(q)
      );
    });
  }, [allCallers, searchQuery, statusFilter]);

  return (
    <View style={{ flex: 1 }} className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
      <OfflineBanner />

      <ScreenHeader
        title={isAdmin ? 'Manage Callers' : 'Team Callers'}
        subtitle="Monitor workload & shift availability"
        badge={`${filteredCallers.length} CALLERS`}
        isDark={isDark}
        rightActions={
          isAdmin ? (
            <TouchableOpacity
              onPress={openAddModal}
              className="flex-row items-center bg-rose-400 active:bg-rose-500 px-3.5 py-2.5 rounded-xl shadow-xs"
            >
              <Plus size={15} color="#FFFFFF" />
              <Text className="text-white text-xs font-semibold ml-1">Add</Text>
            </TouchableOpacity>
          ) : null
        }
      >
        <View className={`mt-3.5 flex-row items-center border rounded-xl px-3.5 h-11 ${isDark ? 'bg-slate-800 border-slate-600' : 'bg-slate-50 border-slate-200'}`}>
          <Search size={16} color={isDark ? '#CBD5E1' : '#64748B'} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            className={`flex-1 ml-2 text-xs font-medium ${isDark ? 'text-white' : 'text-slate-800'}`}
            placeholder="Search callers by name, ID or mobile..."
            placeholderTextColor="#94A3B8"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <X size={14} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </ScreenHeader>

      <View className="px-4 pt-3 pb-2">
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2">
            {['All', 'Active', 'On Leave', 'Disabled'].map((tab) => {
              const active = statusFilter === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  onPress={() => setStatusFilter(tab)}
                  className={`px-4 py-2 rounded-full border ${
                    active
                      ? 'bg-rose-400 border-rose-400'
                      : isDark
                        ? 'bg-slate-700 border-slate-600'
                        : 'bg-white border-slate-200'
                  }`}
                >
                  <Text className={`text-xs font-semibold ${active ? 'text-white' : isDark ? 'text-slate-200' : 'text-slate-600'}`}>
                    {tab}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>

      {isLoading && allCallers.length === 0 ? (
        <View className="flex-1 justify-center items-center">
          <ActivityIndicator size="large" color="#FB7185" />
          <Text className={`text-xs font-medium mt-3 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Loading team directory...</Text>
        </View>
      ) : error && allCallers.length === 0 ? (
        <View className="flex-1 justify-center items-center px-6">
          <Text className={`text-sm font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-800'}`}>Could not load callers</Text>
          <Text className={`text-xs text-center mb-5 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
            {error.response?.data?.error || error.message}
          </Text>
          <TouchableOpacity onPress={() => refetch()} className="bg-rose-400 active:bg-rose-500 px-6 py-2.5 rounded-xl">
            <Text className="text-white text-xs font-semibold">Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 6, paddingBottom: 110 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#FB7185" />}
        >
          {filteredCallers.length === 0 ? (
            <View className="py-16 items-center justify-center">
              <Image
                source={require('../../../assets/images/empty-leads.png')}
                style={{ width: 120, height: 120, marginBottom: 12 }}
                contentFit="contain"
                cachePolicy="memory-disk"
              />
              <Text className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>No Callers Found</Text>
              <Text className={`text-xs mt-1 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Try adjusting your search or filter selection.</Text>
            </View>
          ) : (
            filteredCallers.map((caller) => {
              const isActive = caller.status === 'active';
              const isOnLeave = caller.on_leave === 1 || caller.on_leave === true;
              const createdString = caller.createdAt || caller.created_at;
              const dateStr = createdString ? new Date(createdString).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A';

              return (
                <View
                  key={caller.id}
                  className={`rounded-2xl p-4 mb-3.5 border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}
                >
                  <View className="flex-row justify-between items-start mb-3.5">
                    <View className="flex-row items-center flex-1">
                      <Image
                        source={
                          caller.role === 'admin'
                            ? require('../../../assets/images/avatar-admin.png')
                            : caller.role === 'team_leader' || caller.role === 'manager'
                              ? require('../../../assets/images/avatar-teamleader.png')
                              : require('../../../assets/images/avatar-telecaller.png')
                        }
                        style={{ width: 46, height: 46, borderRadius: 23, marginRight: 12, borderWidth: 1.5, borderColor: isDark ? '#64748B' : '#E2E8F0' }}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                      <View className="flex-1">
                        <Text className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{caller.name}</Text>
                        <Text className={`text-xs mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                          ID: {caller.employee_id} • {caller.team || 'Sales Team'}
                        </Text>
                      </View>
                    </View>

                    <View className={`px-2.5 py-1 rounded-full border ml-2 ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                      <Text className={`text-[10px] font-bold ${isDark ? 'text-white' : isActive ? 'text-slate-700' : 'text-slate-500'}`}>
                        {isOnLeave ? 'On Leave' : isActive ? 'Active' : 'Disabled'}
                      </Text>
                    </View>
                  </View>

                  <View className={`flex-row justify-between rounded-xl p-3 mb-3.5 border ${isDark ? 'bg-slate-800/60 border-slate-600' : 'bg-slate-50 border-slate-200/80'}`}>
                    <View className="items-center flex-1">
                      <Text className={`text-[10px] font-semibold uppercase ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Assigned</Text>
                      <Text className={`text-sm font-bold mt-0.5 ${isDark ? 'text-white' : 'text-slate-800'}`}>{caller.assigned_leads_count || 0}</Text>
                    </View>
                    <View className={`items-center flex-1 border-x ${isDark ? 'border-slate-600' : 'border-slate-200'}`}>
                      <Text className={`text-[10px] font-semibold uppercase ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Interested</Text>
                      <Text className={`text-sm font-bold mt-0.5 ${isDark ? 'text-white' : 'text-slate-800'}`}>{caller.interested_leads_count || 0}</Text>
                    </View>
                    <View className="items-center flex-1">
                      <Text className={`text-[10px] font-semibold uppercase ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Closed</Text>
                      <Text className={`text-sm font-bold mt-0.5 ${isDark ? 'text-white' : 'text-slate-800'}`}>{caller.closed_leads_count || 0}</Text>
                    </View>
                  </View>

                  <View className="mb-3">
                    <View className="flex-row justify-between items-center mb-1.5">
                      <Text className={`text-xs font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Mobile Number</Text>
                      <Text className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{caller.mobile}</Text>
                    </View>
                    <View className="flex-row justify-between items-center">
                      <Text className={`text-xs font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Joined Date</Text>
                      <Text className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{dateStr}</Text>
                    </View>
                  </View>

                  {isAdmin && (
                    <View className={`flex-row flex-wrap gap-2 border-t pt-3 ${isDark ? 'border-slate-600' : 'border-slate-100'}`}>
                      <TouchableOpacity
                        onPress={() => openEditModal(caller)}
                        className={`flex-1 flex-row justify-center items-center py-2 rounded-xl border min-w-[70px] ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-white border-slate-200'}`}
                      >
                        <Edit2 size={13} color={isDark ? '#E2E8F0' : '#64748B'} />
                        <Text className={`font-semibold text-xs ml-1.5 ${isDark ? 'text-white' : 'text-slate-700'}`}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleToggleLeave(caller)}
                        className={`flex-1 flex-row justify-center items-center py-2 rounded-xl border min-w-[70px] ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-white border-slate-200'}`}
                      >
                        {isOnLeave ? <CheckCircle2 size={13} color={isDark ? '#E2E8F0' : '#64748B'} /> : <LogOut size={13} color={isDark ? '#E2E8F0' : '#64748B'} />}
                        <Text className={`font-semibold text-xs ml-1.5 ${isDark ? 'text-white' : 'text-slate-700'}`}>{isOnLeave ? 'Resume' : 'Leave'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleToggleStatus(caller)}
                        className={`flex-1 flex-row justify-center items-center py-2 rounded-xl border min-w-[70px] ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-white border-slate-200'}`}
                      >
                        <ShieldOff size={13} color={isDark ? '#E2E8F0' : '#64748B'} />
                        <Text className={`font-semibold text-xs ml-1.5 ${isDark ? 'text-white' : 'text-slate-700'}`}>{isActive ? 'Disable' : 'Enable'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDelete(caller)}
                        className={`flex-1 flex-row justify-center items-center py-2 rounded-xl border min-w-[70px] ${isDark ? 'bg-slate-800 border-slate-600' : 'bg-slate-50 border-slate-200'}`}
                      >
                        <Trash2 size={13} color={isDark ? '#E2E8F0' : '#64748B'} />
                        <Text className={`font-semibold text-xs ml-1.5 ${isDark ? 'text-white' : 'text-slate-700'}`}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      <Modal visible={modalVisible} transparent={true} animationType="slide" onRequestClose={closeModal}>
        <View className="flex-1 justify-end bg-slate-800/45">
          <View className={`rounded-t-3xl p-6 h-[85%] ${isDark ? 'bg-slate-800 border-t border-slate-700' : 'bg-white'}`}>
            <View className="flex-row justify-between items-center mb-6">
              <Text className={`text-xl font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                {editingCaller ? 'Edit Telecaller' : 'Add Telecaller'}
              </Text>
              <TouchableOpacity onPress={closeModal} className={`w-9 h-9 rounded-full justify-center items-center ${isDark ? 'bg-slate-700' : 'bg-slate-100'}`}>
                <X size={18} color={isDark ? '#E2E8F0' : '#475569'} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {formError ? (
                <Text className="text-slate-700 bg-slate-100 border border-slate-200 p-3 rounded-xl text-xs mb-4 font-bold">{formError}</Text>
              ) : null}

              {[
                { label: 'Full Name', value: name, onChange: setName, placeholder: 'e.g. Rahul Singh', Icon: User, keyboard: 'default' },
                { label: 'Mobile Number', value: mobile, onChange: setMobile, placeholder: 'e.g. 9876543210', Icon: Phone, keyboard: 'numeric' },
                { label: 'Email Address', value: email, onChange: setEmail, placeholder: 'e.g. rahul@kisanconnect.com', Icon: Mail, keyboard: 'email-address', autoCap: 'none' },
                { label: 'Employee ID', value: employeeId, onChange: setEmployeeId, placeholder: 'e.g. TC-101', Icon: CreditCard, autoCap: 'characters' }
              ].map((field, i) => {
                const FieldIcon = field.Icon;
                return (
                  <View key={i} className="mb-4">
                    <Text className={`text-xs font-bold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{field.label}</Text>
                    <View className={`flex-row items-center border rounded-xl px-3 h-12 ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'}`}>
                      <FieldIcon size={16} color={isDark ? '#CBD5E1' : '#64748B'} />
                      <TextInput
                        className={`flex-1 ml-2.5 text-sm ${isDark ? 'text-white' : 'text-slate-800'}`}
                        placeholder={field.placeholder}
                        placeholderTextColor="#94A3B8"
                        keyboardType={field.keyboard || 'default'}
                        autoCapitalize={field.autoCap || 'sentences'}
                        value={field.value}
                        onChangeText={field.onChange}
                      />
                    </View>
                  </View>
                );
              })}

              <View className="mb-6">
                <Text className={`text-xs font-bold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  {editingCaller ? 'New Password (Leave blank to keep current)' : 'Password'}
                </Text>
                <View className={`flex-row items-center border rounded-xl px-3 h-12 ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'}`}>
                  <Key size={16} color={isDark ? '#CBD5E1' : '#64748B'} />
                  <TextInput
                    className={`flex-1 ml-2.5 text-sm ${isDark ? 'text-white' : 'text-slate-800'}`}
                    placeholder="••••••••"
                    placeholderTextColor="#94A3B8"
                    secureTextEntry
                    value={password}
                    onChangeText={setPassword}
                  />
                </View>
              </View>

              <TouchableOpacity
                onPress={handleFormSubmit}
                className="bg-rose-400 active:bg-rose-500 h-13 py-4 rounded-xl justify-center items-center shadow-sm shadow-rose-200/60 mb-10"
              >
                <Text className="text-white text-sm font-bold">
                  {editingCaller ? 'Save Changes' : 'Create Telecaller'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
