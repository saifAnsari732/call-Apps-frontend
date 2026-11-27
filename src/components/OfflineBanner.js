import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { WifiOff, RotateCw } from 'lucide-react-native';
import { getOfflineQueue, syncOfflineRequests, subscribeOfflineQueue } from '../services/api';

export default function OfflineBanner() {
  const [queueCount, setQueueCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const checkQueue = async () => {
    const queue = await getOfflineQueue();
    setQueueCount(queue.length);
  };

  useEffect(() => {
    checkQueue();
    const unsub = subscribeOfflineQueue((len) => setQueueCount(len));
    return unsub;
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await syncOfflineRequests();
      await checkQueue();
    } catch (err) {
      console.log('Manual sync failed:', err.message);
    } finally {
      setSyncing(false);
    }
  };

  if (queueCount === 0) return null;

  return (
    <View className="bg-slate-700 px-4 py-2.5 flex-row justify-between items-center shadow-sm">
      <View className="flex-row items-center flex-1">
        <WifiOff size={15} color="#FFFFFF" />
        <Text className="text-white text-xs font-semibold ml-2.5 flex-1">
          Offline Mode: {queueCount} pending {queueCount === 1 ? 'change' : 'changes'} saved locally
        </Text>
      </View>
      <TouchableOpacity
        onPress={handleSync}
        disabled={syncing}
        className="bg-rose-400 active:bg-rose-500 px-3 py-1.5 rounded-lg flex-row items-center"
      >
        {syncing ? (
          <ActivityIndicator size="small" color="#FFFFFF" style={{ marginRight: 4 }} />
        ) : (
          <RotateCw size={12} color="#FFFFFF" style={{ marginRight: 6 }} />
        )}
        <Text className="text-white text-[10px] font-bold uppercase tracking-wider">Sync</Text>
      </TouchableOpacity>
    </View>
  );
}
