import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Alert, Platform, Modal } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import api from '../../services/api';
import { FileSpreadsheet, Download, Database, ShieldCheck, PhoneCall, Award, Check, Eye, X, CheckCircle2 } from 'lucide-react-native';
import OfflineBanner from '../../components/OfflineBanner';
import ScreenHeader from '../../components/ScreenHeader';
import { useThemeStore } from '../../store/themeStore';
import { useAuthStore } from '../../store/authStore';

const DATE_PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'last7', label: 'Last 7 Days' },
  { key: 'last30', label: 'Last 30 Days' },
  { key: 'all', label: 'All Time' }
];

const STATUS_SCOPES = [
  { key: '', label: 'All Leads' },
  { key: 'Interested', label: 'Interested' },
  { key: 'Follow Up', label: 'Follow Ups' },
  { key: 'Closed', label: 'Closed' }
];

const formatFieldLabel = (key) =>
  String(key || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export default function AdminReports() {
  const { theme } = useThemeStore();
  const { token } = useAuthStore();
  const isDark = theme === 'dark';

  const [downloading, setDownloading] = useState(null);
  const [dateRange, setDateRange] = useState('last30');
  const [statusScope, setStatusScope] = useState('');
  const [exportBanner, setExportBanner] = useState('');

  // In-app Preview Modal State
  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState({ type: '', title: '', count: 0, fields: [], rows: [] });

  const reports = [
    { type: 'daily_leads', title: 'Daily Leads Report', desc: 'Complete lead capture & source attribution', Icon: Database },
    { type: 'lead_assignment', title: 'Lead Assignment Log', desc: 'Telecaller distribution & SLA response status', Icon: FileSpreadsheet },
    { type: 'telecaller_performance', title: 'Telecaller Performance', desc: 'Agent calls, talk time & conversion summary', Icon: Award },
    { type: 'call_report', title: 'Call Activity Export', desc: 'Dial attempts, dispositions & call duration', Icon: PhoneCall },
    { type: 'conversion_report', title: 'Conversion Trends', desc: 'Qualified, interested & closed accounts', Icon: ShieldCheck }
  ];

  const resolveDates = () => {
    if (dateRange === 'all') return {};
    const end = new Date();
    const start = new Date();
    if (dateRange === 'last7') start.setDate(start.getDate() - 7);
    if (dateRange === 'last30') start.setDate(start.getDate() - 30);
    return {
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0]
    };
  };

  const isAdminOrTL = user?.role === 'admin' || user?.role === 'team_leader' || user?.role === 'manager';

  const { data: summary, isFetching: summaryFetching, refetch: refetchSummary } = useQuery({
    queryKey: ['adminReportsSummary', dateRange, statusScope],
    enabled: !!token && isAdminOrTL,
    queryFn: async () => {
      const { startDate, endDate } = resolveDates();
      const response = await api.get('/reports/summary', {
        params: {
          startDate,
          endDate,
          status: statusScope || undefined
        }
      });
      return response.data;
    },
    staleTime: 60 * 1000,
    placeholderData: (prev) => prev
  });

  const showBanner = (msg) => {
    setExportBanner(msg);
    setTimeout(() => setExportBanner(''), 4500);
  };

  const handlePreview = async (reportType, title) => {
    setPreviewVisible(true);
    setPreviewLoading(true);
    setPreviewData({ type: reportType, title, count: 0, fields: [], rows: [] });
    try {
      const { startDate, endDate } = resolveDates();
      const response = await api.get('/reports/export', {
        params: {
          reportType,
          format: 'json',
          startDate,
          endDate,
          status: statusScope || undefined
        }
      });
      setPreviewData({
        type: reportType,
        title,
        count: response.data?.count ?? (response.data?.rows?.length || 0),
        fields: response.data?.fields || [],
        rows: response.data?.rows || []
      });
    } catch (err) {
      Alert.alert('Preview Failed', err.response?.data?.error || 'Unable to load report preview.');
      setPreviewVisible(false);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleExport = async (reportType, title) => {
    setDownloading(reportType);
    setExportBanner('');
    try {
      const { startDate, endDate } = resolveDates();
      const response = await api.get('/reports/export', {
        params: {
          reportType,
          format: 'csv',
          startDate,
          endDate,
          status: statusScope || undefined
        },
        responseType: 'text'
      });

      const rawText = typeof response.data === 'string' ? response.data : String(response.data || '');
      const csvData = '\uFEFF' + rawText;
      const lineCount = Math.max(0, rawText.trim().split(/\r?\n/).length - 1);
      const filename = `${reportType}_export_${Date.now()}.csv`;

      if (Platform.OS === 'web') {
        const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        showBanner(`Downloaded ${title} (${lineCount} row${lineCount === 1 ? '' : 's'})`);
      } else {
        const fileUri = `${FileSystem.documentDirectory}${filename}`;
        await FileSystem.writeAsStringAsync(fileUri, csvData);

        const isSharingAvailable = await Sharing.isAvailableAsync();
        if (isSharingAvailable) {
          await Sharing.shareAsync(fileUri, {
            mimeType: 'text/csv',
            dialogTitle: `Share ${title}`,
            UTI: 'public.comma-separated-values-text'
          });
        } else {
          Alert.alert('Saved Locally', `Report saved at: ${fileUri}`);
        }
        showBanner(`Exported ${title} (${lineCount} row${lineCount === 1 ? '' : 's'})`);
      }
    } catch (err) {
      console.log('Export error:', err);
      Alert.alert('Export Failed', 'Unable to fetch report from server.');
    } finally {
      setDownloading(null);
    }
  };

  const cardCls = `rounded-2xl px-3.5 py-2.5 shadow-xs border ${
    isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'
  }`;

  return (
    <View style={{ flex: 1 }} className={`flex-1 ${isDark ? 'bg-slate-800' : 'bg-[#F8FAFC]'}`}>
      <OfflineBanner />

      <ScreenHeader
        title="Performance Reports"
        subtitle="Analytical exports & filtered CSV downloads"
        badge="EXPORT"
        isDark={isDark}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110 }} showsVerticalScrollIndicator={false}>
        {exportBanner ? (
          <View className={`flex-row items-center px-3.5 py-2.5 rounded-xl mb-3 border ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-rose-50 border-rose-200'}`}>
            <CheckCircle2 size={15} color="#FB7185" />
            <Text className={`ml-2 text-xs font-semibold flex-1 ${isDark ? 'text-white' : 'text-slate-800'}`}>
              {exportBanner}
            </Text>
          </View>
        ) : null}

        <View className={`rounded-2xl p-4 mb-3.5 border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
          <Text className={`text-xs font-bold uppercase tracking-wider mb-2.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            Export Date Range
          </Text>
          <View className="flex-row flex-wrap gap-2 mb-4">
            {DATE_PRESETS.map((p) => {
              const active = dateRange === p.key;
              return (
                <TouchableOpacity
                  key={p.key}
                  onPress={() => setDateRange(p.key)}
                  className={`px-3.5 py-2 rounded-xl border flex-row items-center ${
                    active ? 'bg-rose-400 border-rose-400' : isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  {active && <Check size={12} color="#FFFFFF" style={{ marginRight: 4 }} />}
                  <Text className={`text-xs font-semibold ${active ? 'text-white' : isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text className={`text-xs font-bold uppercase tracking-wider mb-2.5 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            Lead Status Filter
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {STATUS_SCOPES.map((s) => {
              const active = statusScope === s.key;
              return (
                <TouchableOpacity
                  key={s.key || 'all'}
                  onPress={() => setStatusScope(s.key)}
                  className={`px-3.5 py-2 rounded-xl border ${
                    active ? 'bg-rose-400 border-rose-400' : isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <Text className={`text-xs font-semibold ${active ? 'text-white' : isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                    {s.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Compact 2-Column Live Filtered Summary */}
        <View className="mb-4">
          <View className="flex-row items-center justify-between mb-2 px-1">
            <Text className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
              Filtered Dataset Summary
            </Text>
            <TouchableOpacity onPress={() => refetchSummary()} className="px-2 py-0.5 rounded-md bg-slate-200/80">
              <Text className="text-[10px] font-semibold text-slate-700">
                {summaryFetching ? 'Updating...' : 'Refresh'}
              </Text>
            </TouchableOpacity>
          </View>
          <View className="flex-row gap-2.5 mb-2">
            <View style={{ flex: 1 }} className={cardCls}>
              <Text className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                {summary?.totalLeads ?? 0}
              </Text>
              <Text className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                Matching Leads
              </Text>
            </View>
            <View style={{ flex: 1 }} className={cardCls}>
              <Text className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                {summary?.assignedLeads ?? 0}
              </Text>
              <Text className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                Assigned Leads
              </Text>
            </View>
          </View>
          <View className="flex-row gap-2.5">
            <View style={{ flex: 1 }} className={cardCls}>
              <Text className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                {`${summary?.interestedLeads ?? 0} / ${summary?.closedLeads ?? 0}`}
              </Text>
              <Text className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                Interested / Closed
              </Text>
            </View>
            <View style={{ flex: 1 }} className={cardCls}>
              <Text className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                {`${summary?.connectedCalls ?? 0} / ${summary?.totalCalls ?? 0}`}
              </Text>
              <Text className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                Connected / Total Calls
              </Text>
            </View>
          </View>
        </View>

        <Text className={`text-base font-bold mb-2.5 px-1 ${isDark ? 'text-white' : 'text-slate-800'}`}>
          Available CSV Exports
        </Text>

        {reports.map((report, index) => {
          const Icon = report.Icon;
          const rowCount = summary?.reportCounts?.[report.type] ?? 0;
          return (
            <View
              key={index}
              className={`rounded-2xl px-3.5 py-3 mb-2.5 flex-row items-center justify-between border shadow-xs ${
                isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'
              }`}
            >
              <View className="flex-row items-center flex-1 pr-2">
                <View className={`w-10 h-10 rounded-xl justify-center items-center mr-3 border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-50 border-slate-200'}`}>
                  <Icon size={18} color={isDark ? '#E2E8F0' : '#475569'} />
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center flex-wrap gap-1.5">
                    <Text className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>{report.title}</Text>
                    <View className={`px-2 py-0.5 rounded-full border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
                      <Text className={`text-[10px] font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                        {rowCount} rows
                      </Text>
                    </View>
                  </View>
                  <Text className={`text-xs mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-500'}`} numberOfLines={1}>{report.desc}</Text>
                </View>
              </View>

              <View className="flex-row items-center gap-1.5">
                <TouchableOpacity
                  onPress={() => handlePreview(report.type, report.title)}
                  className={`h-9 px-2.5 rounded-xl border justify-center items-center flex-row ${
                    isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  <Eye size={14} color={isDark ? '#E2E8F0' : '#475569'} />
                  <Text className={`text-[11px] font-semibold ml-1 ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>View</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleExport(report.type, report.title)}
                  disabled={downloading === report.type}
                  className="w-9 h-9 rounded-xl bg-rose-400 active:bg-rose-500 justify-center items-center shadow-xs"
                >
                  {downloading === report.type ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Download size={15} color="#FFFFFF" strokeWidth={2.3} />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          );
        })}

        <View className={`rounded-2xl p-4 mt-2.5 mb-4 border shadow-xs ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200/90'}`}>
          <View className="flex-row items-center justify-between mb-1">
            <Text className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>Quick Full Export</Text>
            <View className={`px-2 py-0.5 rounded-full border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-100 border-slate-200'}`}>
              <Text className={`text-[10px] font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                {summary?.reportCounts?.full_crm_backup ?? 0} matching leads
              </Text>
            </View>
          </View>
          <Text className={`text-xs mb-3.5 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
            Download complete filtered lead dataset as a UTF-8 Excel-ready CSV file.
          </Text>
          <TouchableOpacity
            onPress={() => handleExport('full_crm_backup', 'Full CRM Backup')}
            disabled={downloading === 'full_crm_backup'}
            className="bg-rose-400 active:bg-rose-500 self-start px-5 py-2.5 rounded-xl shadow-xs flex-row items-center"
          >
            {downloading === 'full_crm_backup' ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Download size={14} color="#FFFFFF" />
            )}
            <Text className="text-white font-semibold text-xs ml-2">
              {downloading === 'full_crm_backup' ? 'Generating CSV...' : 'Download Filtered CSV'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* IN-APP REPORT PREVIEW MODAL */}
      <Modal visible={previewVisible} transparent animationType="slide" onRequestClose={() => setPreviewVisible(false)}>
        <View className="flex-1 justify-end bg-slate-800/45">
          <View className={`rounded-t-3xl p-5 max-h-[85%] ${isDark ? 'bg-slate-800 border-t border-slate-700' : 'bg-white'}`}>
            <View className="flex-row justify-between items-center mb-3 pb-3 border-b border-slate-200">
              <View className="flex-1 pr-3">
                <Text className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  {previewData.title || 'Report Preview'}
                </Text>
                <Text className={`text-xs mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                  {previewData.count} record{previewData.count === 1 ? '' : 's'} ({DATE_PRESETS.find(d => d.key === dateRange)?.label}{statusScope ? ` • ${statusScope}` : ''})
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setPreviewVisible(false)}
                className={`p-2 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-100'}`}
              >
                <X size={18} color={isDark ? '#E2E8F0' : '#475569'} />
              </TouchableOpacity>
            </View>

            {previewLoading ? (
              <View className="py-16 items-center">
                <ActivityIndicator size="large" color="#FB7185" />
                <Text className={`text-xs mt-3 font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                  Loading live report data...
                </Text>
              </View>
            ) : previewData.rows.length === 0 ? (
              <View className="py-12 items-center">
                <Text className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  No matching records
                </Text>
                <Text className={`text-xs mt-1 text-center ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                  Try selecting All Time or clearing the lead status filter.
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} className="mb-4">
                {previewData.rows.slice(0, 25).map((row, idx) => (
                  <View
                    key={idx}
                    className={`rounded-xl p-3 mb-2 border ${
                      isDark ? 'bg-slate-700 border-slate-600' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <Text className={`text-xs font-bold mb-1.5 ${isDark ? 'text-white' : 'text-slate-800'}`}>
                      #{idx + 1} • {row.name || row.telecaller_name || row.lead_name || row.lead_id || 'Record'}
                    </Text>
                    {previewData.fields.slice(0, 8).map((field) => (
                      <View key={field} className="flex-row justify-between py-0.5">
                        <Text className={`text-[11px] font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                          {formatFieldLabel(field)}
                        </Text>
                        <Text className={`text-[11px] font-semibold flex-1 text-right ml-3 ${isDark ? 'text-slate-200' : 'text-slate-700'}`} numberOfLines={1}>
                          {String(row[field] ?? '-')}
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
                {previewData.rows.length > 25 && (
                  <Text className={`text-center text-xs py-2 ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                    Showing first 25 of {previewData.rows.length} rows. Download CSV for full dataset.
                  </Text>
                )}
              </ScrollView>
            )}

            <TouchableOpacity
              onPress={() => {
                setPreviewVisible(false);
                if (previewData.type) handleExport(previewData.type, previewData.title);
              }}
              className="bg-rose-400 active:bg-rose-500 py-3 rounded-xl items-center flex-row justify-center shadow-xs"
            >
              <Download size={15} color="#FFFFFF" />
              <Text className="text-white font-bold text-xs ml-2">Download Full CSV</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
