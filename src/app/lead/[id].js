import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  AppState,
  Switch,
  Platform
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../../services/api';
import {
  ChevronLeft,
  RefreshCcw,
  MapPin,
  Briefcase,
  PhoneCall,
  Clock,
  MessageCircle,
  X,
  Send,
  Calendar,
  Flame,
  Sun,
  Snowflake,
  Copy,
  Check,
  CircleCheck,
  ChevronDown,
  ChevronUp,
  Tag,
  Pencil,
  TriangleAlert,
  Share2,
  Paperclip,
  FileText,
  Upload,
  ExternalLink,
  Play,
  Square,
  Volume2,
  Award,
  Ban
} from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Audio } from 'expo-av';
import OfflineBanner from '../../components/OfflineBanner';
import CallModal, { PRIMARY_STATUSES, CALL_DISPOSITIONS, QUICK_REMARK_TAGS } from '../../components/CallModal';
import SimpleCalendarModal from '../../components/SimpleCalendarModal';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';

// Safe local date formatting utilities (immune to UTC date-shift bugs)
const formatLocalDate = (d) => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

const formatLocalTime = (d) => {
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
};

export default function LeadDetails() {
  const { id, powerQueue } = useLocalSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, token } = useAuthStore();
  const { theme } = useThemeStore();
  const isDark = theme === 'dark';
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 14 : Math.max(insets.top + 6, 24);
  const bottomPad = Platform.OS === 'web' ? 14 : Math.max(insets.bottom, 14);

  // Screen Form State (The 1-Screen Workbench)
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedDisposition, setSelectedDisposition] = useState('');
  const [remarks, setRemarks] = useState('');
  const [durationSec, setDurationSec] = useState('0');
  const [scheduleFollowup, setScheduleFollowup] = useState(false);
  const [followupDate, setFollowupDate] = useState('');
  const [followupTime, setFollowupTime] = useState('');
  const [followupPriority, setFollowupPriority] = useState('Medium');
  const [selectedTags, setSelectedTags] = useState([]);
  const [formError, setFormError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedNumber, setCopiedNumber] = useState(false);
  const [copiedAltNumber, setCopiedAltNumber] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // UI Accordion / Modals
  const [statusCategory, setStatusCategory] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'UNREACHED' | 'WON' | 'CLOSED'
  const [showMetadataDetails, setShowMetadataDetails] = useState(false);
  const [showDocuments, setShowDocuments] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [timelineFilter, setTimelineFilter] = useState('ALL'); // 'ALL' | 'CALLS' | 'FOLLOWUPS'
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [calendarModalVisible, setCalendarModalVisible] = useState(false);
  const [callModalFallbackVisible, setCallModalFallbackVisible] = useState(false);

  // Lead Edit Form State
  const [editForm, setEditForm] = useState({
    name: '',
    mobile: '',
    alternate_mobile: '',
    email: '',
    city: '',
    state: '',
    business_type: '',
    product_interest: '',
    priority: 'Normal'
  });

  // Call tracking refs
  const callStartedAtRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);
  const scrollViewRef = useRef(null);
  const remarksInputRef = useRef(null);
  const soundRef = useRef(null);
  const [playingAudioUrl, setPlayingAudioUrl] = useState(null);

  // Audio Playback Handler for Call Recordings (Requirement 5)
  const handleToggleAudioPlayback = async (recordingUrl) => {
    try {
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
        if (playingAudioUrl === recordingUrl) {
          setPlayingAudioUrl(null);
          return;
        }
      }

      if (!recordingUrl) return;
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
        });
      } catch {}
      const fullUrl = getDocumentFullUrl(recordingUrl);
      setPlayingAudioUrl(recordingUrl);
      const { sound } = await Audio.Sound.createAsync(
        { uri: fullUrl },
        { shouldPlay: true }
      );
      soundRef.current = sound;
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) {
          setPlayingAudioUrl(null);
          soundRef.current = null;
        }
      });
    } catch (e) {
      console.log('Audio playback error:', e.message);
      setPlayingAudioUrl(null);
      Alert.alert('Playback Notice', 'Audio recording could not be streamed.');
    }
  };

  useEffect(() => {
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync().catch(() => {});
      }
    };
  }, []);

  // Fetch Lead Details
  const { data: leadData, isLoading, refetch } = useQuery({
    queryKey: ['leadDetails', id],
    enabled: !!id && !!token,
    queryFn: async () => {
      const response = await api.get(`/leads/${id}`);
      return response.data;
    },
    staleTime: 60 * 1000,
    placeholderData: (prev) => prev
  });

  const lead = leadData?.lead || {};
  const calls = leadData?.calls || [];
  const followups = leadData?.followups || [];
  const timeline = leadData?.timeline || [];
  const agentName = user?.name || 'Sales Executive';

  // Sync initial lead data into form
  useEffect(() => {
    if (lead && (lead.id || lead._id)) {
      if (!selectedStatus) {
        setSelectedStatus(lead.status || 'Contacted');
      }
      if (!selectedDisposition) {
        setSelectedDisposition(lead.call_disposition || '');
      }
      if (!remarks && lead.remarks) {
        setRemarks(lead.remarks);
      }
      if (lead.tags && Array.isArray(lead.tags) && selectedTags.length === 0) {
        setSelectedTags(lead.tags);
      }
    }
  }, [lead]);

  // Listen for return from Phone Dialer to auto-calculate call duration
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextAppState === 'active' &&
        callStartedAtRef.current
      ) {
        const elapsedSec = Math.max(5, Math.round((Date.now() - callStartedAtRef.current) / 1000));
        callStartedAtRef.current = null;
        setDurationSec(String(elapsedSec));
        // If status was 'New' or 'Fresh Lead', auto-advance to Contacted
        if (selectedStatus === 'New' || selectedStatus === 'Fresh Lead' || !selectedStatus) {
          setSelectedStatus('Contacted');
        }
      }
      appStateRef.current = nextAppState;
    });

    return () => subscription.remove();
  }, [selectedStatus]);

  // Mutation: Save Call Log, Status, Disposition, Remarks, and Followup
  const saveCallMutation = useMutation({
    mutationFn: (payload) => api.post('/calls', payload),
    onSuccess: async () => {
      setSaveSuccess(true);
      setFormError('');
      queryClient.invalidateQueries({ queryKey: ['leadDetails', id] });
      queryClient.invalidateQueries({ queryKey: ['telecallerDashboardStats'] });
      queryClient.invalidateQueries({ queryKey: ['telecallerLeadsList'] });
      queryClient.invalidateQueries({ queryKey: ['powerQueue'] });
      queryClient.invalidateQueries({ queryKey: ['telecallerFollowups'] });

      // Power queue progression
      if (powerQueue === '1') {
        try {
          const qRes = await api.get('/leads/power-queue');
          const nextLead = qRes.data?.queue?.find((item) => String(item.id || item._id) !== String(id));
          if (nextLead) {
            setTimeout(() => {
              router.replace(`/lead/${nextLead.id || nextLead._id}?powerQueue=1`);
            }, 500);
            return;
          }
        } catch {}
      }

      // Smooth auto-navigation back to lead list after 700ms visual confirmation
      setTimeout(() => {
        if (router.canGoBack && router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(telecaller)/lead-list');
        }
      }, 700);
    },
    onError: (err) => {
      const msg = err?.response?.data?.error || err.message || 'Failed to save call disposition';
      setFormError(msg);
      setSaveSuccess(false);
      Alert.alert('Save Error', msg);
    }
  });

  // Mutation: Edit Lead Profile
  const editLeadMutation = useMutation({
    mutationFn: (payload) => api.put(`/leads/${id}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leadDetails', id] });
      queryClient.invalidateQueries({ queryKey: ['telecallerLeadsList'] });
      setEditModalVisible(false);
      Alert.alert('Updated', 'Lead profile updated successfully.');
    },
    onError: (err) => {
      Alert.alert('Update Failed', err?.response?.data?.error || err.message);
    }
  });

  // Mutation: Quick Priority Toggle
  const updatePriorityMutation = useMutation({
    mutationFn: (newPriority) => api.put(`/leads/${id}`, { priority: newPriority }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leadDetails', id] });
    }
  });

  // Mutation: Mark Invalid / Fake / Wrong Number (Requirement 9)
  const markInvalidMutation = useMutation({
    mutationFn: (reason) => api.patch(`/leads/${id}/mark-invalid`, { reason, remarks: `Marked by ${agentName}` }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['leadDetails', id] });
      queryClient.invalidateQueries({ queryKey: ['telecallerLeadsList'] });
      Alert.alert('Status Updated', res.data?.message || 'Lead marked as invalid.');
    }
  });

  // Handle 1-Click Phone Call
  const handleStartPhoneCall = (phoneNumber) => {
    if (!phoneNumber) {
      Alert.alert('Error', 'Mobile number not available for this lead.');
      return;
    }
    const cleanNumber = String(phoneNumber).replace(/\D/g, '').slice(-10);
    if (!cleanNumber || cleanNumber.length < 10) {
      Alert.alert('Invalid Number', 'Please check mobile number format (must be 10 digits).');
      return;
    }
    callStartedAtRef.current = Date.now();
    Linking.openURL(`tel:${cleanNumber}`).catch(() => {
      setDurationSec('45');
      Alert.alert('Notice', 'Dialer could not be launched directly (simulator/test device). Duration set to 45s.');
    });
  };

  // Document Helpers & Upload via Multipart (Requirement 2)
  const getDocumentFullUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    const baseUrl = api.defaults.baseURL || '';
    const rootHost = baseUrl.replace(/\/api\/?$/, '');
    return `${rootHost}${url.startsWith('/') ? '' : '/'}${url}`;
  };

  const handlePickAndUploadDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'application/pdf'],
        copyToCacheDirectory: true
      });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const asset = res.assets[0];
      setUploadingDoc(true);

      const formData = new FormData();
      formData.append('file', {
        uri: asset.uri,
        name: asset.name || `doc_${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg'
      });
      formData.append('name', asset.name || 'Document');

      await api.post(`/leads/${id}/upload-file`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      await refetch();
      Alert.alert('Document Uploaded', `${asset.name || 'Document'} attached to lead successfully.`);
    } catch (err) {
      Alert.alert('Upload Error', err?.response?.data?.error || err.message || 'Failed to upload document');
    } finally {
      setUploadingDoc(false);
    }
  };

  // Handle 1-Click WhatsApp with Native Deep-link & Web Fallback
  const handleSendWhatsApp = (customTemplate, targetNumber) => {
    const rawNumber = targetNumber || lead.mobile;
    const cleanPhone = String(rawNumber || '').replace(/\D/g, '').slice(-10);
    if (!cleanPhone || cleanPhone.length < 10) {
      Alert.alert('Invalid Phone', 'Lead does not have a valid 10-digit mobile number.');
      return;
    }

    const defaultMsg = `Namaste ${lead.name || 'Sir/Madam'} ji! KisanConnect me inquiry karne ke liye dhanyawad (${lead.product_interest || 'Products'}). Main ${agentName} bol raha hoon. Aapko details aur rate list bhej raha hoon.`;
    const msgToSend = customTemplate || defaultMsg;
    const encoded = encodeURIComponent(msgToSend);

    const nativeUrl = `whatsapp://send?phone=91${cleanPhone}&text=${encoded}`;
    const webUrl = `https://wa.me/91${cleanPhone}?text=${encoded}`;

    Linking.canOpenURL(nativeUrl)
      .then((supported) => {
        if (supported) {
          return Linking.openURL(nativeUrl);
        } else {
          return Linking.openURL(webUrl);
        }
      })
      .catch(() => {
        Linking.openURL(webUrl).catch(() => {
          Alert.alert('Error', 'Could not open WhatsApp on this device.');
        });
      });
  };

  // Quick WhatsApp Templates (Pre-filled, Personalized)
  const quickTemplates = [
    {
      title: 'Welcome & Rates',
      text: `Namaste ${lead.name || 'Sir/Madam'} ji! KisanConnect me inquiry ke liye dhanyawad (${lead.product_interest || 'Product'}). Main ${agentName} bol raha hoon. Rate list bhej raha hoon.`
    },
    {
      title: 'Call Not Connected',
      text: `Namaste ${lead.name || 'Sir/Madam'} ji, humne aapko KisanConnect inquiry ke liye call kiya tha par sampark nahi ho paya. Kripya free hokar call back karein. - ${agentName}`
    },
    {
      title: 'Catalog & Margin',
      text: `Namaste ${lead.name || 'Sir/Madam'} ji! ${lead.city || 'Aapke shehar'} ke liye KisanConnect margin sheet aur catalog share kar raha hoon. - ${agentName}`
    },
    {
      title: 'Follow-up & Order',
      text: `Hello ${lead.name || 'Sir/Madam'} ji, jaisa humari baat hui, aapki requirement note kar li gayi hai. Kisi bhi sahayata ke liye batayein. - ${agentName}`
    },
    {
      title: 'Distributor Proposal',
      text: `Namaste ${lead.name || 'Sir/Madam'} ji, KisanConnect Distributorship ke bare me discussion ke liye details share ki ja rahi hain. - ${agentName}`
    }
  ];

  // Status selection handler
  const handleSelectStatus = (statusObj) => {
    setSelectedStatus(statusObj.value);
    setFormError('');
    if (statusObj.triggersFollowup) {
      setScheduleFollowup(true);
      if (!followupDate) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        setFollowupDate(formatLocalDate(tomorrow));
      }
      if (!followupTime) {
        setFollowupTime('11:00');
      }
    }
  };

  // Disposition selection handler
  const handleSelectDisposition = (disp) => {
    setSelectedDisposition(disp);
    setFormError('');
    if (disp === 'Callback requested' || disp === 'Call back requested') {
      setScheduleFollowup(true);
      if (!followupDate) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        setFollowupDate(formatLocalDate(tomorrow));
      }
      if (!followupTime) {
        setFollowupTime('11:00');
      }
    }
  };

  // Quick remark chip click
  const handleQuickRemarkChip = (chipText) => {
    setFormError('');
    if (!remarks.trim()) {
      setRemarks(chipText);
    } else if (!remarks.includes(chipText)) {
      setRemarks(`${remarks.trim()}, ${chipText}`);
    }
  };

  // Quick date chips
  const handleQuickDate = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    setFollowupDate(formatLocalDate(d));
  };

  // Quick time chips
  const handleQuickTime = (minutesToAdd) => {
    const d = new Date();
    d.setMinutes(d.getMinutes() + minutesToAdd);
    if (!followupDate) {
      setFollowupDate(formatLocalDate(d));
    }
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    setFollowupTime(`${hours}:${minutes}`);
  };

  const handleSetSpecificTime = (timeStr) => {
    setFollowupTime(timeStr);
    if (!followupDate) {
      setFollowupDate(formatLocalDate(new Date()));
    }
  };

  // 1-Tap Save & Complete Action
  const handleSaveAndComplete = async () => {
    setFormError('');

    // Active status with fallback to lead status or 'Contacted'
    const activeStatus = selectedStatus || lead.status || 'Contacted';
    const activeDisposition = selectedDisposition || lead.call_disposition || '';

    // Smart auto-filled remarks if telecaller hasn't typed anything (True 1-Tap Execution)
    const activeRemarks = (remarks || '').trim() || `${activeDisposition ? `${activeDisposition} - ` : ''}Customer interaction logged for ${activeStatus}`;

    // Auto-schedule date/time fallback if follow-up switch is enabled
    let effectiveFollowupDate = null;
    let effectiveFollowupTime = null;
    if (scheduleFollowup) {
      if (!followupDate) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        effectiveFollowupDate = formatLocalDate(tomorrow);
        setFollowupDate(effectiveFollowupDate);
      } else {
        effectiveFollowupDate = followupDate;
      }
      effectiveFollowupTime = followupTime || '11:00';
      if (!followupTime) setFollowupTime('11:00');
    }

    const parsedDuration = Math.max(0, parseInt(durationSec, 10) || 0);
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - parsedDuration * 1000);

    const targetLeadId = lead?.id || lead?._id || id;

    const payload = {
      lead_id: targetLeadId,
      status: activeStatus,
      disposition: activeDisposition,
      remarks: activeRemarks,
      notes: activeRemarks,
      duration: parsedDuration,
      start_time: startTime.toISOString(),
      end_time: endTime.toISOString(),
      tags: selectedTags,
      followupDate: effectiveFollowupDate,
      followupTime: effectiveFollowupTime,
      followupReason: activeDisposition || activeStatus || 'Scheduled follow-up',
      followupPriority,
      followupNotes: scheduleFollowup ? (activeRemarks || `Follow-up on ${activeStatus}`) : null
    };

    saveCallMutation.mutate(payload);
  };

  // Copy Phone Number
  const copyPhoneNumber = (num, isAlt = false) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(num).catch(() => {});
    }
    if (isAlt) {
      setCopiedAltNumber(true);
      setTimeout(() => setCopiedAltNumber(false), 2000);
    } else {
      setCopiedNumber(true);
      setTimeout(() => setCopiedNumber(false), 2000);
    }
  };

  // Safe Back Navigation (immune to GO_BACK not handled error)
  const handleGoBack = () => {
    if (router.canGoBack && router.canGoBack()) {
      router.back();
    } else {
      if (user?.role === 'admin') {
        router.replace('/(admin)/leads');
      } else {
        router.replace('/(telecaller)/lead-list');
      }
    }
  };

  // Open Edit Modal
  const openEditModal = () => {
    setEditForm({
      name: lead.name || '',
      mobile: lead.mobile || '',
      alternate_mobile: lead.alternate_mobile || '',
      email: lead.email || '',
      city: lead.city || '',
      state: lead.state || '',
      business_type: lead.business_type || '',
      product_interest: lead.product_interest || '',
      priority: lead.priority || 'Normal'
    });
    setEditModalVisible(true);
  };

  const getInitials = (name) => {
    if (!name) return 'L';
    const parts = name.trim().split(' ');
    if (parts.length > 1) return (parts[0][0] + parts[1][0]).toUpperCase();
    return parts[0][0].toUpperCase();
  };

  const formatDuration = (sec) => {
    const mins = Math.floor((sec || 0) / 60);
    const rem = (sec || 0) % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  // Priority Visuals
  const getPriorityStyle = (priorityStr) => {
    const p = String(priorityStr || '').toLowerCase();
    if (p.includes('hot') || p.includes('vip') || p.includes('high')) {
      return {
        label: 'HOT LEAD',
        icon: Flame,
        color: '#334155',
        bg: '#F1F5F9',
        border: '#CBD5E1'
      };
    }
    if (p.includes('cold') || p.includes('low')) {
      return {
        label: 'COLD LEAD',
        icon: Snowflake,
        color: '#475569',
        bg: '#F1F5F9',
        border: '#CBD5E1'
      };
    }
    return {
      label: 'WARM LEAD',
      icon: Sun,
      color: '#334155',
      bg: '#F1F5F9',
      border: '#CBD5E1'
    };
  };

  if (isLoading && !leadData) {
    return (
      <View className={`flex-1 justify-center items-center ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
        <ActivityIndicator size="large" color="#FB7185" />
        <Text className={`mt-3 font-bold text-xs ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>Loading Lead Command Screen...</Text>
      </View>
    );
  }

  const priorityStyle = getPriorityStyle(lead.priority);
  const PriorityIcon = priorityStyle.icon;

  // Meta Custom Questions parsing
  let customFieldsEntries = [];
  if (lead.custom_fields) {
    if (typeof lead.custom_fields === 'object' && !Array.isArray(lead.custom_fields)) {
      customFieldsEntries = Object.entries(lead.custom_fields);
    } else if (typeof lead.custom_fields === 'string') {
      try {
        const parsed = JSON.parse(lead.custom_fields);
        if (parsed && typeof parsed === 'object') {
          customFieldsEntries = Object.entries(parsed);
        }
      } catch {}
    }
  }

  // Cleaned phone numbers for dialing & deep links
  const cleanMobile = String(lead.mobile || '').replace(/\D/g, '').slice(-10);
  const cleanAltMobile = String(lead.alternate_mobile || '').replace(/\D/g, '').slice(-10);
  const displayMobile = cleanMobile ? `+91 ${cleanMobile}` : (lead.mobile || 'No Mobile');
  const displayAltMobile = cleanAltMobile ? `+91 ${cleanAltMobile}` : lead.alternate_mobile;

  // Filter timeline items
  const filteredTimeline = timeline.filter((item) => {
    if (timelineFilter === 'CALLS') return item.type === 'CALL';
    if (timelineFilter === 'FOLLOWUPS') return item.type === 'FOLLOWUP';
    return true;
  });

  return (
    <View className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
      <OfflineBanner />

      {/* TOP COMPACT HEADER */}
      <View
        style={{ paddingTop: topPad }}
        className={`border-b pb-3 z-10 px-4 shadow-xs ${
          isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200'
        }`}
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center flex-1 pr-2">
            <TouchableOpacity
              onPress={handleGoBack}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className={`mr-3 p-2 rounded-xl border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}
            >
              <ChevronLeft color={isDark ? '#E2E8F0' : '#475569'} size={20} />
            </TouchableOpacity>
            <View className="flex-1">
              <View className="flex-row items-center">
                <Text className={`text-[16px] font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`} numberOfLines={1}>
                  {lead.name ? `${lead.name}` : 'Lead Details'}
                </Text>
                {lead.lead_id && (
                  <View className={`ml-2 border px-2 py-0.5 rounded-md ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                    <Text className={`text-[10px] font-mono font-bold ${isDark ? 'text-white' : 'text-slate-700'}`}>{lead.lead_id}</Text>
                  </View>
                )}
              </View>
              <Text className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                {powerQueue === '1' ? '⚡ Power Queue Active' : 'Lead Workbench & Interaction Form'}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-1.5">
            <TouchableOpacity
              onPress={() => refetch()}
              className={`p-2 rounded-xl border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}
            >
              <RefreshCcw color={isDark ? '#E2E8F0' : '#475569'} size={15} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={openEditModal}
              className={`p-2 rounded-xl border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}
            >
              <Pencil color={isDark ? '#E2E8F0' : '#475569'} size={15} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* MAIN SCROLLABLE CONTENT (1-SCREEN MINIMUM-CLICKS WORKBENCH) */}
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={{ padding: 14, paddingBottom: 110 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ========================================================== */}
        {/* CARD 1: CUSTOMER PROFILE & DIRECT CALL / WHATSAPP         */}
        {/* ========================================================== */}
        <View className={`rounded-3xl p-4 mb-3.5 shadow-xs border ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/80'}`}>
          {/* Top Row: Score, Priority Badge & Badges */}
          <View className="flex-row items-center justify-between mb-3 pb-2.5 border-b border-slate-100">
            <View className="flex-row items-center gap-1.5 flex-wrap flex-1 pr-2">
              <View className="px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 flex-row items-center">
                <Award size={11} color="#64748B" />
                <Text className="text-[10px] font-bold text-slate-700 ml-1">Score: {lead.quality_score || 50}</Text>
              </View>

              <TouchableOpacity
                onPress={() => {
                  const nextP = lead.priority === 'Hot' ? 'Warm' : lead.priority === 'Warm' ? 'Cold' : 'Hot';
                  updatePriorityMutation.mutate(nextP);
                }}
                className="px-2.5 py-0.5 rounded-full flex-row items-center border"
                style={{ backgroundColor: priorityStyle.bg, borderColor: priorityStyle.border }}
              >
                <PriorityIcon size={11} color={priorityStyle.color} />
                <Text className="text-[10px] font-bold ml-1 uppercase" style={{ color: priorityStyle.color }}>
                  {priorityStyle.label}
                </Text>
              </TouchableOpacity>

              {lead.status && (
                <View className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200">
                  <Text className="text-[9px] font-bold text-rose-600 uppercase">{lead.status}</Text>
                </View>
              )}
            </View>

            <TouchableOpacity
              onPress={() => {
                Alert.alert(
                  'Mark Lead as Invalid',
                  'Choose invalidity category:',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Wrong Number', onPress: () => markInvalidMutation.mutate('Wrong Number') },
                    { text: 'Fake / Invalid Lead', onPress: () => markInvalidMutation.mutate('Invalid Lead') }
                  ]
                );
              }}
              className="p-1.5 bg-slate-100 rounded-full border border-slate-200 flex-row items-center px-2"
            >
              <Ban size={11} color="#475569" />
              <Text className="text-[10px] font-bold text-slate-600 ml-1">Invalid</Text>
            </TouchableOpacity>
          </View>

          {/* Customer Profile: Full Width Avatar + Full Name */}
          <View className="flex-row items-center mb-3 w-full">
            <Image
              source={require('../../../assets/images/avatar-customer.png')}
              style={{ width: 48, height: 48, borderRadius: 24, marginRight: 12, borderWidth: 1.5, borderColor: '#E2E8F0', flexShrink: 0 }}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text className="text-[18px] font-bold text-slate-800 leading-snug" numberOfLines={2}>
                {lead.name || 'Unnamed Prospect'}
              </Text>
              <View className="flex-row items-center mt-1 flex-wrap gap-1.5">
                <View className="flex-row items-center">
                  <MapPin size={12} color="#64748B" />
                  <Text className="text-xs font-semibold text-slate-500 ml-1">
                    {lead.city ? `${lead.city}${lead.state ? `, ${lead.state}` : ''}` : 'Location N/A'}
                  </Text>
                </View>
                <Text className="text-slate-300">•</Text>
                <Text className="text-xs font-bold text-slate-700">
                  {lead.product_interest || lead.course_interest || 'Inquiry'}
                </Text>
              </View>
            </View>
          </View>

          {/* DEDICATED PHONE BAR (Guaranteed Single Line, No Wrapping!) */}
          <View className="bg-slate-50 rounded-2xl p-3 mb-3 border border-slate-200/80">
            <View className="flex-row justify-between items-center">
              <View className="flex-row items-center flex-1 mr-2">
                <View className="w-7 h-7 rounded-full bg-slate-200/80 items-center justify-center mr-2">
                  <PhoneCall size={13} color="#475569" />
                </View>
                <Text className="text-[14px] font-bold text-slate-800 tracking-wide">{displayMobile}</Text>
                <TouchableOpacity onPress={() => copyPhoneNumber(cleanMobile || lead.mobile, false)} className="ml-2 p-1 bg-white rounded-lg border border-slate-200">
                  {copiedNumber ? <Check size={12} color="#10B981" /> : <Copy size={12} color="#64748B" />}
                </TouchableOpacity>
                {copiedNumber && <Text className="text-[10px] font-bold text-emerald-600 ml-1">Copied!</Text>}
              </View>

              <View className="bg-slate-200/80 px-2.5 py-1 rounded-lg">
                <Text className="text-[10px] font-bold text-slate-700">
                  Attempt #{lead.call_attempts || calls.length || 0}
                </Text>
              </View>
            </View>

            {/* Alternate Phone Row (if available) */}
            {cleanAltMobile ? (
              <View className="mt-2.5 pt-2 border-t border-slate-200/60 flex-row justify-between items-center">
                <Text className="text-[11px] font-semibold text-slate-600">
                  Alt: <Text className="font-bold text-slate-800">+91 {cleanAltMobile}</Text>
                </Text>
                <View className="flex-row items-center gap-1.5">
                  <TouchableOpacity
                    onPress={() => handleStartPhoneCall(cleanAltMobile)}
                    className="bg-white px-2.5 py-1 rounded-lg flex-row items-center border border-slate-200 shadow-xs"
                  >
                    <PhoneCall size={10} color="#475569" />
                    <Text className="text-[10px] font-bold text-slate-700 ml-1">Dial Alt</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleSendWhatsApp(null, cleanAltMobile)}
                    className="bg-[#25D366] px-2 py-1 rounded-lg flex-row items-center"
                  >
                    <MessageCircle size={11} color="#ffffff" />
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </View>

          {/* 1-CLICK CALL NOW & WHATSAPP BUTTONS */}
          <View className="flex-row gap-2.5 mb-2.5">
            <TouchableOpacity
              onPress={() => handleStartPhoneCall(cleanMobile || lead.mobile)}
              className="flex-1 bg-rose-400 active:bg-rose-500 py-3.5 rounded-2xl flex-row justify-center items-center shadow-sm shadow-rose-200/60"
            >
              <PhoneCall size={18} color="#FFFFFF" />
              <View className="ml-2">
                <Text className="text-white text-[13px] font-bold tracking-wider uppercase">CALL NOW</Text>
                <Text className="text-white/90 text-[10px] font-semibold">{displayMobile}</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => handleSendWhatsApp()}
              className="w-[42%] bg-[#25D366] py-3.5 rounded-2xl flex-row justify-center items-center shadow-sm active:bg-emerald-600"
            >
              <MessageCircle size={18} color="#ffffff" />
              <View className="ml-1.5">
                <Text className="text-white text-[13px] font-bold tracking-wider uppercase">WHATSAPP</Text>
                <Text className="text-white/80 text-[10px] font-bold">1-Click Chat</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Quick 1-Tap WhatsApp Templates */}
          <View className="pt-2 border-t border-slate-100">
            <Text className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              1-Tap WhatsApp Templates (Instant Send):
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
              {quickTemplates.map((tpl, idx) => (
                <TouchableOpacity
                  key={idx}
                  onPress={() => handleSendWhatsApp(tpl.text)}
                  className="mr-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 flex-row items-center active:bg-slate-100"
                >
                  <Send size={11} color="#475569" />
                  <Text className="text-[11px] font-semibold text-slate-700 ml-1.5">{tpl.title}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>

          {/* Source & Meta Attribution Bar */}
          <TouchableOpacity
            onPress={() => setShowMetadataDetails(!showMetadataDetails)}
            className="mt-2.5 pt-2 border-t border-slate-100 flex-row justify-between items-center"
          >
            <View className="flex-row items-center">
              <Share2 size={12} color="#64748B" />
              <Text className="text-[11px] font-bold text-slate-600 ml-1.5">
                Source: <Text className="font-bold text-slate-800">{lead.lead_source || 'Meta Lead Ads'}</Text>
                {customFieldsEntries.length > 0 ? ` • ${customFieldsEntries.length} Meta Answers` : ''}
              </Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-[10px] font-bold text-slate-400 mr-1">
                {showMetadataDetails ? 'Hide Info' : 'View Info'}
              </Text>
              {showMetadataDetails ? <ChevronUp size={14} color="#64748B" /> : <ChevronDown size={14} color="#64748B" />}
            </View>
          </TouchableOpacity>

          {/* Collapsible Metadata Details */}
          {showMetadataDetails && (
            <View className="mt-2.5 pt-2.5 border-t border-slate-100 bg-slate-50 p-3 rounded-2xl">
              {(lead.campaign_name || lead.adset_name || lead.ad_name || lead.utm_campaign) && (
                <View className="mb-2">
                  <Text className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Campaign &amp; Ad Attribution:
                  </Text>
                  <View className="flex-row flex-wrap gap-1">
                    {lead.campaign_name && (
                      <View className="bg-white px-2 py-0.5 rounded border border-slate-200">
                        <Text className="text-[9px] font-bold text-slate-600">Campaign: {lead.campaign_name}</Text>
                      </View>
                    )}
                    {lead.adset_name && (
                      <View className="bg-white px-2 py-0.5 rounded border border-slate-200">
                        <Text className="text-[9px] font-bold text-slate-600">AdSet: {lead.adset_name}</Text>
                      </View>
                    )}
                    {lead.ad_name && (
                      <View className="bg-white px-2 py-0.5 rounded border border-slate-200">
                        <Text className="text-[9px] font-bold text-slate-600">Ad: {lead.ad_name}</Text>
                      </View>
                    )}
                    {lead.utm_campaign && !lead.campaign_name && (
                      <View className="bg-white px-2 py-0.5 rounded border border-slate-200">
                        <Text className="text-[9px] font-bold text-slate-600">UTM: {lead.utm_campaign}</Text>
                      </View>
                    )}
                  </View>
                </View>
              )}

              {customFieldsEntries.length > 0 && (
                <View className="mb-2">
                  <Text className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Meta Form Questions &amp; Answers:
                  </Text>
                  <View className="flex-row flex-wrap gap-1.5">
                    {customFieldsEntries.map(([k, v]) => (
                      <View key={k} className="bg-white px-2 py-1 rounded-lg border border-slate-200">
                        <Text className="text-[10px] font-bold text-slate-700">
                          {k}: <Text className="font-bold text-slate-800">{String(v)}</Text>
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              <View className="flex-row justify-between items-center text-[11px] pt-1">
                <Text className="text-[11px] text-slate-500 font-medium">
                  Email: <Text className="text-slate-800 font-bold">{lead.email || 'N/A'}</Text>
                </Text>
                {lead.business_type ? (
                  <View className="bg-white px-2 py-0.5 rounded-full border border-slate-200">
                    <Text className="text-[9px] font-bold text-slate-700 uppercase">{lead.business_type}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          )}
        </View>

        {/* ========================================================== */}
        {/* CARD 2: TELECALLER INTERACTION & CALL OUTCOME FORM        */}
        {/* ========================================================== */}
        <View className="bg-white rounded-3xl p-4 mb-3.5 shadow-xs border border-slate-200/80">
          <View className="flex-row items-center justify-between pb-3 mb-3 border-b border-slate-100">
            <View>
              <Text className="text-[14px] font-bold text-slate-800 uppercase tracking-wider">
                Telecaller Interaction Form
              </Text>
              <Text className="text-[11px] font-medium text-slate-500">Log outcome, disposition & remarks</Text>
            </View>
            <View className="flex-row items-center bg-slate-100 px-2.5 py-1 rounded-xl border border-slate-200">
              <Clock size={13} color="#64748B" />
              <Text className="text-[11px] font-bold text-slate-800 ml-1">
                Talk: {formatDuration(Number(durationSec))} ({durationSec}s)
              </Text>
            </View>
          </View>

          {/* Form Error Banner */}
          {formError ? (
            <View className="bg-red-50 border border-red-200 p-3 rounded-2xl mb-3.5 flex-row items-center">
              <TriangleAlert size={18} color="#E11D48" />
              <Text className="text-slate-800 text-xs font-bold flex-1 ml-2">{formError}</Text>
            </View>
          ) : null}

          {/* Quick Talk-Time Duration Overrides */}
          <View className="flex-row items-center justify-between mb-4 bg-slate-50 p-2.5 rounded-2xl border border-slate-200">
            <Text className="text-[11px] font-bold text-slate-700">Talk Time Override:</Text>
            <View className="flex-row items-center gap-1.5">
              {[0, 30, 60, 120, 300].map((sec) => (
                <TouchableOpacity
                  key={sec}
                  onPress={() => setDurationSec(String(sec))}
                  className={`px-2.5 py-1 rounded-lg border ${
                    Number(durationSec) === sec ? 'bg-rose-400 border-rose-400 shadow-xs' : 'bg-white border-slate-200'
                  }`}
                >
                  <Text className={`text-[10px] font-bold ${Number(durationSec) === sec ? 'text-white' : 'text-slate-700'}`}>
                    {sec === 0 ? '0s' : sec < 60 ? `${sec}s` : `${sec / 60}m`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* 1. PRIMARY STATUS SELECTOR (Categorized, Clean & Easy) */}
          <View className="mb-4">
            <View className="flex-row justify-between items-center mb-2">
              <Text className="text-[12px] font-bold text-slate-800 uppercase tracking-wider">
                1. Primary Status *
              </Text>
              {selectedStatus ? (
                <View className="bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-md flex-row items-center">
                  <Check size={11} color="#E11D48" />
                  <Text className="text-[11px] font-bold text-rose-600 ml-1">{selectedStatus}</Text>
                </View>
              ) : null}
            </View>

            {/* Status Category Segmented Tabs */}
            <View className="flex-row gap-1 mb-2.5 bg-slate-100 p-1 rounded-xl">
              {[
                { id: 'ALL', label: 'All (17)' },
                { id: 'ACTIVE', label: '🔥 Active' },
                { id: 'UNREACHED', label: '📵 Unreached' },
                { id: 'WON', label: '🏆 Won' },
                { id: 'CLOSED', label: '🔒 Closed' }
              ].map((tab) => (
                <TouchableOpacity
                  key={tab.id}
                  onPress={() => setStatusCategory(tab.id)}
                  className={`flex-1 py-1.5 rounded-lg items-center ${
                    statusCategory === tab.id ? 'bg-white shadow-xs' : ''
                  }`}
                >
                  <Text
                    className={`text-[10px] font-bold ${
                      statusCategory === tab.id ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Dynamic Status Buttons (PRIMARY_STATUSES.map) */}
            <View className="flex-row flex-wrap gap-1.5">
              {PRIMARY_STATUSES.map((item) => {
                const matchesCategory = statusCategory === 'ALL' || item.category === statusCategory;
                if (!matchesCategory) return null;
                const isSelected = selectedStatus === item.value;
                return (
                  <TouchableOpacity
                    key={item.value}
                    onPress={() => handleSelectStatus(item)}
                    className={`px-3 py-2 rounded-xl border flex-row items-center ${
                      isSelected
                        ? 'bg-rose-400 border-rose-400 shadow-xs'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    {isSelected && <Check size={12} color="#FFFFFF" className="mr-1" />}
                    <Text className={`text-[12px] font-bold ${isSelected ? 'text-white' : 'text-slate-700'}`}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 2. CALL DISPOSITION SELECTOR (10 Clean Canonical Dispositions) */}
          <View className="mb-4">
            <View className="flex-row justify-between items-center mb-2">
              <Text className="text-[12px] font-bold text-slate-800 uppercase tracking-wider">
                2. Call Disposition
              </Text>
              {selectedDisposition ? (
                <View className="bg-slate-100 px-2 py-0.5 rounded-md">
                  <Text className="text-[11px] font-bold text-slate-700">{selectedDisposition}</Text>
                </View>
              ) : null}
            </View>
            <View className="flex-row flex-wrap gap-1.5">
              {CALL_DISPOSITIONS.map((disp) => {
                const isSelected = selectedDisposition === disp;
                return (
                  <TouchableOpacity
                    key={disp}
                    onPress={() => handleSelectDisposition(disp)}
                    className={`px-3 py-2 rounded-xl border ${
                      isSelected ? 'bg-rose-400 border-rose-400 shadow-xs' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <Text className={`text-[12px] font-bold ${isSelected ? 'text-white' : 'text-slate-700'}`}>
                      {disp}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 3. MANDATORY REMARKS & QUICK DISCUSSION CHIPS */}
          <View className="mb-4">
            <View className="flex-row justify-between items-center mb-1.5">
              <Text className="text-[12px] font-bold text-slate-800 uppercase tracking-wider">
                3. Mandatory Remarks / Summary *
              </Text>
              <Text className="text-[10px] font-semibold text-rose-500">Required</Text>
            </View>

            <Text className="text-[11px] font-medium text-slate-500 mb-2">
              Tap 1-click chip to insert discussion summary:
            </Text>
            <View className="flex-row flex-wrap gap-1.5 mb-2.5">
              {QUICK_REMARK_TAGS.map((chip) => (
                <TouchableOpacity
                  key={chip}
                  onPress={() => handleQuickRemarkChip(chip)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 border border-slate-200 active:bg-slate-200"
                >
                  <Text className="text-[11px] font-bold text-slate-700">+ {chip}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              ref={remarksInputRef}
              multiline
              numberOfLines={3}
              value={remarks}
              onChangeText={(text) => {
                setRemarks(text);
                if (formError) setFormError('');
              }}
              placeholder="Enter client discussion summary (e.g. Discussed 5HP pump pricing, customer asked for catalog on WhatsApp)..."
              placeholderTextColor="#94A3B8"
              className={`border rounded-2xl p-3.5 text-[13px] h-20 text-slate-800 bg-slate-50 ${
                !remarks.trim() && formError ? 'border-red-400 bg-red-50/40' : 'border-slate-200'
              }`}
              textAlignVertical="top"
            />
          </View>

          {/* 4. NEXT FOLLOW-UP SECTION */}
          <View className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50">
            <View className="flex-row justify-between items-center">
              <View className="flex-row items-center">
                <Calendar size={16} color="#64748B" />
                <Text className="text-[12px] font-bold text-slate-800 ml-2 uppercase tracking-wider">
                  4. Schedule Next Follow-up
                </Text>
              </View>
              <Switch
                value={scheduleFollowup}
                onValueChange={(val) => {
                  setScheduleFollowup(val);
                  if (val && !followupDate) {
                    const tomorrow = new Date();
                    tomorrow.setDate(tomorrow.getDate() + 1);
                    setFollowupDate(formatLocalDate(tomorrow));
                    setFollowupTime('11:00');
                  }
                }}
                trackColor={{ false: '#CBD5E1', true: '#FB7185' }}
                thumbColor="#FFFFFF"
              />
            </View>

            {scheduleFollowup && (
              <View className="mt-3 pt-3 border-t border-slate-200/60">
                {/* Quick Date Chips */}
                <Text className="text-[11px] font-bold text-slate-500 mb-1.5">Quick Date:</Text>
                <View className="flex-row flex-wrap gap-1.5 mb-3">
                  {[
                    { label: 'Today', days: 0 },
                    { label: 'Tomorrow', days: 1 },
                    { label: 'In 2 Days', days: 2 },
                    { label: 'In 3 Days', days: 3 },
                    { label: 'In 1 Week', days: 7 }
                  ].map((d) => (
                    <TouchableOpacity
                      key={d.label}
                      onPress={() => handleQuickDate(d.days)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                    >
                      <Text className="text-[11px] font-bold text-slate-700">{d.label}</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    onPress={() => setCalendarModalVisible(true)}
                    className="px-2.5 py-1.5 rounded-lg border border-rose-400 bg-rose-400 flex-row items-center"
                  >
                    <Calendar size={11} color="#FFFFFF" />
                    <Text className="text-[11px] font-bold text-white ml-1">Pick Date</Text>
                  </TouchableOpacity>
                </View>

                {/* Quick Time Chips */}
                <Text className="text-[11px] font-bold text-slate-500 mb-1.5">Quick Time:</Text>
                <View className="flex-row flex-wrap gap-1.5 mb-3">
                  {[
                    { label: '+15 Min', min: 15 },
                    { label: '+30 Min', min: 30 },
                    { label: '+1 Hr', min: 60 }
                  ].map((t) => (
                    <TouchableOpacity
                      key={t.label}
                      onPress={() => handleQuickTime(t.min)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                    >
                      <Text className="text-[11px] font-bold text-slate-700">{t.label}</Text>
                    </TouchableOpacity>
                  ))}
                  {['11:00', '14:30', '17:30'].map((slot) => (
                    <TouchableOpacity
                      key={slot}
                      onPress={() => handleSetSpecificTime(slot)}
                      className={`px-2.5 py-1.5 rounded-lg border ${
                        followupTime === slot ? 'bg-rose-400 border-rose-400' : 'bg-white border-slate-200'
                      }`}
                    >
                      <Text className={`text-[11px] font-bold ${followupTime === slot ? 'text-white' : 'text-slate-700'}`}>
                        {slot === '11:00' ? '11:00 AM' : slot === '14:30' ? '02:30 PM' : '05:30 PM'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Date & Time Text Inputs */}
                <View className="flex-row gap-2.5">
                  <View style={{ flex: 1 }}>
                    <Text className="text-[10px] font-bold uppercase mb-1 text-slate-500">Date (YYYY-MM-DD)</Text>
                    <View className="flex-row items-center border rounded-xl px-2.5 py-2 border-slate-200 bg-white">
                      <Calendar size={14} color="#64748B" />
                      <TextInput
                        className="flex-1 ml-2 text-xs font-bold text-slate-800 p-0"
                        placeholder="YYYY-MM-DD"
                        placeholderTextColor="#94A3B8"
                        value={followupDate}
                        onChangeText={setFollowupDate}
                      />
                    </View>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text className="text-[10px] font-bold uppercase mb-1 text-slate-500">Time (HH:MM)</Text>
                    <View className="flex-row items-center border rounded-xl px-2.5 py-2 border-slate-200 bg-white">
                      <Clock size={14} color="#64748B" />
                      <TextInput
                        className="flex-1 ml-2 text-xs font-bold text-slate-800 p-0"
                        placeholder="11:30"
                        placeholderTextColor="#94A3B8"
                        value={followupTime}
                        onChangeText={setFollowupTime}
                      />
                    </View>
                  </View>
                </View>

                {/* Reminder Priority Selector */}
                <View className="mt-3 flex-row items-center justify-between">
                  <Text className="text-[11px] font-bold text-slate-600">Reminder Priority:</Text>
                  <View className="flex-row gap-1.5">
                    {['High', 'Medium', 'Low'].map((p) => (
                      <TouchableOpacity
                        key={p}
                        onPress={() => setFollowupPriority(p)}
                        className={`px-2.5 py-1 rounded-lg border ${
                          followupPriority === p
                            ? 'bg-rose-400 border-rose-400'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <Text className={`text-[10px] font-bold ${followupPriority === p ? 'text-white' : 'text-slate-600'}`}>
                          {p}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View className="mt-2.5 flex-row items-center bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                  <CircleCheck size={13} color="#10B981" />
                  <Text className="text-[11px] font-bold text-slate-700 ml-1.5">
                    Push &amp; Voice reminder alert will notify you automatically.
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* ========================================================== */}
        {/* CARD 3: DOCUMENTS & SCREENSHOT ATTACHMENTS (Collapsible)  */}
        {/* ========================================================== */}
        <View className="bg-white rounded-3xl p-4 mb-3.5 shadow-xs border border-slate-200/80">
          <TouchableOpacity
            onPress={() => setShowDocuments(!showDocuments)}
            className="flex-row items-center justify-between"
          >
            <View className="flex-row items-center">
              <Paperclip size={16} color="#64748B" />
              <Text className="text-[13px] font-bold text-slate-800 uppercase tracking-wider ml-2">
                Documents &amp; Files ({lead.documents?.length || 0})
              </Text>
            </View>
            <View className="flex-row items-center gap-2">
              <TouchableOpacity
                onPress={handlePickAndUploadDocument}
                disabled={uploadingDoc}
                className="bg-rose-400 active:bg-rose-500 px-2.5 py-1 rounded-xl flex-row items-center shadow-xs"
              >
                {uploadingDoc ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Upload size={11} color="#FFFFFF" />
                    <Text className="text-white text-[10px] font-bold ml-1">+ Upload</Text>
                  </>
                )}
              </TouchableOpacity>
              {showDocuments ? <ChevronUp size={16} color="#64748B" /> : <ChevronDown size={16} color="#64748B" />}
            </View>
          </TouchableOpacity>

          {showDocuments && (
            <View className="mt-3 pt-3 border-t border-slate-100">
              <Text className="text-[11px] text-slate-500 mb-3 font-medium">
                Attach payment receipts, GST certificates, shop photos, or quotations with 1 tap.
              </Text>

              {lead.documents && lead.documents.length > 0 ? (
                <View className="gap-2">
                  {lead.documents.map((doc, idx) => (
                    <View
                      key={doc._id || idx}
                      className="flex-row items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200/80"
                    >
                      <View className="flex-row items-center flex-1 mr-2">
                        <View className="w-8 h-8 rounded-xl bg-slate-100 items-center justify-center mr-2.5">
                          <FileText size={16} color="#64748B" />
                        </View>
                        <View className="flex-1">
                          <Text className="text-xs font-bold text-slate-800" numberOfLines={1}>
                            {doc.name || `Document #${idx + 1}`}
                          </Text>
                          <Text className="text-[10px] text-slate-400 mt-0.5">
                            {new Date(doc.uploadedAt || Date.now()).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric'
                            })}
                          </Text>
                        </View>
                      </View>

                      <TouchableOpacity
                        onPress={() => {
                          const fullUrl = getDocumentFullUrl(doc.url);
                          if (fullUrl) {
                            Linking.openURL(fullUrl).catch(() => {
                              Alert.alert('Notice', 'Cannot open document URL directly.');
                            });
                          }
                        }}
                        className="px-2.5 py-1.5 bg-white rounded-xl border border-slate-200 flex-row items-center shadow-xs"
                      >
                        <ExternalLink size={12} color="#475569" />
                        <Text className="text-[11px] font-bold text-slate-800 ml-1">Open</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              ) : (
                <TouchableOpacity
                  onPress={handlePickAndUploadDocument}
                  disabled={uploadingDoc}
                  className="p-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 items-center justify-center"
                >
                  <Paperclip size={20} color="#94A3B8" />
                  <Text className="text-xs font-bold text-slate-600 mt-1.5">No documents attached yet</Text>
                  <Text className="text-[10px] text-slate-400 mt-0.5">Tap here to select an image or PDF from device</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        {/* ========================================================== */}
        {/* CARD 4: TIMELINE OF PREVIOUS CALLS & FOLLOW-UPS (Collapsible) */}
        {/* ========================================================== */}
        <View className="bg-white rounded-3xl p-4 mb-3.5 shadow-xs border border-slate-200/80">
          <TouchableOpacity
            onPress={() => setShowHistory(!showHistory)}
            className="flex-row justify-between items-center"
          >
            <View className="flex-row items-center">
              <Clock size={16} color="#64748B" />
              <Text className="text-[13px] font-bold text-slate-800 ml-2 uppercase tracking-wider">
                Timeline &amp; History ({calls.length} calls, {followups.length} follow-ups)
              </Text>
            </View>
            {showHistory ? <ChevronUp size={16} color="#64748B" /> : <ChevronDown size={16} color="#64748B" />}
          </TouchableOpacity>

          {showHistory && (
            <View className="mt-3 pt-3 border-t border-slate-100">
              {/* Filter Tabs for Timeline */}
              <View className="flex-row gap-1.5 mb-3">
                {[
                  { key: 'ALL', label: `All (${timeline.length || calls.length + followups.length})` },
                  { key: 'CALLS', label: `Calls (${calls.length})` },
                  { key: 'FOLLOWUPS', label: `Follow-ups (${followups.length})` }
                ].map((tab) => (
                  <TouchableOpacity
                    key={tab.key}
                    onPress={() => setTimelineFilter(tab.key)}
                    className={`px-2.5 py-1 rounded-lg border ${
                      timelineFilter === tab.key ? 'bg-rose-400 border-rose-400' : 'bg-slate-100 border-slate-200'
                    }`}
                  >
                    <Text className={`text-[10px] font-bold ${timelineFilter === tab.key ? 'text-white' : 'text-slate-700'}`}>
                      {tab.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Render Timeline Items */}
              {filteredTimeline.length === 0 ? (
                <Text className="text-[12px] text-slate-400 font-medium text-center py-3">
                  No interactions recorded yet for this filter.
                </Text>
              ) : (
                filteredTimeline.map((item, idx) => {
                  const isCall = item.type === 'CALL';
                  const isFollowup = item.type === 'FOLLOWUP';
                  const isDoc = item.type === 'DOCUMENT';
                  const isFlag = item.type === 'INVALID_FLAG';

                  return (
                    <View key={idx} className="bg-slate-50 p-3 rounded-2xl mb-2.5 border border-slate-100">
                      <View className="flex-row justify-between items-start mb-1">
                        <View className="flex-row items-center flex-1">
                          {isCall ? (
                            <View className="w-6 h-6 rounded-full bg-slate-200 items-center justify-center mr-2">
                              <PhoneCall size={12} color="#475569" />
                            </View>
                          ) : isFollowup ? (
                            <View className="w-6 h-6 rounded-full bg-slate-200 items-center justify-center mr-2">
                              <Calendar size={12} color="#475569" />
                            </View>
                          ) : isDoc ? (
                            <View className="w-6 h-6 rounded-full bg-slate-200 items-center justify-center mr-2">
                              <Paperclip size={12} color="#475569" />
                            </View>
                          ) : isFlag ? (
                            <View className="w-6 h-6 rounded-full bg-slate-200 items-center justify-center mr-2">
                              <Ban size={12} color="#475569" />
                            </View>
                          ) : (
                            <View className="w-6 h-6 rounded-full bg-slate-200 items-center justify-center mr-2">
                              <Tag size={12} color="#475569" />
                            </View>
                          )}
                          <Text className="text-[12px] font-bold text-slate-800">{item.title}</Text>
                        </View>

                        <Text className="text-[10px] font-bold text-slate-400">
                          {new Date(item.date).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </Text>
                      </View>

                      {item.description ? (
                        <Text className="text-[11px] font-medium text-slate-600 bg-white p-2 rounded-xl border border-slate-100 mt-1">
                          {item.description}
                        </Text>
                      ) : null}

                      {/* Document Attachment Direct Link */}
                      {isDoc && item.document_url ? (
                        <View className="mt-2 pt-2 border-t border-slate-200/60 flex-row items-center justify-between">
                          <Text className="text-[10px] font-bold text-slate-500">Attachment Available</Text>
                          <TouchableOpacity
                            onPress={() => {
                              const fullUrl = getDocumentFullUrl(item.document_url);
                              if (fullUrl) Linking.openURL(fullUrl).catch(() => {});
                            }}
                            className="px-2.5 py-1 bg-white rounded-lg border border-slate-200 flex-row items-center"
                          >
                            <ExternalLink size={10} color="#475569" />
                            <Text className="text-[10px] font-bold text-slate-700 ml-1">Open File</Text>
                          </TouchableOpacity>
                        </View>
                      ) : null}

                      {/* Audio Recording Playback (Requirement 5) */}
                      {isCall && item.recording_url ? (
                        <View className="mt-2 pt-2 border-t border-slate-200/60 flex-row items-center justify-between">
                          <View className="flex-row items-center">
                            <Volume2 size={13} color="#64748B" />
                            <Text className="text-[10px] font-bold text-slate-600 ml-1.5">
                              Call Audio Recording
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => handleToggleAudioPlayback(item.recording_url)}
                            className={`px-3 py-1.5 rounded-xl border flex-row items-center shadow-xs ${
                              playingAudioUrl === item.recording_url
                                ? 'bg-rose-400 border-rose-400'
                                : 'bg-white border-slate-200'
                            }`}
                          >
                            {playingAudioUrl === item.recording_url ? (
                              <>
                                <Square size={11} color="#ffffff" fill="#ffffff" />
                                <Text className="text-[10px] font-bold text-white ml-1">Stop Audio</Text>
                              </>
                            ) : (
                              <>
                                <Play size={11} color="#475569" fill="#475569" />
                                <Text className="text-[10px] font-bold text-slate-700 ml-1">Play Recording</Text>
                              </>
                            )}
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* ========================================================== */}
      {/* FIXED BOTTOM BAR: 1-SINGLE TAP SAVE & COMPLETE ACTION      */}
      {/* ========================================================== */}
      <View
        style={{ paddingBottom: bottomPad }}
        className={`absolute bottom-0 left-0 right-0 px-4 pt-2.5 pb-3 border-t shadow-2xl z-20 ${
          isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200'
        }`}
      >
        {/* Floating Error or Success Indicator right above the buttons */}
        {formError ? (
          <View className="bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl mb-2 flex-row items-center">
            <TriangleAlert size={14} color="#E11D48" />
            <Text className="text-red-700 text-xs font-bold ml-1.5 flex-1">{formError}</Text>
          </View>
        ) : null}

        {saveSuccess ? (
          <View className="bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl mb-2 flex-row items-center">
            <CircleCheck size={14} color="#10B981" />
            <Text className="text-emerald-700 text-xs font-bold ml-1.5 flex-1">Saved Successfully! Returning to list...</Text>
          </View>
        ) : null}

        <View className="flex-row items-center justify-between">
          <TouchableOpacity
            onPress={() => setCallModalFallbackVisible(true)}
            className={`w-12 h-12 rounded-2xl justify-center items-center border mr-2.5 ${
              isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'
            }`}
          >
            <Briefcase size={20} color={isDark ? '#E2E8F0' : '#475569'} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleSaveAndComplete}
            disabled={saveCallMutation.isPending || saveSuccess}
            className={`flex-1 py-3.5 rounded-2xl flex-row justify-center items-center shadow-sm ${
              saveSuccess
                ? 'bg-emerald-500'
                : 'bg-rose-400 active:bg-rose-500 shadow-rose-200/60'
            }`}
          >
            {saveCallMutation.isPending ? (
              <>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text className="text-white text-[14px] font-bold tracking-wider uppercase ml-2">SAVING...</Text>
              </>
            ) : saveSuccess ? (
              <>
                <CircleCheck size={18} color="#FFFFFF" />
                <Text className="text-white text-[14px] font-bold tracking-wider uppercase ml-2">SAVED SUCCESSFULLY!</Text>
              </>
            ) : (
              <>
                <CircleCheck size={18} color="#FFFFFF" />
                <Text className="text-white text-[14px] font-bold tracking-wider uppercase ml-2">
                  {powerQueue === '1' ? 'SAVE & NEXT LEAD' : 'SAVE & COMPLETE (1-TAP)'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* ========================================================== */}
      {/* MODAL 1: EDIT LEAD DETAILS                                 */}
      {/* ========================================================== */}
      <Modal
        visible={editModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-slate-800/40">
          <View className="bg-white rounded-t-3xl p-5 max-h-[85%]">
            <View className="flex-row justify-between items-center mb-4">
              <Text className="text-lg font-bold text-slate-800">Edit Lead Profile</Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)} className="p-2 bg-slate-100 rounded-full">
                <X size={18} color="#475569" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                { key: 'name', label: 'Lead / Customer Name' },
                { key: 'mobile', label: 'Primary Mobile Number' },
                { key: 'alternate_mobile', label: 'Alternate Mobile Number' },
                { key: 'email', label: 'Email Address' },
                { key: 'city', label: 'City' },
                { key: 'state', label: 'State' },
                { key: 'business_type', label: 'Business Type (Distributor/Retailer/Trader)' },
                { key: 'product_interest', label: 'Product / Course Interest' }
              ].map((field) => (
                <View key={field.key} className="mb-3">
                  <Text className="text-xs font-bold text-slate-600 mb-1">{field.label}</Text>
                  <TextInput
                    value={editForm[field.key]}
                    onChangeText={(val) => setEditForm({ ...editForm, [field.key]: val })}
                    className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm text-slate-800 bg-slate-50"
                  />
                </View>
              ))}

              <View className="mb-4">
                <Text className="text-xs font-bold text-slate-600 mb-1.5">Priority Level</Text>
                <View className="flex-row gap-2">
                  {['Hot', 'Warm', 'Cold'].map((lvl) => (
                    <TouchableOpacity
                      key={lvl}
                      onPress={() => setEditForm({ ...editForm, priority: lvl })}
                      className={`flex-1 py-2.5 rounded-xl border items-center ${
                        editForm.priority === lvl ? 'bg-rose-400 border-rose-400' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <Text className={`text-xs font-bold ${editForm.priority === lvl ? 'text-white' : 'text-slate-700'}`}>
                        {lvl}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <TouchableOpacity
                onPress={() => editLeadMutation.mutate(editForm)}
                disabled={editLeadMutation.isPending}
                className="bg-rose-400 active:bg-rose-500 py-4 rounded-xl items-center justify-center mt-2 mb-6 shadow-sm shadow-rose-200/60"
              >
                {editLeadMutation.isPending ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text className="text-white font-bold text-sm">Save Lead Profile</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ========================================================== */}
      {/* MODAL 2: SIMPLE CALENDAR PICKER                            */}
      {/* ========================================================== */}
      <SimpleCalendarModal
        visible={calendarModalVisible}
        onClose={() => setCalendarModalVisible(false)}
        onSelect={(dateStr) => {
          setFollowupDate(dateStr);
          setCalendarModalVisible(false);
        }}
        isDark={isDark}
        title="Select Follow-up Date"
      />

      {/* ========================================================== */}
      {/* MODAL 3: CALL MODAL FALLBACK / EXTENDED DISPOSITION        */}
      {/* ========================================================== */}
      {callModalFallbackVisible && (
        <CallModal
          visible={callModalFallbackVisible}
          onClose={() => setCallModalFallbackVisible(false)}
          lead={lead}
          onSubmit={async (details) => {
            await saveCallMutation.mutateAsync(details);
            setCallModalFallbackVisible(false);
          }}
          isDark={isDark}
          initialDuration={Number(durationSec)}
        />
      )}
    </View>
  );
}
