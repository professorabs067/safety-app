import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase, getCurrentLoggedInUser } from '../lib/supabase';

const UserProfilePage = ({ navigation, route }) => {
  const { userData, isDarkMode: parentDarkMode = true } = route.params || {};
  
  const [user, setUser] = useState({
    name: '',
    email: '',
    phone: '',
    employeeId: '',
    project: 'MEIL Project Site'
  });
  const [isDarkMode, setIsDarkMode] = useState(parentDarkMode);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (parentDarkMode !== undefined) {
      setIsDarkMode(parentDarkMode);
    }
  }, [parentDarkMode]);

  useEffect(() => {
    fetchUserData();
  }, [userData]);

  const fetchUserData = async () => {
    try {
      setLoading(true);
      console.log('🔄 Fetching user profile data...');

      // First try to use userData from props
      if (userData?.name) {
        console.log('✅ Using userData from props:', userData);
        setUser({
          name: userData.name,
          email: userData.email || '',
          phone: userData.phone || '',
          employeeId: userData.emp_id || 'EMP-2024-001',
          project: userData.project || 'MEIL Project Site'
        });
        setLoading(false);
        return;
      }

      // If no userData in props, try to get from local storage
      const currentUser = await getCurrentLoggedInUser();
      
      if (currentUser) {
        console.log('✅ Current user found on device:', currentUser);
        setUser({
          name: currentUser.name,
          email: currentUser.email || '',
          phone: currentUser.phone || '',
          employeeId: currentUser.emp_id || 'EMP-2024-001',
          project: currentUser.project || 'MEIL Project Site'
        });
      } else {
        console.log('❌ No user data available');
        // If no user data, redirect to login using navigation
        Alert.alert('Session Expired', 'Please login again to continue.', [
          {
            text: 'OK',
            onPress: () => {
              navigation.reset({
                index: 0,
                routes: [{ name: 'AuthScreen' }],
              });
            }
          }
        ]);
      }
    } catch (error) {
      console.error('❌ Error fetching user data:', error);
      Alert.alert('Error', 'Failed to load user profile');
    } finally {
      setLoading(false);
    }
  };

 const handleLogout = async () => {
  Alert.alert(
    'Logout',
    'Are you sure you want to logout?',
    [
      { text: 'Cancel', style: 'cancel' },
      { 
        text: 'Logout', 
        style: 'destructive',
        onPress: async () => {
          try {
            // Get current user data to identify which record to update
            const currentUser = await getCurrentLoggedInUser();
            
            if (currentUser?.emp_id) {
              // Update is_logged_in to false in the registered table
              const { error } = await supabase
                .from('registered')
                .update({ 
                  is_logged_in: false,
                  last_logout: new Date().toISOString()
                })
                .eq('emp_id', currentUser.emp_id);

              if (error) {
                console.error('Error updating logout status:', error);
                // Continue with logout even if update fails
              } else {
                console.log('✅ Logout status updated in database');
              }
            }

            // Clear any local storage/session data
            // You might want to add your local storage clearing logic here
            // For example, if you're using AsyncStorage:
            // await AsyncStorage.removeItem('currentUser');
            
            // Navigate to auth screen
            navigation.reset({
              index: 0,
              routes: [{ name: 'AuthScreen' }],
            });

          } catch (error) {
            console.error('Error during logout:', error);
            // Even if there's an error, still navigate to auth screen
            navigation.reset({
              index: 0,
              routes: [{ name: 'AuthScreen' }],
            });
          }
        }
      },
    ]
  );
};
  const handleBack = () => {
    navigation.goBack();
  };

  const styles = getStyles(isDarkMode);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, isDarkMode ? styles.darkContainer : styles.lightContainer]}>
        <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={[styles.loadingText, isDarkMode ? styles.darkText : styles.lightText]}>
            Loading profile...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, isDarkMode ? styles.darkContainer : styles.lightContainer]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      
      {/* Header */}
      <View style={[styles.header, isDarkMode ? styles.darkHeader : styles.lightHeader]}>
        <TouchableOpacity style={styles.backButton} onPress={handleBack}>
          <Ionicons name="arrow-back" size={24} color={isDarkMode ? '#FFFFFF' : '#1E293B'} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={[styles.screenTitle, isDarkMode ? styles.darkText : styles.lightText]}>
            Profile
          </Text>
          <Text style={[styles.screenSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
            Manage your account information
          </Text>
        </View>
        <View style={styles.placeholder} />
      </View>

      {/* User Profile Card */}
      <View style={[styles.profileCard, isDarkMode ? styles.darkCard : styles.lightCard]}>
        {/* Avatar */}
        <View style={styles.avatarContainer}>
          <View style={[styles.avatar, { backgroundColor: isDarkMode ? '#334155' : '#F1F5F9' }]}>
            <Ionicons name="person" size={40} color={isDarkMode ? '#94A3B8' : '#64748B'} />
          </View>
          {/* <View style={styles.onlineIndicator} /> */}
        </View>

        {/* User Info */}
        <Text style={[styles.userName, isDarkMode ? styles.darkText : styles.lightText]}>
          {user.name}
        </Text>
        <Text style={[styles.userTitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
          Site Supervisor
        </Text>

        {/* User Details */}
        <View style={styles.detailsContainer}>
          <View style={[styles.detailSection, isDarkMode ? styles.darkDetailSection : styles.lightDetailSection]}>
            <View style={styles.detailRow}>
              <View style={[styles.iconContainer, { backgroundColor: isDarkMode ? '#334155' : '#F1F5F9' }]}>
                <Ionicons name="id-card" size={20} color="#3B82F6" />
              </View>
              <View style={styles.detailText}>
                <Text style={[styles.detailLabel, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Employee ID
                </Text>
                <Text style={[styles.detailValue, isDarkMode ? styles.darkText : styles.lightText]}>
                  {user.employeeId}
                </Text>
              </View>
            </View>

            <View style={[styles.separator, { backgroundColor: isDarkMode ? '#334155' : '#F1F5F9' }]} />

            <View style={styles.detailRow}>
              <View style={[styles.iconContainer, { backgroundColor: isDarkMode ? '#334155' : '#F1F5F9' }]}>
                <Ionicons name="mail" size={20} color="#3B82F6" />
              </View>
              <View style={styles.detailText}>
                <Text style={[styles.detailLabel, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Email Address
                </Text>
                <Text style={[styles.detailValue, isDarkMode ? styles.darkText : styles.lightText]}>
                  {user.email || 'Not provided'}
                </Text>
              </View>
            </View>

            <View style={[styles.separator, { backgroundColor: isDarkMode ? '#334155' : '#F1F5F9' }]} />

            <View style={styles.detailRow}>
              <View style={[styles.iconContainer, { backgroundColor: isDarkMode ? '#334155' : '#F1F5F9' }]}>
                <Ionicons name="call" size={20} color="#3B82F6" />
              </View>
              <View style={styles.detailText}>
                <Text style={[styles.detailLabel, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Mobile Number
                </Text>
                <Text style={[styles.detailValue, isDarkMode ? styles.darkText : styles.lightText]}>
                  {user.phone || 'Not provided'}
                </Text>
              </View>
            </View>

            <View style={[styles.separator, { backgroundColor: isDarkMode ? '#334155' : '#F1F5F9' }]} />

            <View style={styles.detailRow}>
              <View style={[styles.iconContainer, { backgroundColor: isDarkMode ? '#334155' : '#F1F5F9' }]}>
                <Ionicons name="business" size={20} color="#3B82F6" />
              </View>
              <View style={styles.detailText}>
                <Text style={[styles.detailLabel, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Project Site
                </Text>
                <Text style={[styles.detailValue, isDarkMode ? styles.darkText : styles.lightText]}>
                  {user.project}
                </Text>
              </View>
            </View>
          </View>

          {/* Logout Button */}
          <TouchableOpacity 
            style={styles.logoutButton} 
            onPress={handleLogout}
          >
            <View style={styles.logoutButtonContent}>
              <Ionicons name="log-out-outline" size={20} color="#FFFFFF" />
              <Text style={styles.logoutButtonText}>Logout Account</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const getStyles = (isDarkMode) => StyleSheet.create({
  container: {
    flex: 1,
  },
  darkContainer: {
    backgroundColor: '#0F172A',
  },
  lightContainer: {
    backgroundColor: '#F8FAFC',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  darkHeader: {
    backgroundColor: '#1E293B',
  },
  lightHeader: {
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    padding: 8,
  },
  headerContent: {
    flex: 1,
    alignItems: 'center',
  },
  screenTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
    textAlign: 'center',
  },
  screenSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  placeholder: {
    width: 40,
  },
  profileCard: {
    margin: 20,
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: isDarkMode ? 0 : 0.1,
    shadowRadius: 8,
    elevation: isDarkMode ? 0 : 4,
  },
  darkCard: {
    backgroundColor: '#1E293B',
  },
  lightCard: {
    backgroundColor: '#FFFFFF',
  },
  avatarContainer: {
    alignItems: 'center',
    marginBottom: 20,
    position: 'relative',
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: isDarkMode ? '#334155' : '#F1F5F9',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#f3f3f3',
    borderWidth: 3,
    borderColor: isDarkMode ? '#1E293B' : '#FFFFFF',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  userTitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
    fontWeight: '500',
  },
  detailsContainer: {
    gap: 0,
  },
  detailSection: {
    borderRadius: 12,
    padding: 4,
    marginBottom: 24,
  },
  darkDetailSection: {
    backgroundColor: '#0F172A',
  },
  lightDetailSection: {
    backgroundColor: '#F8FAFC',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  detailText: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 12,
    marginBottom: 4,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  separator: {
    height: 1,
    marginHorizontal: 12,
  },
  logoutButton: {
    backgroundColor: '#EF4444',
    borderRadius: 12,
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  logoutButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  logoutButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginLeft: 8,
  },
  darkText: {
    color: '#FFFFFF',
  },
  lightText: {
    color: '#1E293B',
  },
  darkSubtext: {
    color: '#94A3B8',
  },
  lightSubtext: {
    color: '#64748B',
  },
});

export default UserProfilePage;