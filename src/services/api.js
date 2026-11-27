import axios from 'axios';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../store/authStore';
import Constants from 'expo-constants';

const getBaseUrl = () => {
  if (Platform.OS === 'web') {
    return 'http://localhost:3001/api';
  }
  // Dynamically resolve local host IP when running via Expo on physical device or emulator
  const hostUri = Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoGo?.debuggerHost || '';
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host) return `http://${host}:3001/api`;
  }
  return 'http://192.168.0.107:3001/api';
};

const api = axios.create({
  baseURL: getBaseUrl(),
  timeout: 60000, // Increased to 60 seconds for Render free tier cold starts
  headers: {
    'Content-Type': 'application/json'
  }
});

// Interceptor to inject JWT Auth Token dynamically
api.interceptors.request.use(
  async (config) => {
    let token = useAuthStore.getState().token;
    if (!token) {
      try {
        const stored = await AsyncStorage.getItem('token');
        if (stored && stored !== 'undefined' && stored !== 'null') {
          token = stored.startsWith('"') ? JSON.parse(stored) : stored;
        }
      } catch {}
    }
    if (token) {
      token = typeof token === 'string' ? token.replace(/^["']|["']$/g, '').trim() : token;
      if (token && token !== 'undefined' && token !== 'null') {
        config.headers['Authorization'] = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Offline Queue Management with in-memory fast-path & subscriber notifications
const OFFLINE_QUEUE_KEY = 'offline_request_queue';
let cachedQueueLength = null; // null = unknown (check once), 0 = empty fast-path
let isSyncingQueue = false;
const queueListeners = new Set();

const notifyQueueListeners = (len) => {
  cachedQueueLength = len;
  queueListeners.forEach((cb) => {
    try { cb(len); } catch {}
  });
};

export const subscribeOfflineQueue = (listener) => {
  queueListeners.add(listener);
  return () => queueListeners.delete(listener);
};

export const getOfflineQueue = async () => {
  try {
    const queue = await AsyncStorage.getItem(OFFLINE_QUEUE_KEY);
    const parsed = queue ? JSON.parse(queue) : [];
    cachedQueueLength = parsed.length;
    return parsed;
  } catch {
    cachedQueueLength = 0;
    return [];
  }
};

export const saveOfflineQueue = async (queue) => {
  try {
    await AsyncStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
    notifyQueueListeners(queue.length);
  } catch (err) {
    console.error('Error saving offline queue:', err);
  }
};

export const enqueueOfflineRequest = async (config) => {
  const queue = await getOfflineQueue();
  const newRequest = {
    id: Date.now().toString(),
    url: config.url,
    method: config.method,
    data: config.data,
    headers: config.headers,
    timestamp: new Date().toISOString()
  };

  // Prevent duplicate submissions of the exact same event
  const isDuplicate = queue.some(
    r => r.url === newRequest.url &&
         JSON.stringify(r.data) === JSON.stringify(newRequest.data)
  );

  if (!isDuplicate) {
    queue.push(newRequest);
    await saveOfflineQueue(queue);
  }
};

// Process / Sync Offline Queue
export const syncOfflineRequests = async () => {
  if (isSyncingQueue || cachedQueueLength === 0) {
    return { success: true, count: 0 };
  }
  isSyncingQueue = true;
  try {
    const queue = await getOfflineQueue();
    if (queue.length === 0) return { success: true, count: 0 };

    const remainingQueue = [];
    let successCount = 0;

    for (const req of queue) {
      try {
        await axios({
          url: `${api.defaults.baseURL}${req.url}`,
          method: req.method,
          data: req.data,
          headers: {
            ...req.headers,
            Authorization: `Bearer ${useAuthStore.getState().token}`
          }
        });
        successCount++;
      } catch (error) {
        if (error.response && error.response.status >= 400 && error.response.status < 500) {
          // Drop non-retryable 4xx poison-pill requests
        } else {
          remainingQueue.push(req);
        }
      }
    }

    await saveOfflineQueue(remainingQueue);
    return { success: remainingQueue.length === 0, count: successCount };
  } finally {
    isSyncingQueue = false;
  }
};

// Interceptor to catch network connectivity issues and queue modifications
api.interceptors.response.use(
  (response) => {
    // Fast-path: skip AsyncStorage completely when queue is known empty
    if (cachedQueueLength === null || cachedQueueLength > 0) {
      syncOfflineRequests().catch(() => {});
    }
    return response;
  },
  async (error) => {
    if (error.response && (error.response.status === 401 || (error.response.status === 403 && String(error.response.data?.error || '').toLowerCase().includes('token')))) {
      // Do not trigger automatic logout for login or register endpoint failures (invalid credentials is not session expiry)
      const reqUrl = String(error.config?.url || '');
      if (reqUrl.includes('/auth/login') || reqUrl.includes('/auth/register')) {
        return Promise.reject(error);
      }

      // ONLY trigger automatic logout if the request actually sent an Authorization token that was rejected by backend
      const sentAuth = error.config?.headers?.['Authorization'] || error.config?.headers?.Authorization;
      if (sentAuth && useAuthStore.getState().isAuthenticated) {
        console.warn('Session expired or unauthorized - logging out automatically.');
        useAuthStore.getState().logout();
      }
      return Promise.reject(error);
    }

    const originalRequest = error.config;
    const isNetworkError = !error.response && (error.message === 'Network Error' || error.code === 'ECONNABORTED');

    // Only queue mutating requests (POST, PUT, PATCH, DELETE) that fail due to network
    if (isNetworkError && originalRequest && ['post', 'put', 'patch', 'delete'].includes(originalRequest.method?.toLowerCase())) {
      // Do not offline-queue authentication endpoints
      if (originalRequest.url && originalRequest.url.includes('/auth/')) {
        return Promise.reject(error);
      }
      
      await enqueueOfflineRequest(originalRequest);
      // Return a mock successful response so the client UI can proceed gracefully
      return Promise.resolve({
        data: { _offlineSyncedLater: true, message: 'Saved offline. Will sync when connection is restored.' },
        status: 202,
        statusText: 'Accepted'
      });
    }

    return Promise.reject(error);
  }
);

export default api;
