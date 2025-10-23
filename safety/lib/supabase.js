import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@env';
import AsyncStorage from '@react-native-async-storage/async-storage';
import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';

console.log('Supabase Config:', {
  url: SUPABASE_URL ? 'Loaded' : 'Missing',
  key: SUPABASE_ANON_KEY ? 'Loaded' : 'Missing'
});

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

// ✅ Device ID management - SINGLE consistent ID per device
export const getDeviceId = async () => {
  try {
    let deviceId = await AsyncStorage.getItem('device_id');
    if (!deviceId) {
      // Generate a consistent device ID that never changes
      deviceId = `device_${Platform.OS}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      await AsyncStorage.setItem('device_id', deviceId);
      console.log('📱 Generated NEW device ID:', deviceId);
    } else {
      console.log('📱 Using EXISTING device ID:', deviceId);
    }
    return deviceId;
  } catch (error) {
    console.error('Error getting device ID:', error);
    return 'unknown_device';
  }
};

// ✅ Get current logged in user for this specific device
export const getCurrentLoggedInUser = async () => {
  try {
    const deviceId = await getDeviceId();
    console.log('🔍 Checking for user logged in on device:', deviceId);
    
    const { data: users, error } = await supabase
      .from('registered')
      .select('*')
      .eq('device_id', deviceId)
      .eq('is_logged_in', true)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        console.log('ℹ️ No user logged in on this device');
        return null;
      }
      console.error('Error fetching logged in user:', error);
      return null;
    }

    console.log('✅ User logged in on this device:', users?.name);
    return users;
  } catch (error) {
    console.error('Error in getCurrentLoggedInUser:', error);
    return null;
  }
};

// ✅ Logout user from this specific device
export const logoutUserFromDevice = async (empId = null) => {
  try {
    const deviceId = await getDeviceId();
    
    let query = supabase
      .from('registered')
      .update({ 
        is_logged_in: false,
        device_id: null,
        last_logout: new Date().toISOString()
      })
      .eq('device_id', deviceId);

    if (empId) {
      query = query.eq('emp_id', empId);
    }

    const { error } = await query;

    if (error) {
      console.error('Error logging out user:', error);
      return false;
    }

    console.log('✅ User logged out from device:', deviceId);
    return true;
  } catch (error) {
    console.error('Error in logoutUserFromDevice:', error);
    return false;
  }
};