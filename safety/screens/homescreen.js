import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Alert,
  StatusBar,
  ActivityIndicator,
  Dimensions,
  AppState,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase, getCurrentLoggedInUser } from '../lib/supabase';

const { width } = Dimensions.get('window');

// Remove expo-notifications and use simple mock
const Notifications = {
  setBadgeCountAsync: () => Promise.resolve(),
};

const HomeScreen = ({ navigation, route }) => {
  const { userData } = route.params || {};
  
  const [user, setUser] = useState({
    name: 'User',
    project: 'MEIL Project Site'
  });
  const [greeting, setGreeting] = useState('');
  const [greetingEmoji, setGreetingEmoji] = useState('');
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState('home');
  const [loading, setLoading] = useState(true);
  const [recentActivities, setRecentActivities] = useState([]);
  const [showAllActivities, setShowAllActivities] = useState(false);
  const [notificationCount, setNotificationCount] = useState(0);
  
  const subscriptionRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);

  // Modules data with Expo icons
  const modules = [
    { id: 1, title: 'Safety Observation', icon: 'eye-outline', color: '#3B82F6', category: 'Monitoring' },
    { id: 2, title: 'Induction Training', icon: 'school-outline', color: '#10B981', category: 'Training' },
    { id: 3, title: 'Daily Training Talk', icon: 'chatbubble-outline', color: '#F59E0B', category: 'Communication' },
    { id: 4, title: 'PEP Talk', icon: 'megaphone-outline', color: '#EF4444', category: 'Communication' },
    { id: 5, title: 'Special Training', icon: 'construct-outline', color: '#8B5CF6', category: 'Training' },
    { id: 6, title: 'Safety Advisor', icon: 'shield-checkmark-outline', color: '#06B6D4', category: 'Support' },
    { id: 7, title: 'Stop Work Order', icon: 'hand-left-outline', color: '#DC2626', category: 'Action' },
    { id: 8, title: 'First Aid Case', icon: 'medkit-outline', color: '#059669', category: 'Emergency' },
    { id: 9, title: 'Near Miss Report', icon: 'warning-outline', color: '#D97706', category: 'Reporting' },
    { id: 10, title: 'Dangerous Occurrence', icon: 'alert-circle-outline', color: '#DC2626', category: 'Emergency' },
    { id: 11, title: 'SIC Meeting', icon: 'people-outline', color: '#7C3AED', category: 'Meeting' },
    { id: 12, title: 'Good Practice', icon: 'star-outline', color: '#F59E0B', category: 'Recognition' },
    { id: 13, title: 'Reports', icon: 'bar-chart-outline', color: '#6366F1', category: 'Analytics' },
  ];

  // Set greeting based on time with emojis
  useEffect(() => {
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 12) {
      setGreeting('Good Morning');
      setGreetingEmoji('☀️');
    } else if (hour >= 12 && hour < 17) {
      setGreeting('Good Afternoon');
      setGreetingEmoji('🌤️');
    } else if (hour >= 17 && hour < 21) {
      setGreeting('Good Evening');
      setGreetingEmoji('🌙');
    } else {
      setGreeting('Good Night');
      setGreetingEmoji('🌙');
    }
  }, []);

  // Handle app state changes
  useEffect(() => {
    const handleAppStateChange = (nextAppState) => {
      if (
        appStateRef.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        // App came to foreground, refresh notifications
        fetchNotificationCount();
      }
      appStateRef.current = nextAppState;
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, []);

  // Fetch user data and setup real-time notifications
  useEffect(() => {
    fetchUserData();
    setupRealtimeNotifications();

    return () => {
      // Cleanup subscription when component unmounts
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
      }
    };
  }, [userData]);

  // Initialize recent activities
  useEffect(() => {
    const initialActivities = [
      {
        id: 1,
        type: 'welcome',
        title: 'Welcome to Safety Portal',
        description: 'Get started by exploring safety modules',
        time: 'Just now',
        icon: 'shield-checkmark',
        color: '#3B82F6'
      }
    ];
    setRecentActivities(initialActivities);
  }, []);

  // Update badge count
  const updateBadgeCount = async () => {
    try {
      await Notifications.setBadgeCountAsync(notificationCount);
    } catch (error) {
      console.log('❌ Failed to update badge count:', error);
    }
  };

  const fetchUserData = async () => {
    try {
      setLoading(true);
      console.log('🔄 Starting user data fetch...');
      
      if (userData?.name) {
        console.log('✅ Using userData from props:', userData);
        setUser({
          name: userData.name,
          project: userData.project || 'MEIL Project Site'
        });
        setLoading(false);
        return;
      }

      const currentUser = await getCurrentLoggedInUser();
      
      if (currentUser) {
        console.log('✅ Current user found on device:', currentUser.name);
        setUser({
          name: currentUser.name,
          project: currentUser.project || 'MEIL Project Site'
        });
      } else {
        console.log('❌ No user logged in on this device');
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
      console.error('❌ Error in fetchUserData:', error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch notification count from Supabase
  const fetchNotificationCount = async () => {
    try {
      if (!userData?.id) {
        console.log('❌ No user ID available for fetching notifications');
        return;
      }

      console.log('🔄 Fetching notification count for user:', userData.id);

      const { count, error } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userData.id)
        .eq('is_read', false);

      if (error) {
        console.error('❌ Error fetching notification count:', error);
        return;
      }

      console.log(`✅ Loaded ${count || 0} unread notifications`);
      setNotificationCount(count || 0);
      
      // Update badge count
      updateBadgeCount();
    } catch (error) {
      console.error('❌ Error in fetchNotificationCount:', error);
    }
  };

  // Setup real-time notifications subscription
  const setupRealtimeNotifications = async () => {
    try {
      if (!userData?.id) {
        console.log('❌ No user ID available for real-time notifications');
        return;
      }

      console.log('🔄 Setting up real-time notifications...');

      // Clean up existing subscription
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
      }

      // Subscribe to notifications for this specific user
      subscriptionRef.current = supabase
        .channel(`notifications:user:${userData.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${userData.id}`,
          },
          (payload) => {
            console.log('🔔 Real-time notification update:', payload.eventType);
            
            // Handle different event types
            switch (payload.eventType) {
              case 'INSERT':
                // New notification added
                setNotificationCount(prev => prev + 1);
                break;
                
              case 'UPDATE':
                // Notification updated (marked as read, etc.)
                if (payload.new.is_read) {
                  setNotificationCount(prev => Math.max(0, prev - 1));
                }
                break;
                
              case 'DELETE':
                // Notification deleted
                setNotificationCount(prev => Math.max(0, prev - 1));
                break;
            }
            
            // Update badge count
            updateBadgeCount();
            
            // Show alert for new INSERT notifications when app is active
            if (payload.eventType === 'INSERT' && appStateRef.current === 'active') {
              Alert.alert(
                'New Notification',
                payload.new.title,
                [
                  {
                    text: 'View',
                    onPress: () => handleNotificationPress()
                  },
                  {
                    text: 'Dismiss',
                    style: 'cancel'
                  }
                ]
              );
            }
          }
        )
        .subscribe((status) => {
          console.log('📡 Real-time subscription status:', status);
          if (status === 'SUBSCRIBED') {
            // Initial fetch of notification count after subscription is established
            fetchNotificationCount();
          }
        });

    } catch (error) {
      console.error('❌ Error setting up real-time notifications:', error);
    }
  };

  // Get first name only
  const getFirstName = (fullName) => {
    return fullName.split(' ')[0];
  };

  // Add activity to recent activities (prevents duplicates)
  const addActivity = (module, action = 'opened') => {
    const activityId = `${module.id}-${action}`;
    
    // Check if activity already exists
    const existingActivity = recentActivities.find(activity => 
      activity.id === activityId
    );

    if (existingActivity) {
      // Update existing activity time and move to top
      const updatedActivities = recentActivities.filter(activity => 
        activity.id !== activityId
      );
      setRecentActivities([
        { ...existingActivity, time: 'Just now' },
        ...updatedActivities
      ]);
    } else {
      // Add new activity
      const newActivity = {
        id: activityId,
        type: action,
        title: `${module.title} ${action}`,
        description: `${module.category} module`,
        time: 'Just now',
        icon: module.icon,
        color: module.color
      };
      
      setRecentActivities(prev => [newActivity, ...prev.slice(0, 9)]); // Keep only 10 latest activities
    }
  };

  // Handle module press - navigate to individual module pages without animation
  const handleModulePress = (module) => {
    // Add activity for module opening
    addActivity(module, 'opened');
    
    // Navigate to individual module screen based on module title without animation
    if (module.title === 'Safety Observation') {
      navigation.navigate('SafetyObservationScreen', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else if (module.title === 'Reports') {
      // Navigate to ReportsPage for viewing all reports
      navigation.navigate('ReportsPage', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else if (module.title === 'Daily Training Talk') {
      // Navigate to Daily Training Talk page
      navigation.navigate('DailyTrainingTalk', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else if (module.title === 'Induction Training') {
      // Navigate to Induction Training page
      navigation.navigate('InductionTrainingScreen', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else if (module.title === 'Safety Advisor') {
      // Navigate to Safety Advisor Training page
      navigation.navigate('SafetyAdvisorTraining', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else if (module.title === 'Special Training') {
      // Navigate to Safety Advisor Training page
      navigation.navigate('SpecialTechnicalTraining', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else if (module.title === 'PEP Talk') {
      // Navigate to PEP Talk page
      navigation.navigate('PEPTalk', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else if (module.title === 'Stop Work Order') {
      // Navigate to Stop Work Order page
      navigation.navigate('StopWorkOrderScreen', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else if (module.title === 'First Aid Case') {
      // Navigate to Stop Work Order page
      navigation.navigate('FirstAidCase', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else if (module.title === 'Near Miss Report') {
      // Navigate to Stop Work Order page
      navigation.navigate('NearMissReport', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else if (module.title === 'Dangerous Occurrence') {
      // Navigate to Stop Work Order page
      navigation.navigate('DangerousOccurrence', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else if (module.title === 'SIC Meeting') {
      // Navigate to Stop Work Order page
      navigation.navigate('SICMeeting', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else if (module.title === 'Good Practice') {
      // Navigate to Stop Work Order page
      navigation.navigate('GoodPracticeScreen', { 
        userData: { ...userData, ...user },
        isDarkMode: isDarkMode
      });
    } else {
      // Show alert for other modules since ModuleScreen doesn't exist
      Alert.alert(
        'Coming Soon', 
        `${module.title} module will be available soon!\n\nCategory: ${module.category}`,
        [{ text: 'OK' }]
      );
    }
  };

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
  };

  // Updated profile press handler - navigates to profile page without animation
  const handleProfilePress = () => {
    setActiveTab('profile');
    navigation.navigate('UserProfilePage', { 
      userData: { ...userData, ...user },
      isDarkMode: isDarkMode
    });
  };

  // Handle notification icon press without animation
  const handleNotificationPress = () => {
    navigation.navigate('NotificationsScreen', { 
      userData: { ...userData, ...user },
      isDarkMode: isDarkMode,
      refreshNotifications: fetchNotificationCount
    });
  };

  // Get displayed activities (3 initially, all when showAllActivities is true)
  const displayedActivities = showAllActivities ? recentActivities : recentActivities.slice(0, 3);

  const styles = getStyles(isDarkMode);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, isDarkMode ? styles.darkContainer : styles.lightContainer]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={[styles.loadingText, isDarkMode ? styles.darkText : styles.lightText]}>
            Loading your dashboard...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, isDarkMode ? styles.darkContainer : styles.lightContainer]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      
      {/* Header with Notification Icon */}
      <View style={[styles.header, isDarkMode ? styles.darkHeader : styles.lightHeader]}>
        <View style={styles.headerContent}>
          <View style={styles.userSection}>
            <View style={styles.greetingContainer}>
              <Text style={styles.greetingEmoji}>{greetingEmoji}</Text>
              <Text style={[styles.greeting, isDarkMode ? styles.darkText : styles.lightText]}>
                {greeting}, {getFirstName(user.name)}
              </Text>
            </View>
            <Text style={[styles.userProject, isDarkMode ? styles.darkText : styles.lightText]}>
              {user.project}
            </Text>
          </View>
          
          <View style={styles.headerActions}>
            <TouchableOpacity 
              style={[styles.iconButton, isDarkMode ? styles.darkIconButton : styles.lightIconButton]}
              onPress={handleNotificationPress}
            >
              <Ionicons 
                name="notifications-outline" 
                size={20} 
                color={isDarkMode ? '#FBBF24' : '#6B7280'} 
              />
              {notificationCount > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>
                    {notificationCount > 9 ? '9+' : notificationCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.iconButton, isDarkMode ? styles.darkIconButton : styles.lightIconButton]}
              onPress={toggleDarkMode}
            >
              <Ionicons 
                name={isDarkMode ? 'sunny' : 'moon'} 
                size={20} 
                color={isDarkMode ? '#FBBF24' : '#6B7280'} 
              />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Safety Modules - Original Design */}
        <View style={styles.modulesSection}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Safety Modules
            </Text>
            <Text style={[styles.moduleCount, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              {modules.length} modules
            </Text>
          </View>
          
          <View style={styles.modulesGrid}>
            {modules.map((module) => (
              <TouchableOpacity
                key={module.id}
                style={[
                  styles.moduleCard, 
                  isDarkMode ? styles.darkCard : styles.lightCard,
                ]}
                onPress={() => handleModulePress(module)}
                activeOpacity={0.7}
              >
                <View style={[
                  styles.moduleIconContainer, 
                  { backgroundColor: module.color + '20' }
                ]}>
                  <Ionicons name={module.icon} size={24} color={module.color} />
                </View>
                <Text style={[styles.moduleTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                  {module.title}
                </Text>
                <Text style={[styles.moduleCategory, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  {module.category}
                </Text>
                
                {/* Module Status Indicator - Original Design */}
                <View style={styles.moduleStatus}>
                  <View style={[styles.statusDot, { backgroundColor: module.color }]} />
                  <Text style={[styles.statusText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                    Active
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Recent Activity - Functional with Real-time Updates */}
        <View style={styles.activitySection}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Recent Activity
            </Text>
            {recentActivities.length > 3 && (
              <TouchableOpacity 
                onPress={() => setShowAllActivities(!showAllActivities)}
                style={styles.viewAllButton}
              >
                <Text style={[styles.viewAllText, { color: '#3B82F6' }]}>
                  {showAllActivities ? 'Show Less' : 'View All'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={[styles.activityCard, isDarkMode ? styles.darkCard : styles.lightCard]}>
            {displayedActivities.length > 0 ? (
              displayedActivities.map((activity, index) => (
                <View 
                  key={activity.id} 
                  style={[
                    styles.activityItem,
                    index === displayedActivities.length - 1 && styles.lastActivityItem
                  ]}
                >
                  <View style={[styles.activityIcon, { backgroundColor: activity.color + '15' }]}>
                    <Ionicons name={activity.icon} size={16} color={activity.color} />
                  </View>
                  <View style={styles.activityContent}>
                    <Text style={[styles.activityTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                      {activity.title}
                    </Text>
                    <Text style={[styles.activityDescription, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                      {activity.description}
                    </Text>
                  </View>
                  <Text style={[styles.activityTime, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                    {activity.time}
                  </Text>
                </View>
              ))
            ) : (
              <View style={styles.emptyActivity}>
                <Ionicons name="time-outline" size={32} color={isDarkMode ? '#475569' : '#CBD5E1'} />
                <Text style={[styles.emptyActivityText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  No recent activity
                </Text>
                <Text style={[styles.emptyActivitySubtext, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Your activities will appear here
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Simple Footer */}
        <View style={styles.footer}>
          <MaterialCommunityIcons 
            name="shield-check" 
            size={24} 
            color={isDarkMode ? '#94A3B8' : '#64748B'} 
          />
          <Text style={[styles.footerText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
            MEIL Safety Pro • v2.0
          </Text>
        </View>
      </ScrollView>

      {/* Solid Bottom Navigation */}
      <View style={[styles.bottomNav, isDarkMode ? styles.darkNav : styles.lightNav]}>
        <TouchableOpacity 
          style={[styles.navButton, activeTab === 'home' && styles.navButtonActive]}
          onPress={() => setActiveTab('home')}
        >
          <Ionicons 
            name="home" 
            size={22} 
            color={activeTab === 'home' ? '#3B82F6' : (isDarkMode ? '#94A3B8' : '#64748B')} 
          />
          <Text style={[styles.navLabel, activeTab === 'home' && styles.navLabelActive]}>
            Home
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.navButton, activeTab === 'profile' && styles.navButtonActive]}
          onPress={handleProfilePress}
        >
          <Ionicons 
            name="person" 
            size={22} 
            color={activeTab === 'profile' ? '#3B82F6' : (isDarkMode ? '#94A3B8' : '#64748B')} 
          />
          <Text style={[styles.navLabel, activeTab === 'profile' && styles.navLabelActive]}>
            Profile
          </Text>
        </TouchableOpacity>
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
  header: {
    paddingTop: 60,
    paddingBottom: 25,
    paddingHorizontal: 20,
  },
  darkHeader: {
    backgroundColor: '#1E293B',
  },
  lightHeader: {
    backgroundColor: '#FFFFFF',
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  userSection: {
    flex: 1,
  },
  greetingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  greetingEmoji: {
    fontSize: 18,
    marginRight: 8,
  },
  greeting: {
    fontSize: 16,
    fontWeight: '600',
  },
  userProject: {
    fontSize: 14,
    fontWeight: '500',
    opacity: 0.8,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  darkIconButton: {
    backgroundColor: '#334155',
  },
  lightIconButton: {
    backgroundColor: '#F1F5F9',
  },
  notificationBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: isDarkMode ? '#1E293B' : '#FFFFFF',
  },
  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 90,
  },
  modulesSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  moduleCount: {
    fontSize: 12,
    fontWeight: '500',
  },
  viewAllButton: {
    padding: 4,
  },
  viewAllText: {
    fontSize: 12,
    fontWeight: '500',
  },
  modulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  moduleCard: {
    width: (width - 64) / 2,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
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
  moduleIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  moduleTitle: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  moduleCategory: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: 12,
  },
  moduleStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '500',
  },
  activitySection: {
    marginBottom: 25,
  },
  activityCard: {
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: isDarkMode ? 0 : 0.1,
    shadowRadius: 4,
    elevation: isDarkMode ? 0 : 2,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: isDarkMode ? '#334155' : '#F1F5F9',
  },
  lastActivityItem: {
    borderBottomWidth: 0,
  },
  activityIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  activityContent: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  activityDescription: {
    fontSize: 12,
  },
  activityTime: {
    fontSize: 11,
    fontWeight: '500',
  },
  emptyActivity: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  emptyActivityText: {
    fontSize: 12,
    marginTop: 8,
    fontWeight: '500',
  },
  emptyActivitySubtext: {
    fontSize: 11,
    marginTop: 2,
    opacity: 0.7,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: isDarkMode ? '#334155' : '#E2E8F0',
  },
  footerText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 8,
  },
  bottomNav: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: isDarkMode ? 0 : 0.1,
    shadowRadius: 4,
    elevation: isDarkMode ? 0 : 2,
  },
  darkNav: {
    backgroundColor: '#1E293B',
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  lightNav: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  navButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
  },
  navLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 4,
    color: isDarkMode ? '#94A3B8' : '#64748B',
  },
  navLabelActive: {
    color: '#3B82F6',
  },
});

export default HomeScreen;