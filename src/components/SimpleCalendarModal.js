import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal } from 'react-native';
import { X, ChevronLeft, ChevronRight } from 'lucide-react-native';

export default function SimpleCalendarModal({ visible, onClose, onSelect, isDark, title }) {
  const [currentDate, setCurrentDate] = useState(new Date());
  
  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
  const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
  
  const days = [];
  for (let i = 0; i < firstDay; i++) days.push(null);
  for (let i = 1; i <= daysInMonth; i++) days.push(i);
  
  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const today = new Date();
  const isCurrentMonth =
    today.getFullYear() === currentDate.getFullYear() &&
    today.getMonth() === currentDate.getMonth();

  const changeMonth = (offset) => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + offset, 1));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 justify-center items-center bg-slate-800/45 px-4">
        <View className={`w-full max-w-sm rounded-3xl p-5 shadow-xl border ${isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-200'}`}>
          <View className="flex-row justify-between items-center mb-4">
            <Text className={`font-bold text-lg ${isDark ? 'text-white' : 'text-slate-800'}`}>{title}</Text>
            <TouchableOpacity
              onPress={onClose}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className={`p-2 rounded-full ${isDark ? 'bg-slate-600' : 'bg-slate-100'}`}
            >
              <X size={16} color={isDark ? '#E2E8F0' : '#475569'} />
            </TouchableOpacity>
          </View>
          
          <View className="flex-row justify-between items-center mb-5">
            <TouchableOpacity
              onPress={() => changeMonth(-1)}
              className={`p-2.5 rounded-xl border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-50 border-slate-200'}`}
            >
              <ChevronLeft size={18} color={isDark ? '#FFFFFF' : '#334155'} />
            </TouchableOpacity>
            <Text className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-800'}`}>
              {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
            </Text>
            <TouchableOpacity
              onPress={() => changeMonth(1)}
              className={`p-2.5 rounded-xl border ${isDark ? 'bg-slate-600 border-slate-500' : 'bg-slate-50 border-slate-200'}`}
            >
              <ChevronRight size={18} color={isDark ? '#FFFFFF' : '#334155'} />
            </TouchableOpacity>
          </View>
          
          <View className="flex-row flex-wrap">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
              <Text key={d} className={`w-[14.2%] text-center text-xs mb-3 font-bold ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>{d}</Text>
            ))}
            {days.map((d, i) => {
              const isToday = isCurrentMonth && d === today.getDate();
              return (
                <TouchableOpacity
                  key={i}
                  disabled={!d}
                  onPress={() => {
                    if (d) {
                      const selected = new Date(currentDate.getFullYear(), currentDate.getMonth(), d);
                      const tzOffset = selected.getTimezoneOffset() * 60000;
                      const localISOTime = (new Date(selected - tzOffset)).toISOString().slice(0, -1).split('T')[0];
                      onSelect(localISOTime);
                    }
                  }}
                  className={`w-[14.2%] aspect-square items-center justify-center rounded-full mb-1 ${
                    isToday
                      ? 'bg-rose-400'
                      : !d
                        ? ''
                        : isDark
                          ? 'active:bg-slate-600'
                          : 'active:bg-slate-100'
                  }`}
                >
                  <Text
                    className={`font-semibold text-sm ${
                      isToday ? 'text-white font-bold' : !d ? '' : isDark ? 'text-white' : 'text-slate-800'
                    }`}
                  >
                    {d || ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}
