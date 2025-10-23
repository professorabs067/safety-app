import { View, Text, StyleSheet, Animated, Dimensions } from "react-native";
import { useEffect, useRef, useState } from "react";
import { supabase, getCurrentLoggedInUser, getDeviceId } from '../lib/supabase';

const { width: screenWidth } = Dimensions.get('window');

export default function Splash({ navigation }) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const [loadingStatus, setLoadingStatus] = useState('Initializing app...');

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 1500,
      useNativeDriver: true,
    }).start();

    Animated.timing(progressAnim, {
      toValue: 1,
      duration: 2500,
      useNativeDriver: false,
    }).start();

    initializeApp();
  }, []);

  const initializeApp = async () => {
    try {
      console.log('🚀 Starting app initialization...');
      setLoadingStatus('Checking device...');
      
      // Get device ID first
      const deviceId = await getDeviceId();
      console.log('📱 Device ID:', deviceId);
      
      setLoadingStatus('Checking authentication...');
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      await checkUserStatus();
      
    } catch (error) {
      console.error('❌ App initialization failed:', error);
      redirectToAuthScreen('App startup error');
    }
  };

  const checkUserStatus = async () => {
    try {
      console.log('🔐 Checking user status for THIS device...');
      setLoadingStatus('Checking login status...');
      
      // Get user logged in on THIS device
      const loggedInUser = await getCurrentLoggedInUser();
      
      if (loggedInUser) {
        console.log('✅ User found on this device:', loggedInUser.name);
        console.log('📋 User status:', {
          is_temporary_password: loggedInUser.is_temporary_password,
          detailscreen_submit: loggedInUser.detailscreen_submit,
          last_login: loggedInUser.last_login
        });
        
        navigateBasedOnUserStatus(loggedInUser);
      } else {
        console.log('ℹ️ No user logged in on this device');
        redirectToAuthScreen('Please login to continue');
      }
      
    } catch (error) {
      console.error('❌ User status check failed:', error);
      redirectToAuthScreen('Please login to continue');
    }
  };

  const navigateBasedOnUserStatus = (userData) => {
    setLoadingStatus('Welcome back, ' + userData.name + '!');
    
    console.log('🧭 Navigation decision for:', userData.name);
    console.log('- Temporary password:', userData.is_temporary_password);
    console.log('- Details submitted:', userData.detailscreen_submit);

    const navigationUserData = {
      ...userData,
      auth_id: userData.auth_id
    };

    setTimeout(() => {
      if (userData.is_temporary_password) {
        console.log('🔑 Redirecting to ChangePasswordScreen');
        navigation.replace("ChangePasswordScreen", { 
          userData: navigationUserData,
          isFirstLogin: true
        });
      }
      else if (!userData.detailscreen_submit) {
        console.log('📋 Redirecting to DetailsScreen');
        navigation.replace("DetailsScreen", { 
          userData: navigationUserData 
        });
      }
      else {
        console.log('🏠 Redirecting to HomeScreen');
        navigation.replace("HomeScreen", { 
          userData: navigationUserData 
        });
      }
    }, 1000);
  };

  const redirectToAuthScreen = (reason) => {
    console.log(`🔀 Redirecting to AuthScreen: ${reason}`);
    setLoadingStatus(reason);
    setTimeout(() => navigation.replace("AuthScreen"), 1500);
  };

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, screenWidth * 0.6]
  });

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.logoCircle, { opacity: fadeAnim }]}>
        <Text style={styles.logoIcon}>⚡</Text>
      </Animated.View>
      
      <Animated.Text style={[styles.title, { opacity: fadeAnim }]}>
        MEIL Safety App
      </Animated.Text>
      
      <Animated.Text style={[styles.subtitle, { opacity: fadeAnim }]}>
        Health, Safety & Environment
      </Animated.Text>
      
      <Animated.View style={[styles.loadingContainer, { opacity: fadeAnim }]}>
        <Text style={styles.loadingText}>{loadingStatus}</Text>
        
        <View style={styles.progressBarContainer}>
          <Animated.View 
            style={[
              styles.progressBar,
              { width: progressWidth }
            ]} 
          />
        </View>
      </Animated.View>
    </View>
  );
}

// ... styles remain the same
const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    justifyContent: "center", 
    alignItems: "center", 
    backgroundColor: "#0a4c97", 
    padding: 20 
  },
  logoCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 25,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  logoIcon: {
    fontSize: 48,
  },
  title: { 
    fontSize: 28, 
    fontWeight: "bold", 
    color: "#fff", 
    marginBottom: 8,
    textAlign: 'center'
  },
  subtitle: { 
    fontSize: 16, 
    fontWeight: "500", 
    color: "#fff",
    textAlign: 'center',
    marginBottom: 40
  },
  loadingContainer: {
    alignItems: 'center',
    marginTop: 30,
    width: '80%'
  },
  loadingText: {
    color: '#fff',
    fontSize: 14,
    marginBottom: 15,
    textAlign: 'center'
  },
  progressBarContainer: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderRadius: 3,
    overflow: 'hidden'
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#fff',
    borderRadius: 3
  }
});