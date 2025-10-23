import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  SafeAreaView,
  Image,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Dimensions,
  Platform,
  Modal,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');

const ResolvedReports = ({ navigation, route }) => {
  const { userData, isDarkMode: parentDarkMode = true } = route.params || {};
  
  const [resolvedReports, setResolvedReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(parentDarkMode);
  const [selectedImage, setSelectedImage] = useState(null);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    severity: '',
    moduleType: '',
    startDate: null,
    endDate: null,
    searchText: '',
  });
  const [showDatePicker, setShowDatePicker] = useState(null);

  const severityOptions = ['Low', 'Medium', 'High', 'Critical', 'Serious'];
  const moduleTypes = [
    'Safety Observation',
    'Induction Training',
    'Daily Training Talk',
    'PEP Talk',
    'Special Training',
    'Safety Advisor',
    'Stop Work Order',
    'First Aid Case',
    'Near Miss Report',
    'Dangerous Occurrence',
    'SIC Meeting',
    'Good Practice'
  ];

  useEffect(() => {
    if (parentDarkMode !== undefined) {
      setIsDarkMode(parentDarkMode);
    }
  }, [parentDarkMode]);

  useEffect(() => {
    fetchResolvedReports();
  }, [userData]);

  // Fetch all resolved reports from all tables
  const fetchResolvedReports = async () => {
    try {
      setLoading(true);
      
      const allResolvedReports = [];

      // List of all tables to check
      const tables = [
        'safety_observations',
        'induction_trainings',
        'daily_training_talks',
        'pep_talks',
        'special_trainings',
        'safety_advisor_trainings',
        'stop_work_orders',
        'first_aid_cases',
        'near_miss_reports',
        'dangerous_occurrences',
        'sic_meetings',
        'good_practices'
      ];

      // Fetch from each table
      for (const table of tables) {
        let query = supabase
          .from(table)
          .select('*')
          .eq('is_resolved', true)
          .order('resolved_at', { ascending: false });

        if (userData?.emp_id) {
          query = query.eq('emp_id', userData.emp_id);
        }

        const { data, error } = await query;

        if (error) {
          console.error(`Error fetching resolved reports from ${table}:`, error);
          continue;
        }

        if (data && data.length > 0) {
          // Transform data based on table type
          const transformedData = data.map(item => {
            const baseReport = {
              ...item,
              source_table: table,
              module_type: item.module_type || getDefaultModuleType(table),
            };

            // Add table-specific transformations
            switch (table) {
              case 'daily_training_talks':
              case 'induction_trainings':
                return {
                  ...baseReport,
                  severity_level: 'Medium',
                  observation: item.feedback || `${baseReport.module_type} conducted`,
                  recommended_action: `Training topics: ${Array.isArray(item.topics) ? item.topics.join(', ') : 'Not specified'}`,
                  responsible_person: item.supervisor_name,
                };
              case 'pep_talks':
                return {
                  ...baseReport,
                  severity_level: 'Medium',
                  observation: `PEP Talk conducted with ${item.persons_attended} attendees`,
                  recommended_action: `Discussion topics: ${Array.isArray(item.topics) ? item.topics.join(', ') : 'Not specified'}`,
                  responsible_person: item.supervisor_name || 'Not specified',
                };
              case 'special_trainings':
                return {
                  ...baseReport,
                  severity_level: 'Medium',
                  observation: item.discussion || 'Special training conducted',
                  recommended_action: 'Training completed successfully',
                  responsible_person: 'Training Supervisor',
                };
              case 'safety_advisor_trainings':
                return {
                  ...baseReport,
                  severity_level: 'Medium',
                  observation: item.observation || 'Safety advisor training conducted',
                  recommended_action: item.recommended_action || 'Training recommendations provided',
                  responsible_person: item.supervisor_name,
                };
              case 'stop_work_orders':
                return {
                  ...baseReport,
                  severity_level: item.severity_level || 'High',
                  observation: item.observation || 'Work stoppage order issued',
                  recommended_action: item.recommended_action || 'Corrective actions required',
                  responsible_person: item.supervisor_name || 'Safety Officer',
                };
              case 'first_aid_cases':
                return {
                  ...baseReport,
                  severity_level: item.severity_level || 'Medium',
                  observation: item.observation || 'First aid case reported',
                  recommended_action: item.recommendation || 'Medical attention provided',
                  responsible_person: item.victim_name || 'Victim',
                };
              default:
                return baseReport;
            }
          });

          allResolvedReports.push(...transformedData);
        }
      }

      // Sort by resolved date (newest first)
      allResolvedReports.sort((a, b) => new Date(b.resolved_at) - new Date(a.resolved_at));

      setResolvedReports(allResolvedReports);
    } catch (error) {
      console.error('Error in fetchResolvedReports:', error);
      Alert.alert('Error', 'An unexpected error occurred while fetching resolved reports');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Helper function to get default module type based on table
  const getDefaultModuleType = (table) => {
    const moduleMap = {
      'safety_observations': 'Safety Observation',
      'induction_trainings': 'Induction Training',
      'daily_training_talks': 'Daily Training Talk',
      'pep_talks': 'PEP Talk',
      'special_trainings': 'Special Training',
      'safety_advisor_trainings': 'Safety Advisor',
      'stop_work_orders': 'Stop Work Order',
      'first_aid_cases': 'First Aid Case',
      'near_miss_reports': 'Near Miss Report',
      'dangerous_occurrences': 'Dangerous Occurrence',
      'sic_meetings': 'SIC Meeting',
      'good_practices': 'Good Practice'
    };
    
    return moduleMap[table] || 'Safety Report';
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchResolvedReports();
  };

  const handleImagePress = (imageUrl) => {
    if (imageUrl) {
      setSelectedImage(imageUrl);
      setShowImageModal(true);
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'Low': return '#10B981';
      case 'Medium': return '#F59E0B';
      case 'High': return '#EF4444';
      case 'Critical': return '#DC2626';
      case 'Serious': return '#DC2626';
      default: return '#6B7280';
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatDateTime = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleReportPress = (report) => {
    let message = `Module: ${report.module_type}\n\n`;
    
    if (report.date) {
      message += `Date: ${formatDate(report.date)}\n\n`;
    }
    
    message += `Location: ${report.location}\n\n`;
    
    if (report.observation) {
      message += `Observation: ${report.observation}\n\n`;
    }
    
    if (report.recommended_action) {
      message += `Action: ${report.recommended_action}\n\n`;
    }
    
    if (report.responsible_person) {
      message += `Responsible: ${report.responsible_person}\n\n`;
    }
    
    if (report.severity_level) {
      message += `Severity: ${report.severity_level}\n\n`;
    }
    
    message += `Submitted: ${formatDateTime(report.created_at)}\n\n`;
    message += `Resolved: ${formatDateTime(report.resolved_at)}`;
    
    if (report.image_url) {
      message += `\n\n📷 Image attached`;
    }

    Alert.alert(
      `${report.module_type} - Resolved`,
      message,
      [{ text: 'OK' }]
    );
  };

  const getFilteredReports = () => {
    let filtered = [...resolvedReports];

    // Filter by severity
    if (filters.severity) {
      filtered = filtered.filter(report => report.severity_level === filters.severity);
    }

    // Filter by module type
    if (filters.moduleType) {
      filtered = filtered.filter(report => report.module_type === filters.moduleType);
    }

    // Filter by date range
    if (filters.startDate) {
      filtered = filtered.filter(report => new Date(report.resolved_at) >= filters.startDate);
    }

    if (filters.endDate) {
      const endDate = new Date(filters.endDate);
      endDate.setHours(23, 59, 59, 999);
      filtered = filtered.filter(report => new Date(report.resolved_at) <= endDate);
    }

    // Filter by search text
    if (filters.searchText) {
      const searchLower = filters.searchText.toLowerCase();
      filtered = filtered.filter(report => 
        report.location?.toLowerCase().includes(searchLower) ||
        report.observation?.toLowerCase().includes(searchLower) ||
        report.recommended_action?.toLowerCase().includes(searchLower) ||
        report.responsible_person?.toLowerCase().includes(searchLower) ||
        report.module_type?.toLowerCase().includes(searchLower) ||
        (report.contractor_name && report.contractor_name.toLowerCase().includes(searchLower)) ||
        (report.supervisor_name && report.supervisor_name.toLowerCase().includes(searchLower)) ||
        (report.victim_name && report.victim_name.toLowerCase().includes(searchLower))
      );
    }

    return filtered;
  };

  const clearFilters = () => {
    setFilters({
      severity: '',
      moduleType: '',
      startDate: null,
      endDate: null,
      searchText: '',
    });
  };

  const handleDateChange = (event, selectedDate, field) => {
    setShowDatePicker(null);
    if (selectedDate) {
      setFilters(prev => ({
        ...prev,
        [field]: selectedDate
      }));
    }
  };

  // Get responsible person label based on module type
  const getResponsiblePersonLabel = (report) => {
    switch (report.module_type) {
      case 'PEP Talk':
      case 'Daily Training Talk':
      case 'Induction Training':
      case 'Special Training':
        return 'Contractor';
      case 'Safety Advisor':
      case 'Stop Work Order':
      case 'Dangerous Occurrence':
        return 'Supervisor';
      case 'First Aid Case':
        return 'Victim';
      case 'SIC Meeting':
        return 'Site Incharge';
      case 'Good Practice':
        return 'Observed Person';
      case 'Near Miss Report':
        return 'Reported By';
      default:
        return 'Responsible';
    }
  };

  // Get responsible person value based on module type
  const getResponsiblePersonValue = (report) => {
    return report.responsible_person || 
           report.contractor_name || 
           report.supervisor_name || 
           report.victim_name || 
           report.site_incharge_name || 
           report.observed_person || 
           report.reported_by || 
           'Not specified';
  };

  const styles = getStyles(isDarkMode);

  const filteredReports = getFilteredReports();

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, isDarkMode ? styles.darkContainer : styles.lightContainer]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={[styles.loadingText, isDarkMode ? styles.darkText : styles.lightText]}>
            Loading resolved reports...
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
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={isDarkMode ? '#FFFFFF' : '#1E293B'} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={[styles.screenTitle, isDarkMode ? styles.darkText : styles.lightText]}>
            Resolved Reports
          </Text>
          <Text style={[styles.screenSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
            {filteredReports.length} resolved report{filteredReports.length !== 1 ? 's' : ''} found
          </Text>
        </View>
        <TouchableOpacity 
          style={styles.filterButton}
          onPress={() => setShowFilters(!showFilters)}
        >
          <Ionicons name="filter" size={20} color={isDarkMode ? '#FFFFFF' : '#1E293B'} />
        </TouchableOpacity>
      </View>

      {/* Filters Section */}
      {showFilters && (
        <View style={[styles.filtersContainer, isDarkMode ? styles.darkCard : styles.lightCard]}>
          <View style={styles.filterHeader}>
            <Text style={[styles.filterTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Filter Reports
            </Text>
            <TouchableOpacity onPress={clearFilters}>
              <Text style={{ color: '#3B82F6', fontWeight: '500' }}>Clear All</Text>
            </TouchableOpacity>
          </View>

          {/* Search Input */}
          <View style={styles.filterGroup}>
            <Text style={[styles.filterLabel, isDarkMode ? styles.darkText : styles.lightText]}>Search</Text>
            <TextInput
              style={[styles.searchInput, isDarkMode ? styles.darkInput : styles.lightInput]}
              placeholder="Search in resolved reports..."
              placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
              value={filters.searchText}
              onChangeText={(text) => setFilters(prev => ({ ...prev, searchText: text }))}
            />
          </View>

          <View style={styles.filterRow}>
            {/* Severity Filter */}
            <View style={styles.filterGroup}>
              <Text style={[styles.filterLabel, isDarkMode ? styles.darkText : styles.lightText]}>Severity</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
                {severityOptions.map(severity => (
                  <TouchableOpacity
                    key={severity}
                    style={[
                      styles.filterChip,
                      filters.severity === severity && { backgroundColor: getSeverityColor(severity) + '20' }
                    ]}
                    onPress={() => setFilters(prev => ({
                      ...prev,
                      severity: prev.severity === severity ? '' : severity
                    }))}
                  >
                    <View style={[styles.severityDot, { backgroundColor: getSeverityColor(severity) }]} />
                    <Text style={[
                      styles.filterChipText,
                      isDarkMode ? styles.darkText : styles.lightText,
                      filters.severity === severity && { color: getSeverityColor(severity), fontWeight: '600' }
                    ]}>
                      {severity}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>

          <View style={styles.filterRow}>
            {/* Module Type Filter */}
            <View style={styles.filterGroup}>
              <Text style={[styles.filterLabel, isDarkMode ? styles.darkText : styles.lightText]}>Module Type</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
                {moduleTypes.map(moduleType => (
                  <TouchableOpacity
                    key={moduleType}
                    style={[
                      styles.filterChip,
                      filters.moduleType === moduleType && { backgroundColor: '#3B82F620' }
                    ]}
                    onPress={() => setFilters(prev => ({
                      ...prev,
                      moduleType: prev.moduleType === moduleType ? '' : moduleType
                    }))}
                  >
                    <Text style={[
                      styles.filterChipText,
                      isDarkMode ? styles.darkText : styles.lightText,
                      filters.moduleType === moduleType && { color: '#3B82F6', fontWeight: '600' }
                    ]}>
                      {moduleType}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </View>

          {/* Date Range Filter */}
          <View style={styles.filterRow}>
            <View style={styles.filterGroup}>
              <Text style={[styles.filterLabel, isDarkMode ? styles.darkText : styles.lightText]}>Resolved Date Range</Text>
              <View style={styles.dateRow}>
                <TouchableOpacity 
                  style={[styles.dateInput, isDarkMode ? styles.darkInput : styles.lightInput]}
                  onPress={() => setShowDatePicker('startDate')}
                >
                  <Text style={[styles.dateText, isDarkMode ? styles.darkText : styles.lightText]}>
                    {filters.startDate ? formatDate(filters.startDate) : 'Start Date'}
                  </Text>
                </TouchableOpacity>
                <Text style={[styles.dateSeparator, isDarkMode ? styles.darkText : styles.lightText]}>to</Text>
                <TouchableOpacity 
                  style={[styles.dateInput, isDarkMode ? styles.darkInput : styles.lightInput]}
                  onPress={() => setShowDatePicker('endDate')}
                >
                  <Text style={[styles.dateText, isDarkMode ? styles.darkText : styles.lightText]}>
                    {filters.endDate ? formatDate(filters.endDate) : 'End Date'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      )}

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
        {filteredReports.length === 0 ? (
          <View style={[styles.emptyState, isDarkMode ? styles.darkCard : styles.lightCard]}>
            <Ionicons name="checkmark-done" size={64} color={isDarkMode ? '#475569' : '#CBD5E1'} />
            <Text style={[styles.emptyStateTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              No Resolved Reports
            </Text>
            <Text style={[styles.emptyStateSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              {resolvedReports.length === 0 
                ? 'No reports have been marked as resolved yet'
                : 'No resolved reports match your filters'
              }
            </Text>
            {resolvedReports.length > 0 && (
              <TouchableOpacity 
                style={styles.emptyStateButton}
                onPress={clearFilters}
              >
                <Text style={styles.emptyStateButtonText}>Clear Filters</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.reportsList}>
            {filteredReports.map((report, index) => (
              <TouchableOpacity
                key={`${report.id}-${report.source_table}`}
                style={[
                  styles.reportCard,
                  isDarkMode ? styles.darkCard : styles.lightCard,
                  index === filteredReports.length - 1 && styles.lastReportCard
                ]}
                onPress={() => handleReportPress(report)}
                activeOpacity={0.7}
              >
                <View style={styles.reportHeader}>
                  <View style={styles.reportTitleSection}>
                    <Text style={[styles.reportLocation, isDarkMode ? styles.darkText : styles.lightText]}>
                      {report.location}
                    </Text>
                    <Text style={[styles.reportModule, { color: '#3B82F6' }]}>
                      {report.module_type}
                    </Text>
                  </View>
                  
                  <View style={[styles.severityBadge, { backgroundColor: getSeverityColor(report.severity_level) + '20' }]}>
                    <View style={[styles.severityDot, { backgroundColor: getSeverityColor(report.severity_level) }]} />
                    <Text style={[styles.severityText, { color: getSeverityColor(report.severity_level) }]}>
                      {report.severity_level}
                    </Text>
                  </View>
                </View>

                <Text 
                  style={[styles.observationPreview, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}
                  numberOfLines={2}
                >
                  {report.observation}
                </Text>

                {/* Image Preview if available */}
                {report.image_url && (
                  <TouchableOpacity 
                    style={styles.imagePreviewContainer}
                    onPress={() => handleImagePress(report.image_url)}
                  >
                    <Image 
                      source={{ uri: report.image_url }} 
                      style={styles.reportImage} 
                      resizeMode="cover"
                    />
                    <View style={styles.imageOverlay}>
                      <Ionicons name="expand" size={16} color="white" />
                      <Text style={styles.imageOverlayText}>Tap to view full image</Text>
                    </View>
                  </TouchableOpacity>
                )}

                <View style={styles.reportFooter}>
                  <View style={styles.statusSection}>
                    <View style={[styles.statusBadge, { backgroundColor: '#10B98120' }]}>
                      <Ionicons name="checkmark-circle" size={12} color="#10B981" />
                      <Text style={[styles.statusText, { color: '#10B981' }]}>
                        Resolved
                      </Text>
                    </View>
                    
                    {report.responsible_person && (
                      <Text style={[styles.responsiblePerson, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                        {getResponsiblePersonLabel(report)}: {getResponsiblePersonValue(report)}
                      </Text>
                    )}
                  </View>

                  <View style={styles.footerRight}>
                    {report.image_url && (
                      <TouchableOpacity 
                        style={styles.imageIndicator}
                        onPress={() => handleImagePress(report.image_url)}
                      >
                        <Ionicons name="image" size={18} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                      </TouchableOpacity>
                    )}
                    <Text style={[styles.submittedText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                      {formatDate(report.resolved_at)}
                    </Text>
                  </View>
                </View>

                {/* Verification and View Status */}
                <View style={styles.verificationSection}>
                  {report.is_verified && (
                    <View style={styles.verifiedBadge}>
                      <Ionicons name="checkmark-circle" size={12} color="#10B981" />
                      <Text style={styles.verifiedText}>Verified</Text>
                    </View>
                  )}
                  {report.view && (
                    <View style={styles.viewedBadge}>
                      <Ionicons name="eye" size={12} color="#3B82F6" />
                      <Text style={styles.viewedText}>Viewed by Manager</Text>
                    </View>
                  )}
                </View>

                <View style={styles.resolvedInfo}>
                  <Text style={[styles.resolvedText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                    Resolved on {formatDateTime(report.resolved_at)}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
        
        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* Image Preview Modal */}
      <Modal
        visible={showImageModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowImageModal(false)}
      >
        <View style={styles.imageModalContainer}>
          <TouchableOpacity 
            style={styles.imageModalCloseButton} 
            onPress={() => setShowImageModal(false)}
          >
            <Ionicons name="close" size={30} color="white" />
          </TouchableOpacity>
          {selectedImage && (
            <Image 
              source={{ uri: selectedImage }} 
              style={styles.fullscreenImage} 
              resizeMode="contain" 
            />
          )}
        </View>
      </Modal>

      {/* Date Picker Modal */}
      {showDatePicker && (
        <DateTimePicker
          value={filters[showDatePicker] || new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, date) => handleDateChange(event, date, showDatePicker)}
          maximumDate={new Date()}
        />
      )}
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
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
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
  filterButton: {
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 20,
  },
  filtersContainer: {
    margin: 20,
    marginBottom: 0,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: isDarkMode ? 0 : 0.1,
    shadowRadius: 4,
    elevation: isDarkMode ? 0 : 2,
  },
  filterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  filterTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  filterGroup: {
    marginBottom: 16,
  },
  filterRow: {
    marginBottom: 8,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  searchInput: {
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
  },
  darkInput: {
    backgroundColor: '#334155',
    color: '#FFFFFF',
  },
  lightInput: {
    backgroundColor: '#F1F5F9',
    color: '#1E293B',
  },
  filterScroll: {
    flexDirection: 'row',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: isDarkMode ? '#475569' : '#E2E8F0',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '500',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateInput: {
    flex: 1,
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  dateSeparator: {
    fontSize: 14,
    fontWeight: '500',
  },
  dateText: {
    fontSize: 14,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    borderRadius: 16,
    padding: 20,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  emptyStateButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyStateButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  reportsList: {
    gap: 16,
  },
  reportCard: {
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: isDarkMode ? 0 : 0.1,
    shadowRadius: 4,
    elevation: isDarkMode ? 0 : 2,
  },
  lastReportCard: {
    marginBottom: 0,
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  reportTitleSection: {
    flex: 1,
    marginRight: 12,
  },
  reportLocation: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  reportModule: {
    fontSize: 12,
    fontWeight: '500',
  },
  severityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  severityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  severityText: {
    fontSize: 11,
    fontWeight: '600',
  },
  observationPreview: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  imagePreviewContainer: {
    position: 'relative',
    marginBottom: 12,
    borderRadius: 8,
    overflow: 'hidden',
  },
  reportImage: {
    width: '100%',
    height: 150,
    borderRadius: 8,
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageOverlayText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 4,
  },
  reportFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusSection: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  responsiblePerson: {
    fontSize: 11,
    flex: 1,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  imageIndicator: {
    padding: 4,
  },
  verificationSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#10B98120',
  },
  verifiedText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#10B981',
    marginLeft: 4,
  },
  viewedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#3B82F620',
  },
  viewedText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#3B82F6',
    marginLeft: 4,
  },
  resolvedInfo: {
    borderTopWidth: 1,
    borderTopColor: isDarkMode ? '#334155' : '#F1F5F9',
    paddingTop: 8,
    marginTop: 8,
  },
  resolvedText: {
    fontSize: 11,
    color: '#10B981',
    fontWeight: '500',
  },
  submittedText: {
    fontSize: 11,
  },
  imageModalContainer: {
    flex: 1,
    backgroundColor: 'black',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenImage: {
    width: '100%',
    height: '100%',
  },
  imageModalCloseButton: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 40,
    right: 20,
    zIndex: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSpacer: {
    height: 20,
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
  darkCard: {
    backgroundColor: '#1E293B',
  },
  lightCard: {
    backgroundColor: '#FFFFFF',
  },
});

export default ResolvedReports;