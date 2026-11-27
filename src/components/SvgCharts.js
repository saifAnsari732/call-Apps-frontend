import React from 'react';
import { View, Text, useWindowDimensions } from 'react-native';
import Svg, { Rect, Circle, G, Text as SvgText } from 'react-native-svg';

// 1. Grouped Horizontal Bar Chart for Telecaller Performance
export function TelecallerPerformanceChart({ data, isDark }) {
  const { width: screenWidth } = useWindowDimensions();

  if (!data || data.length === 0) {
    return (
      <View className="py-8 justify-center items-center">
        <Text className={`text-xs font-medium ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
          No performance data available
        </Text>
      </View>
    );
  }

  const labelWidth = 84;
  const chartWidth = Math.max(240, Math.min(screenWidth - 72, 680));
  const barContainerWidth = Math.max(120, chartWidth - labelWidth);
  const rowHeight = 62;
  const chartHeight = data.length * rowHeight + 24;

  // Find max value for scaling
  let maxValue = 1;
  data.forEach(item => {
    const total = (item.freshLeads || 0) + (item.followUps || 0) + (item.interested || 0) + (item.notConnected || 0) + (item.closed || 0);
    if (total > maxValue) maxValue = total;
  });

  // Color mappings
  const colors = {
    fresh: '#94A3B8', // slate-400
    followUps: '#F59E0B', // amber-500
    interested: '#10B981', // emerald-500
    notConnected: '#FB7185', // rose-400 soft light pink
    closed: '#8B5CF6', // purple-500
  };

  return (
    <View className="my-1">
      <Svg width={chartWidth} height={chartHeight}>
        <G>
          {data.map((item, index) => {
            const y = index * rowHeight + 12;
            const values = [
              { key: 'fresh', val: item.freshLeads || 0 },
              { key: 'followUps', val: item.followUps || 0 },
              { key: 'interested', val: item.interested || 0 },
              { key: 'notConnected', val: item.notConnected || 0 },
              { key: 'closed', val: item.closed || 0 }
            ];

            let accumulatedWidth = 0;

            return (
              <G key={index}>
                <SvgText
                  x={0}
                  y={y + 20}
                  fill={isDark ? '#E2E8F0' : '#334155'}
                  fontSize="12"
                  fontWeight="bold"
                >
                  {item.telecallerName && item.telecallerName.length > 10
                    ? `${item.telecallerName.substring(0, 9)}...`
                    : item.telecallerName || 'Caller'}
                </SvgText>

                {values.map((valObj) => {
                  if (valObj.val === 0) return null;
                  const segmentWidth = Math.max(4, (valObj.val / maxValue) * barContainerWidth);
                  const barX = labelWidth + accumulatedWidth;
                  accumulatedWidth += segmentWidth;

                  return (
                    <Rect
                      key={valObj.key}
                      x={barX}
                      y={y + 8}
                      width={segmentWidth}
                      height={18}
                      rx={4}
                      fill={colors[valObj.key]}
                    />
                  );
                })}

                {accumulatedWidth === 0 && (
                  <Rect
                    x={labelWidth}
                    y={y + 8}
                    width={14}
                    height={18}
                    rx={4}
                    fill={isDark ? '#475569' : '#E2E8F0'}
                  />
                )}

                <SvgText
                  x={labelWidth}
                  y={y + 40}
                  fill={isDark ? '#CBD5E1' : '#64748B'}
                  fontSize="10"
                >
                  {`Int: ${item.interested || 0}  |  Closed: ${item.closed || 0}  |  FU: ${item.followUps || 0}`}
                </SvgText>
              </G>
            );
          })}
        </G>
      </Svg>

      {/* Legends */}
      <View className="flex-row flex-wrap gap-x-4 gap-y-2 mt-3 px-1">
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full mr-1.5" style={{ backgroundColor: colors.fresh }} />
          <Text className={`text-[10px] font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>Assigned/Fresh</Text>
        </View>
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full mr-1.5" style={{ backgroundColor: colors.followUps }} />
          <Text className={`text-[10px] font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>Follow Ups</Text>
        </View>
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full mr-1.5" style={{ backgroundColor: colors.interested }} />
          <Text className={`text-[10px] font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>Interested</Text>
        </View>
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full mr-1.5" style={{ backgroundColor: colors.notConnected }} />
          <Text className={`text-[10px] font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>Not Connected</Text>
        </View>
        <View className="flex-row items-center">
          <View className="w-2.5 h-2.5 rounded-full mr-1.5" style={{ backgroundColor: colors.closed }} />
          <Text className={`text-[10px] font-semibold ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>Closed</Text>
        </View>
      </View>
    </View>
  );
}

// 2. Conversion Analytics Donut Chart
export function ConversionDonutChart({ connected, notConnected, conversionRate, isDark }) {
  const size = 144;
  const strokeWidth = 15;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;

  const total = connected + notConnected;
  const connectedPercent = total > 0 ? (connected / total) * 100 : 0;
  const notConnectedPercent = total > 0 ? (notConnected / total) * 100 : 0;

  const strokeDashoffsetConnected = circumference - (connectedPercent / 100) * circumference;
  const strokeDashoffsetNotConnected = circumference - (notConnectedPercent / 100) * circumference;

  return (
    <View className="flex-row items-center justify-around py-3">
      {/* Circle Graph */}
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <G transform={`rotate(-90, ${size / 2}, ${size / 2})`}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={isDark ? '#475569' : '#F1F5F9'}
              strokeWidth={strokeWidth}
              fill="none"
            />
            {connected > 0 && (
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke="#10B981"
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffsetConnected}
                strokeLinecap="round"
                fill="none"
              />
            )}
            {notConnected > 0 && (
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                stroke="#FB7185"
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffsetNotConnected}
                transform={`rotate(${connected > 0 ? (connectedPercent / 100) * 360 : 0}, ${size / 2}, ${size / 2})`}
                strokeLinecap="round"
                fill="none"
              />
            )}
          </G>
        </Svg>
        <View className="absolute inset-0 justify-center items-center">
          <Text className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
            {conversionRate}%
          </Text>
          <Text className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
            Conversions
          </Text>
        </View>
      </View>

      {/* Info Stats */}
      <View className="space-y-3 px-3">
        <View>
          <View className="flex-row items-center">
            <View className="w-3 h-3 bg-[#10B981] rounded-sm mr-2" />
            <Text className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
              Connected Calls
            </Text>
          </View>
          <Text className={`text-base font-bold ml-5 ${isDark ? 'text-white' : 'text-slate-800'}`}>
            {connected} <Text className={`text-xs font-normal ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>({Math.round(connectedPercent)}%)</Text>
          </Text>
        </View>

        <View>
          <View className="flex-row items-center">
            <View className="w-3 h-3 bg-[#FB7185] rounded-sm mr-2" />
            <Text className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
              Not Connected
            </Text>
          </View>
          <Text className={`text-base font-bold ml-5 ${isDark ? 'text-white' : 'text-slate-800'}`}>
            {notConnected} <Text className={`text-xs font-normal ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>({Math.round(notConnectedPercent)}%)</Text>
          </Text>
        </View>

        <View className={`border-t pt-2 ${isDark ? 'border-slate-600' : 'border-slate-100'}`}>
          <Text className={`text-[10px] uppercase tracking-wider font-semibold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
            Total Logs Checked
          </Text>
          <Text className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-800'}`}>
            {total} Calls
          </Text>
        </View>
      </View>
    </View>
  );
}
