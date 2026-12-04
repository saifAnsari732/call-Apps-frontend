import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const useAuthStore = create((set, get) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,
  rememberMe: true,

  // Set initial state from AsyncStorage in one batched read
  initAuth: async () => {
    set({ isLoading: true });
    try {
      const entries = await AsyncStorage.multiGet(['token', 'user', 'rememberMe']);
      const map = Object.fromEntries(entries);
      const storedToken = map.token;
      const storedUser = map.user;
      const storedRemember = map.rememberMe;

      const remember = storedRemember !== 'false';
      set({ rememberMe: remember });

      if (storedToken && storedUser && storedToken !== 'undefined' && storedUser !== 'undefined' && storedToken !== 'null' && remember) {
        let token, user;
        try {
          token = storedToken.startsWith('"') ? JSON.parse(storedToken) : storedToken;
          if (typeof token === 'string') {
            token = token.replace(/^["']|["']$/g, '').trim();
          }
          user = typeof storedUser === 'string' && storedUser.startsWith('{') ? JSON.parse(storedUser) : storedUser;
        } catch {
          token = storedToken;
          user = null;
        }

        if (token && user) {
          set({ token, user, isAuthenticated: true, isLoading: false });

          // Verify token with backend to refresh user info in background (don't block initial render)
          const api = require('../services/api').default;
          api.get('/auth/verify-session').then(async (response) => {
            const freshUser = response.data?.user;
            if (freshUser) {
              await AsyncStorage.setItem('user', JSON.stringify(freshUser));
              set({ user: freshUser });
            }
          }).catch((apiError) => {
            if (apiError.response && (apiError.response.status === 401 || apiError.response.status === 403)) {
              console.warn('[initAuth] Session verification failed, logging out:', apiError.response.data);
              get().logout();
            }
          });
        } else {
          set({ token: null, user: null, isAuthenticated: false, isLoading: false });
        }
      } else {
        set({ token: null, user: null, isAuthenticated: false, isLoading: false });
      }
    } catch (error) {
      console.error('Error initializing auth store:', error);
      set({ token: null, user: null, isAuthenticated: false, isLoading: false });
    } finally {
      set({ isLoading: false });
    }
  },

  login: async (token, user, rememberMe) => {
    try {
      const cleanToken = typeof token === 'string' ? token.replace(/^["']|["']$/g, '').trim() : token;
      set({ token: cleanToken, user, isAuthenticated: true, rememberMe });
      if (rememberMe) {
        await AsyncStorage.multiSet([
          ['token', cleanToken],
          ['user', JSON.stringify(user)],
          ['rememberMe', 'true']
        ]);
      } else {
        await AsyncStorage.multiRemove(['token', 'user']);
        await AsyncStorage.setItem('rememberMe', 'false');
      }
    } catch (error) {
      console.error('Error logging in:', error);
    }
  },

  logout: async () => {
    try {
      try {
        const { unregisterDevicePushToken } = require('../services/pushNotifications');
        await unregisterDevicePushToken();
      } catch {}
      set({ token: null, user: null, isAuthenticated: false });
      await AsyncStorage.multiRemove(['token', 'user']);
    } catch (error) {
      console.error('Error logging out:', error);
    }
  },

  updateUser: async (updatedUser) => {
    try {
      const currentUser = get().user;
      const newUser = { ...currentUser, ...updatedUser };
      set({ user: newUser });
      if (get().rememberMe) {
        await AsyncStorage.setItem('user', JSON.stringify(newUser));
      }
    } catch (error) {
      console.error('Error updating user store:', error);
    }
  }
}));
