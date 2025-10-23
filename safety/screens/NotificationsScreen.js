import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';

const NotificationsScreen = ({ navigation, route }) => {
  const { userData, isDarkMode, refreshNotifications } = route.params || {};
  
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');
  const [usingFallback, setUsingFallback] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [notificationModalVisible, setNotificationModalVisible] = useState(false);

  useEffect(() => {
    loadNotifications();
  }, [filter]);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      
      if (!userData?.id) {
        console.log('❌ No user ID available');
        loadDemoNotifications();
        return;
      }

      try {
        let query = supabase
          .from('notifications')
          .select('*')
          .eq('user_id', userData.id)
          .order('created_at', { ascending: false });

        if (filter === 'unread') {
          query = query.eq('is_read', false);
        } else if (filter === 'urgent') {
          query = query.in('priority', ['urgent', 'high']);
        }

        const { data, error } = await query;

        if (error) throw new Error('Table not found');

        console.log(`✅ Loaded ${data?.length || 0} notifications from database`);
        setNotifications(data || []);
        setUsingFallback(false);
        
      } catch (tableError) {
        console.log('🔄 Using fallback notification system');
        loadDemoNotifications();
        setUsingFallback(true);
      }
      
    } catch (error) {
      console.error('❌ Error in loadNotifications:', error);
      loadDemoNotifications();
      setUsingFallback(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadDemoNotifications = () => {
    const demoNotifications = [
      {
        id: 1,
        user_id: userData?.id || 'top_manager_001',
        title: 'Safety Report Approved',
        message: 'Your safety observation report has been approved and action has been taken. Please review the details in the reports section.',
        priority: 'normal',
        type: 'info',
        is_read: false,
        created_at: new Date().toISOString(),
        sender: 'HO Manager',
        related_module: 'Safety Observation',
        metadata: {
          action_required: false,
          category: 'approval'
        }
      },
      {
        id: 2,
        user_id: userData?.id || 'top_manager_001',
        title: 'Urgent: High Priority Incident',
        message: 'A high priority safety incident requires your immediate attention in the Construction Zone. Please take necessary actions immediately.',
        priority: 'urgent',
        type: 'alert',
        is_read: false,
        created_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        sender: 'Safety Officer',
        related_module: 'Incident Report',
        metadata: {
          action_required: true,
          category: 'incident'
        }
      },
      {
        id: 3,
        user_id: userData?.id || 'top_manager_001',
        title: 'Monthly Safety Report Ready',
        message: 'The monthly safety compliance report is now available for review. You can access it from the reports section.',
        priority: 'normal',
        type: 'info',
        is_read: true,
        created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        sender: 'Reporting System',
        related_module: 'Reports',
        metadata: {
          action_required: false,
          category: 'report'
        }
      },
      {
        id: 4,
        user_id: userData?.id || 'top_manager_001',
        title: 'Training Session Completed',
        message: 'Safety training session for new employees has been successfully completed. All participants have passed the assessment.',
        priority: 'normal',
        type: 'info',
        is_read: true,
        created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        sender: 'Training Department',
        related_module: 'Training',
        metadata: {
          action_required: false,
          category: 'training'
        }
      },
      {
        id: 5,
        user_id: userData?.id || 'top_manager_001',
        title: 'Equipment Maintenance Due',
        message: 'Quarterly maintenance for safety equipment is due next week. Please schedule the maintenance with the maintenance team.',
        priority: 'high',
        type: 'reminder',
        is_read: false,
        created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        sender: 'Maintenance Team',
        related_module: 'Equipment',
        metadata: {
          action_required: true,
          category: 'maintenance'
        }
      }
    ];

    let filteredData = demoNotifications;
    
    if (filter === 'unread') {
      filteredData = demoNotifications.filter(n => !n.is_read);
    } else if (filter === 'urgent') {
      filteredData = demoNotifications.filter(n => n.priority === 'urgent' || n.priority === 'high');
    }

    setNotifications(filteredData);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadNotifications();
    
    if (refreshNotifications) {
      refreshNotifications();
    }
  };

  const markAsRead = async (notificationId, showFullNotification = false) => {
    try {
      if (!usingFallback) {
        const { error } = await supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('id', notificationId);

        if (error) {
          console.log('⚠️ Could not update in database, updating locally');
        }
      }

      setNotifications(prev =>
        prev.map(notif =>
          notif.id === notificationId ? { ...notif, is_read: true } : notif
        )
      );

      if (refreshNotifications) {
        refreshNotifications();
      }

      // If we're opening the full notification, set the selected notification
      if (showFullNotification) {
        const notification = notifications.find(n => n.id === notificationId);
        setSelectedNotification(notification);
        setNotificationModalVisible(true);
        
        // If it's unread, mark it as read when opening
        if (notification && !notification.is_read) {
          // Already marked as read above
        }
      }
    } catch (error) {
      console.error('❌ Error marking notification as read:', error);
      setNotifications(prev =>
        prev.map(notif =>
          notif.id === notificationId ? { ...notif, is_read: true } : notif
        )
      );
    }
  };

  const markAllAsRead = async () => {
    try {
      const unreadNotifications = notifications.filter(notif => !notif.is_read);
      
      if (unreadNotifications.length === 0) {
        Alert.alert('Info', 'All notifications are already read');
        return;
      }

      if (!usingFallback) {
        const { error } = await supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('user_id', userData.id)
          .eq('is_read', false);

        if (error) {
          console.log('⚠️ Could not update in database, updating locally');
        }
      }

      setNotifications(prev =>
        prev.map(notif => ({ ...notif, is_read: true }))
      );

      if (refreshNotifications) {
        refreshNotifications();
      }

      Alert.alert('Success', 'All notifications marked as read');
    } catch (error) {
      console.error('❌ Error marking all as read:', error);
      setNotifications(prev =>
        prev.map(notif => ({ ...notif, is_read: true }))
      );
      Alert.alert('Success', 'All notifications marked as read');
    }
  };

  const deleteNotification = async (notificationId) => {
    try {
      const notification = notifications.find(n => n.id === notificationId);
      
      if (!notification.is_read) {
        Alert.alert(
          'Cannot Delete',
          'Please read the notification before deleting it.',
          [{ text: 'OK', style: 'default' }]
        );
        return;
      }

      Alert.alert(
        'Delete Notification',
        'Are you sure you want to delete this notification?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              if (!usingFallback) {
                const { error } = await supabase
                  .from('notifications')
                  .delete()
                  .eq('id', notificationId);

                if (error) {
                  console.log('⚠️ Could not delete from database, removing locally');
                }
              }

              setNotifications(prev =>
                prev.filter(notif => notif.id !== notificationId)
              );

              if (refreshNotifications) {
                refreshNotifications();
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('❌ Error deleting notification:', error);
      Alert.alert('Error', 'Failed to delete notification');
    }
  };

  const openNotificationDetail = (notification) => {
    markAsRead(notification.id, true);
  };

  const closeNotificationModal = () => {
    setNotificationModalVisible(false);
    setSelectedNotification(null);
  };

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'urgent':
        return '#EF4444';
      case 'high':
        return '#F59E0B';
      case 'normal':
        return '#3B82F6';
      default:
        return '#6B7280';
    }
  };

  const getPriorityIcon = (priority) => {
    switch (priority) {
      case 'urgent':
        return 'alert-circle';
      case 'high':
        return 'warning';
      case 'normal':
        return 'information-circle';
      default:
        return 'notifications';
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffTime / (1000 * 60 * 60));
    const diffMinutes = Math.floor(diffTime / (1000 * 60));

    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString();
  };

  const getFilteredCount = () => {
    switch (filter) {
      case 'all':
        return notifications.length;
      case 'unread':
        return notifications.filter(n => !n.is_read).length;
      case 'urgent':
        return notifications.filter(n => n.priority === 'urgent' || n.priority === 'high').length;
      default:
        return notifications.length;
    }
  };

  const styles = getStyles(isDarkMode);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, isDarkMode ? styles.darkContainer : styles.lightContainer]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={[styles.loadingText, isDarkMode ? styles.darkText : styles.lightText]}>
            Loading notifications...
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
        <View style={styles.headerContent}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons 
              name="arrow-back" 
              size={24} 
              color={isDarkMode ? '#FFFFFF' : '#1E293B'} 
            />
          </TouchableOpacity>
          
          <View style={styles.headerTitle}>
            <Text style={[styles.headerTitleText, isDarkMode ? styles.darkText : styles.lightText]}>
              Notifications
            </Text>
            <View style={styles.headerSubtitleRow}>
              <Text style={[styles.headerSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                {getFilteredCount()} {filter === 'all' ? 'total' : filter}
              </Text>
              {usingFallback && (
                <View style={styles.fallbackBadge}>
                  <Text style={styles.fallbackBadgeText}>Demo</Text>
                </View>
              )}
            </View>
          </View>

          <TouchableOpacity 
            style={[styles.actionButton, notifications.some(n => !n.is_read) && styles.actionButtonActive]}
            onPress={markAllAsRead}
            disabled={!notifications.some(n => !n.is_read)}
          >
            <Ionicons 
              name="checkmark-done" 
              size={20} 
              color={notifications.some(n => !n.is_read) ? (isDarkMode ? '#FFFFFF' : '#1E293B') : (isDarkMode ? '#475569' : '#CBD5E1')} 
            />
          </TouchableOpacity>
        </View>

        {/* Filter Tabs */}
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          style={styles.filterContainer}
          contentContainerStyle={styles.filterContent}
        >
          <TouchableOpacity
            style={[
              styles.filterButton,
              filter === 'all' && styles.filterButtonActive
            ]}
            onPress={() => setFilter('all')}
          >
            <Text style={[
              styles.filterButtonText,
              filter === 'all' ? styles.filterButtonTextActive : (isDarkMode ? styles.darkSubtext : styles.lightSubtext)
            ]}>
              All
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterButton,
              filter === 'unread' && styles.filterButtonActive
            ]}
            onPress={() => setFilter('unread')}
          >
            <Text style={[
              styles.filterButtonText,
              filter === 'unread' ? styles.filterButtonTextActive : (isDarkMode ? styles.darkSubtext : styles.lightSubtext)
            ]}>
              Unread
            </Text>
            {notifications.filter(n => !n.is_read).length > 0 && (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>
                  {notifications.filter(n => !n.is_read).length}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.filterButton,
              filter === 'urgent' && styles.filterButtonActive
            ]}
            onPress={() => setFilter('urgent')}
          >
            <Text style={[
              styles.filterButtonText,
              filter === 'urgent' ? styles.filterButtonTextActive : (isDarkMode ? styles.darkSubtext : styles.lightSubtext)
            ]}>
              Urgent
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Demo Mode Banner */}
      {usingFallback && (
        <View style={styles.demoBanner}>
          <Ionicons name="information-circle" size={16} color="#3B82F6" />
          <Text style={styles.demoBannerText}>
            Using demo notifications. Real notifications will appear when the database is configured.
          </Text>
        </View>
      )}

      {/* Notifications List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#3B82F6']}
            tintColor={isDarkMode ? '#3B82F6' : '#3B82F6'}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {notifications.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons 
              name="notifications-off-outline" 
              size={64} 
              color={isDarkMode ? '#475569' : '#CBD5E1'} 
            />
            <Text style={[styles.emptyStateTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              No notifications
            </Text>
            <Text style={[styles.emptyStateSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              {filter === 'all' 
                ? "You're all caught up!" 
                : `No ${filter} notifications found`}
            </Text>
          </View>
        ) : (
          notifications.map((notification, index) => (
            <TouchableOpacity
              key={notification.id}
              style={[
                styles.notificationCard,
                isDarkMode ? styles.darkCard : styles.lightCard,
                !notification.is_read && styles.unreadNotification,
                index === notifications.length - 1 && styles.lastNotification
              ]}
              onPress={() => openNotificationDetail(notification)}
              activeOpacity={0.7}
            >
              <View style={styles.notificationHeader}>
                <View style={styles.notificationTitleRow}>
                  <View style={[
                    styles.priorityIcon,
                    { backgroundColor: getPriorityColor(notification.priority) + '20' }
                  ]}>
                    <Ionicons 
                      name={getPriorityIcon(notification.priority)} 
                      size={16} 
                      color={getPriorityColor(notification.priority)} 
                    />
                  </View>
                  
                  <View style={styles.notificationTitle}>
                    <Text style={[styles.notificationTitleText, isDarkMode ? styles.darkText : styles.lightText]}>
                      {notification.title}
                    </Text>
                    {!notification.is_read && (
                      <View style={styles.unreadDot} />
                    )}
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.menuButton}
                  onPress={() => deleteNotification(notification.id)}
                >
                  <Ionicons 
                    name="ellipsis-vertical" 
                    size={16} 
                    color={isDarkMode ? '#94A3B8' : '#64748B'} 
                  />
                </TouchableOpacity>
              </View>

              <Text style={[styles.notificationMessage, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                {notification.message.length > 100 ? notification.message.substring(0, 100) + '...' : notification.message}
              </Text>

              <View style={styles.notificationFooter}>
                <View style={styles.notificationMeta}>
                  <Text style={[styles.senderText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                    From: {notification.sender || 'System'}
                  </Text>
                  <Text style={[styles.timeText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                    {formatDate(notification.created_at)}
                  </Text>
                  {notification.related_module && (
                    <Text style={[styles.moduleText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                      Module: {notification.related_module}
                    </Text>
                  )}
                </View>

                {!notification.is_read && (
                  <View style={styles.readIndicator}>
                    <Text style={styles.readIndicatorText}>
                      Tap to read
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Notification Detail Modal */}
      <Modal
        visible={notificationModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeNotificationModal}
      >
        <SafeAreaView style={[styles.modalContainer, isDarkMode ? styles.darkContainer : styles.lightContainer]}>
          <View style={[styles.modalHeader, isDarkMode ? styles.darkHeader : styles.lightHeader]}>
            <TouchableOpacity 
              style={styles.modalBackButton}
              onPress={closeNotificationModal}
            >
              <Ionicons 
                name="close" 
                size={24} 
                color={isDarkMode ? '#FFFFFF' : '#1E293B'} 
              />
            </TouchableOpacity>
            <Text style={[styles.modalTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Notification
            </Text>
            <View style={styles.modalPlaceholder} />
          </View>

          {selectedNotification && (
            <ScrollView style={styles.modalContent}>
              <View style={[
                styles.modalPriorityHeader,
                { backgroundColor: getPriorityColor(selectedNotification.priority) + '20' }
              ]}>
                <Ionicons 
                  name={getPriorityIcon(selectedNotification.priority)} 
                  size={24} 
                  color={getPriorityColor(selectedNotification.priority)} 
                />
                <Text style={[
                  styles.modalPriorityText,
                  { color: getPriorityColor(selectedNotification.priority) }
                ]}>
                  {selectedNotification.priority.toUpperCase()} PRIORITY
                </Text>
              </View>

              <View style={styles.modalCard}>
                <Text style={[styles.modalNotificationTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                  {selectedNotification.title}
                </Text>
                
                <Text style={[styles.modalNotificationMessage, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  {selectedNotification.message}
                </Text>

                <View style={styles.modalDivider} />

                <View style={styles.modalMeta}>
                  <View style={styles.modalMetaRow}>
                    <Ionicons name="person-outline" size={16} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                    <Text style={[styles.modalMetaText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                      From: {selectedNotification.sender || 'System'}
                    </Text>
                  </View>

                  <View style={styles.modalMetaRow}>
                    <Ionicons name="time-outline" size={16} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                    <Text style={[styles.modalMetaText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                      {formatDate(selectedNotification.created_at)}
                    </Text>
                  </View>

                  {selectedNotification.related_module && (
                    <View style={styles.modalMetaRow}>
                      <Ionicons name="document-outline" size={16} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                      <Text style={[styles.modalMetaText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                        Module: {selectedNotification.related_module}
                      </Text>
                    </View>
                  )}

                  <View style={styles.modalMetaRow}>
                    <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                    <Text style={[styles.modalMetaText, { color: '#10B981' }]}>
                      Read {formatDate(new Date().toISOString())}
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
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
    paddingBottom: 15,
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
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  backButton: {
    padding: 8,
    marginRight: 10,
  },
  headerTitle: {
    flex: 1,
  },
  headerTitleText: {
    fontSize: 20,
    fontWeight: '700',
  },
  headerSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  headerSubtitle: {
    fontSize: 14,
  },
  fallbackBadge: {
    backgroundColor: '#3B82F6',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 8,
  },
  fallbackBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },
  actionButton: {
    padding: 10,
    borderRadius: 10,
    opacity: 0.5,
  },
  actionButtonActive: {
    opacity: 1,
  },
  filterContainer: {
    marginHorizontal: -5,
  },
  filterContent: {
    paddingHorizontal: 5,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginHorizontal: 5,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: isDarkMode ? '#334155' : '#F1F5F9',
  },
  filterButtonActive: {
    backgroundColor: '#3B82F6',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
  filterBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 6,
  },
  filterBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 4,
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginHorizontal: 20,
    marginTop: 10,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
  },
  demoBannerText: {
    color: '#1E40AF',
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 8,
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 15,
    paddingBottom: 20,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  notificationCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: isDarkMode ? 0 : 0.1,
    shadowRadius: 4,
    elevation: isDarkMode ? 0 : 2,
  },
  darkCard: {
    backgroundColor: '#1E293B',
  },
  lightCard: {
    backgroundColor: '#FFFFFF',
  },
  unreadNotification: {
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
  },
  lastNotification: {
    marginBottom: 0,
  },
  notificationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  notificationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  priorityIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  notificationTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  notificationTitleText: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3B82F6',
  },
  menuButton: {
    padding: 4,
  },
  notificationMessage: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  notificationFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  notificationMeta: {
    flex: 1,
  },
  senderText: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 2,
  },
  timeText: {
    fontSize: 11,
    opacity: 0.7,
    marginBottom: 2,
  },
  moduleText: {
    fontSize: 11,
    opacity: 0.7,
    fontStyle: 'italic',
  },
  readIndicator: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#3B82F6',
    marginLeft: 8,
  },
  readIndicatorText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },

  // Modal Styles
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: isDarkMode ? '#334155' : '#E2E8F0',
  },
  modalBackButton: {
    padding: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  modalPlaceholder: {
    width: 40,
  },
  modalContent: {
    flex: 1,
  },
  modalPriorityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    margin: 20,
    marginBottom: 0,
    borderRadius: 12,
    gap: 8,
  },
  modalPriorityText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalCard: {
    margin: 20,
    padding: 20,
    borderRadius: 16,
    backgroundColor: isDarkMode ? '#1E293B' : '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: isDarkMode ? 0 : 0.1,
    shadowRadius: 4,
    elevation: isDarkMode ? 0 : 2,
  },
  modalNotificationTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
    lineHeight: 28,
  },
  modalNotificationMessage: {
    fontSize: 16,
    lineHeight: 24,
    marginBottom: 16,
  },
  modalDivider: {
    height: 1,
    backgroundColor: isDarkMode ? '#334155' : '#E2E8F0',
    marginVertical: 16,
  },
  modalMeta: {
    gap: 12,
  },
  modalMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalMetaText: {
    fontSize: 14,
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

export default NotificationsScreen;