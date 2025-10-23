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

const ReportsPage = ({ navigation, route }) => {
  const { userData, isDarkMode: parentDarkMode = true, refresh = false } = route.params || {};
  
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(parentDarkMode);
  const [selectedModule, setSelectedModule] = useState(null);
  const [moduleReports, setModuleReports] = useState([]);
  const [showModuleModal, setShowModuleModal] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({
    severity: '',
    startDate: null,
    endDate: null,
    searchText: '',
  });
  const [showDatePicker, setShowDatePicker] = useState(null);
  const [showAllRecent, setShowAllRecent] = useState(false);
  const [selectedSummaryTab, setSelectedSummaryTab] = useState('pending');

  // Safety modules matching the home screen
  const safetyModules = [
    { id: 1, title: 'Safety Observation', icon: 'eye-outline', color: '#3B82F6', category: 'Monitoring', table: 'safety_observations' },
    { id: 2, title: 'Induction Training', icon: 'school-outline', color: '#10B981', category: 'Training', table: 'induction_trainings' },
    { id: 3, title: 'Daily Training Talk', icon: 'chatbubble-outline', color: '#F59E0B', category: 'Communication', table: 'daily_training_talks' },
    { id: 4, title: 'PEP Talk', icon: 'megaphone-outline', color: '#EF4444', category: 'Communication', table: 'pep_talks' },
    { id: 5, title: 'Special Training', icon: 'construct-outline', color: '#8B5CF6', category: 'Training', table: 'special_trainings' },
    { id: 6, title: 'Safety Advisor', icon: 'shield-checkmark-outline', color: '#06B6D4', category: 'Support', table: 'safety_advisor_trainings' },
    { id: 7, title: 'Stop Work Order', icon: 'hand-left-outline', color: '#DC2626', category: 'Action', table: 'stop_work_orders' },
    { id: 8, title: 'First Aid Case', icon: 'medkit-outline', color: '#059669', category: 'Emergency', table: 'first_aid_cases' },
    { id: 9, title: 'Near Miss Report', icon: 'warning-outline', color: '#D97706', category: 'Reporting', table: 'near_miss_reports' },
    { id: 10, title: 'Dangerous Occurrence', icon: 'alert-circle-outline', color: '#DC2626', category: 'Emergency', table: 'dangerous_occurrences' },
    { id: 11, title: 'SIC Meeting', icon: 'people-outline', color: '#7C3AED', category: 'Meeting', table: 'sic_meetings' },
    { id: 12, title: 'Good Practice', icon: 'star-outline', color: '#F59E0B', category: 'Recognition', table: 'good_practices' },
  ];

  const severityOptions = ['Low', 'Medium', 'High', 'Critical', 'Serious'];

  useEffect(() => {
    if (parentDarkMode !== undefined) {
      setIsDarkMode(parentDarkMode);
    }
  }, [parentDarkMode]);

  useEffect(() => {
    fetchAllReports();
  }, [userData, refresh]);

  // Fetch reports from all tables
  const fetchAllReports = async () => {
    try {
      setLoading(true);
      
      const allReports = [];

      // Helper function to fetch from any table
      const fetchFromTable = async (tableName, moduleType, transformFunction = null) => {
        let query = supabase
          .from(tableName)
          .select('*')
          .order('created_at', { ascending: false });

        if (userData?.emp_id) {
          query = query.eq('emp_id', userData.emp_id);
        }

        const { data, error } = await query;

        if (error) {
          console.error(`Error fetching ${moduleType}:`, error);
          return [];
        }

        let reports = data || [];
        
        // Apply transformation if provided
        if (transformFunction) {
          reports = reports.map(transformFunction);
        } else {
          // Default transformation
          reports = reports.map(item => ({
            ...item,
            module_type: item.module_type || moduleType,
            severity_level: item.severity_level || 'Medium',
            status: item.status || 'submitted',
            is_resolved: item.is_resolved || false,
            is_verified: item.is_verified || false,
            view: item.view || false,
            is_sent: item.is_sent || false,
            is_submit: item.is_submit || false,
          }));
        }

        return reports;
      };

      // Fetch from all tables
      const [
        safetyData,
        dailyTrainingData,
        inductionTrainingData,
        pepTalkData,
        specialTrainingData,
        safetyAdvisorData,
        stopWorkOrderData,
        firstAidData,
        dangerousOccurrenceData,
        sicMeetingData,
        goodPracticeData,
        nearMissData
      ] = await Promise.all([
        // Safety Observations
        fetchFromTable('safety_observations', 'Safety Observation'),
        
        // Daily Training Talks
        fetchFromTable('daily_training_talks', 'Daily Training Talk', (training) => ({
          ...training,
          module_type: training.module_type || 'Daily Training Talk',
          severity_level: 'Medium',
          status: 'submitted',
          observation: training.feedback || 'Training conducted',
          recommended_action: `Training topics: ${Array.isArray(training.topics) ? training.topics.join(', ') : 'Not specified'}`,
          responsible_person: training.supervisor_name,
          is_resolved: training.is_resolved || false,
          is_verified: training.is_verified || false,
          view: training.view || false,
          is_sent: training.is_sent || false,
          is_submit: training.is_submit || false,
        })),
        
        // Induction Trainings
        fetchFromTable('induction_trainings', 'Induction Training', (training) => ({
          ...training,
          module_type: training.module_type || 'Induction Training',
          severity_level: 'Medium',
          status: 'submitted',
          observation: training.feedback || 'Induction training conducted',
          recommended_action: `Training topics: ${Array.isArray(training.topics) ? training.topics.join(', ') : 'Not specified'}`,
          responsible_person: training.supervisor_name,
          is_resolved: training.is_resolved || false,
          is_verified: training.is_verified || false,
          view: training.view || false,
          is_sent: training.is_sent || false,
          is_submit: training.is_submit || false,
        })),
        
        // PEP Talks
        fetchFromTable('pep_talks', 'PEP Talk', (pepTalk) => ({
          ...pepTalk,
          module_type: pepTalk.module_type || 'PEP Talk',
          severity_level: 'Medium',
          status: 'submitted',
          observation: `PEP Talk conducted with ${pepTalk.persons_attended} attendees`,
          recommended_action: `Discussion topics: ${Array.isArray(pepTalk.topics) ? pepTalk.topics.join(', ') : 'Not specified'}`,
          responsible_person: pepTalk.supervisor_name || 'Not specified',
          contractor_name: pepTalk.contractor_name,
          duration_minutes: pepTalk.duration_minutes,
          is_resolved: pepTalk.is_resolved || false,
          is_verified: pepTalk.is_verified || false,
          view: pepTalk.view || false,
          is_sent: pepTalk.is_sent || false,
          is_submit: pepTalk.is_submit || false,
        })),
        
        // Special Trainings
        fetchFromTable('special_trainings', 'Special Training', (training) => ({
          ...training,
          module_type: training.module_type || 'Special Training',
          severity_level: 'Medium',
          status: 'submitted',
          observation: training.discussion || 'Special training conducted',
          recommended_action: 'Training completed successfully',
          responsible_person: 'Training Supervisor',
          contractor_name: training.contractor_name,
          duration_minutes: training.duration_minutes,
          persons_attended: training.persons_attended,
          is_resolved: training.is_resolved || false,
          is_verified: training.is_verified || false,
          view: training.view || false,
          is_sent: training.is_sent || false,
          is_submit: training.is_submit || false,
        })),
        
        // Safety Advisor Trainings
        fetchFromTable('safety_advisor_trainings', 'Safety Advisor', (training) => ({
          ...training,
          module_type: training.module_type || 'Safety Advisor',
          severity_level: 'Medium',
          status: 'submitted',
          observation: training.observation || 'Safety advisor training conducted',
          recommended_action: training.recommended_action || 'Training recommendations provided',
          responsible_person: training.supervisor_name,
          is_resolved: training.is_resolved || false,
          is_verified: training.is_verified || false,
          view: training.view || false,
          is_sent: training.is_sent || false,
          is_submit: training.is_submit || false,
        })),
        
        // Stop Work Orders
        fetchFromTable('stop_work_orders', 'Stop Work Order', (order) => ({
          ...order,
          module_type: order.module_type || 'Stop Work Order',
          severity_level: order.severity_level || 'High',
          status: order.status || 'submitted',
          observation: order.observation || 'Work stoppage order issued',
          recommended_action: order.recommended_action || 'Corrective actions required',
          responsible_person: order.supervisor_name || 'Safety Officer',
          is_resolved: order.is_resolved || false,
          is_verified: order.is_verified || false,
          view: order.view || false,
          is_sent: order.is_sent || false,
          is_submit: order.is_submit || false,
        })),
        
        // First Aid Cases
        fetchFromTable('first_aid_cases', 'First Aid Case', (caseData) => ({
          ...caseData,
          module_type: caseData.module_type || 'First Aid Case',
          severity_level: caseData.severity_level || 'Medium',
          status: caseData.status || 'submitted',
          observation: caseData.observation || 'First aid case reported',
          recommended_action: caseData.recommendation || 'Medical attention provided',
          responsible_person: caseData.victim_name || 'Victim',
          is_resolved: caseData.is_resolved || false,
          is_verified: caseData.is_verified || false,
          view: caseData.view || false,
          is_sent: caseData.is_sent || false,
          is_submit: caseData.is_submit || false,
        })),
        
        // Dangerous Occurrences
        fetchFromTable('dangerous_occurrences', 'Dangerous Occurrence', (occurrence) => ({
          ...occurrence,
          module_type: occurrence.module_type || 'Dangerous Occurrence',
          severity_level: occurrence.severity_level || 'High',
          status: occurrence.status || 'submitted',
          observation: occurrence.observation || 'Dangerous occurrence reported',
          recommended_action: occurrence.recommended_action || 'Safety measures required',
          responsible_person: occurrence.supervisor_name || 'Safety Officer',
          contractor_name: occurrence.contractor_name,
          persons_involved: occurrence.persons_involved,
          is_resolved: occurrence.is_resolved || false,
          is_verified: occurrence.is_verified || false,
          view: occurrence.view || false,
          is_sent: occurrence.is_sent || false,
          is_submit: occurrence.is_submit || false,
        })),
        
        // SIC Meetings
        fetchFromTable('sic_meetings', 'SIC Meeting', (meeting) => ({
          ...meeting,
          module_type: meeting.module_type || 'SIC Meeting',
          severity_level: 'Medium',
          status: meeting.status || 'submitted',
          observation: `SIC Meeting with ${meeting.site_incharge_name}`,
          recommended_action: `Discussion points: ${Array.isArray(meeting.discussion_points) ? meeting.discussion_points.join(', ') : 'Not specified'}`,
          responsible_person: meeting.site_incharge_name,
          is_resolved: meeting.is_resolved || false,
          is_verified: meeting.is_verified || false,
          view: meeting.view || false,
          is_sent: meeting.is_sent || false,
          is_submit: meeting.is_submit || false,
        })),
        
        // Good Practices
        fetchFromTable('good_practices', 'Good Practice', (practice) => ({
          ...practice,
          module_type: practice.module_type || 'Good Practice',
          severity_level: practice.impact_level === 'high' ? 'High' : 
                         practice.impact_level === 'medium' ? 'Medium' : 'Low',
          status: practice.status || 'submitted',
          observation: practice.description || 'Good practice observed',
          recommended_action: `Practice: ${practice.practice_title}. Benefits: ${Array.isArray(practice.benefits) ? practice.benefits.join(', ') : 'Not specified'}`,
          responsible_person: practice.observed_person || 'Not specified',
          is_resolved: practice.is_resolved || false,
          is_verified: practice.is_verified || false,
          view: practice.view || false,
          is_sent: practice.is_sent || false,
          is_submit: practice.is_submit || false,
        })),
        
        // Near Miss Reports
        fetchFromTable('near_miss_reports', 'Near Miss Report', (report) => ({
          ...report,
          module_type: report.module_type || 'Near Miss Report',
          severity_level: report.severity_level || 'Medium',
          status: report.status || 'submitted',
          observation: report.observation || 'Near miss incident reported',
          recommended_action: report.recommended_action || 'Preventive measures required',
          responsible_person: report.reported_by || 'Reporter',
          is_resolved: report.is_resolved || false,
          is_verified: report.is_verified || false,
          view: report.view || false,
          is_sent: report.is_sent || false,
          is_submit: report.is_submit || false,
        }))
      ]);

      // Combine all reports
      allReports.push(
        ...safetyData,
        ...dailyTrainingData,
        ...inductionTrainingData,
        ...pepTalkData,
        ...specialTrainingData,
        ...safetyAdvisorData,
        ...stopWorkOrderData,
        ...firstAidData,
        ...dangerousOccurrenceData,
        ...sicMeetingData,
        ...goodPracticeData,
        ...nearMissData
      );

      // Sort all reports by creation date (newest first)
      allReports.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

      setReports(allReports);
    } catch (error) {
      console.error('Error in fetchAllReports:', error);
      Alert.alert('Error', 'An unexpected error occurred');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchModuleReports = async (module) => {
    try {
      let query;
      
      // Handle different tables based on module
      switch (module.table) {
        case 'daily_training_talks':
        case 'induction_trainings':
        case 'pep_talks':
        case 'special_trainings':
        case 'safety_advisor_trainings':
        case 'stop_work_orders':
        case 'first_aid_cases':
        case 'dangerous_occurrences':
        case 'sic_meetings':
        case 'good_practices':
        case 'near_miss_reports':
          query = supabase
            .from(module.table)
            .select('*')
            .order('created_at', { ascending: false });

          break;
        default:
          // Default to safety_observations for other modules
          query = supabase
            .from('safety_observations')
            .select('*')
            .eq('module_type', module.title)
            .order('created_at', { ascending: false });
      }

      if (userData?.emp_id) {
        query = query.eq('emp_id', userData.emp_id);
      }

      const { data, error } = await query;

      if (error) {
        console.error(`Error fetching ${module.title} reports:`, error);
        return [];
      }

      // Transform data based on module type
      let transformedData = data || [];

      switch (module.table) {
        case 'daily_training_talks':
        case 'induction_trainings':
          transformedData = transformedData.map(item => ({
            ...item,
            module_type: item.module_type || module.title,
            severity_level: 'Medium',
            status: 'submitted',
            observation: item.feedback || `${module.title} conducted`,
            recommended_action: `Training topics: ${Array.isArray(item.topics) ? item.topics.join(', ') : 'Not specified'}`,
            responsible_person: item.supervisor_name,
            is_resolved: item.is_resolved || false,
            is_verified: item.is_verified || false,
            view: item.view || false,
            is_sent: item.is_sent || false,
            is_submit: item.is_submit || false,
          }));
          break;

        case 'pep_talks':
          transformedData = transformedData.map(item => ({
            ...item,
            module_type: item.module_type || 'PEP Talk',
            severity_level: 'Medium',
            status: 'submitted',
            observation: `PEP Talk conducted with ${item.persons_attended} attendees`,
            recommended_action: `Discussion topics: ${Array.isArray(item.topics) ? item.topics.join(', ') : 'Not specified'}`,
            responsible_person: item.supervisor_name || 'Not specified',
            is_resolved: item.is_resolved || false,
            is_verified: item.is_verified || false,
            view: item.view || false,
            is_sent: item.is_sent || false,
            is_submit: item.is_submit || false,
          }));
          break;

        case 'special_trainings':
          transformedData = transformedData.map(item => ({
            ...item,
            module_type: item.module_type || 'Special Training',
            severity_level: 'Medium',
            status: 'submitted',
            observation: item.discussion || 'Special training conducted',
            recommended_action: 'Training completed successfully',
            responsible_person: 'Training Supervisor',
            is_resolved: item.is_resolved || false,
            is_verified: item.is_verified || false,
            view: item.view || false,
            is_sent: item.is_sent || false,
            is_submit: item.is_submit || false,
          }));
          break;

        case 'safety_advisor_trainings':
          transformedData = transformedData.map(item => ({
            ...item,
            module_type: item.module_type || 'Safety Advisor',
            severity_level: 'Medium',
            status: 'submitted',
            observation: item.observation || 'Safety advisor training conducted',
            recommended_action: item.recommended_action || 'Training recommendations provided',
            responsible_person: item.supervisor_name,
            is_resolved: item.is_resolved || false,
            is_verified: item.is_verified || false,
            view: item.view || false,
            is_sent: item.is_sent || false,
            is_submit: item.is_submit || false,
          }));
          break;

        case 'stop_work_orders':
          transformedData = transformedData.map(item => ({
            ...item,
            module_type: item.module_type || 'Stop Work Order',
            severity_level: item.severity_level || 'High',
            status: item.status || 'submitted',
            observation: item.observation || 'Work stoppage order issued',
            recommended_action: item.recommended_action || 'Corrective actions required',
            responsible_person: item.supervisor_name || 'Safety Officer',
            is_resolved: item.is_resolved || false,
            is_verified: item.is_verified || false,
            view: item.view || false,
            is_sent: item.is_sent || false,
            is_submit: item.is_submit || false,
          }));
          break;

        case 'first_aid_cases':
          transformedData = transformedData.map(item => ({
            ...item,
            module_type: item.module_type || 'First Aid Case',
            severity_level: item.severity_level || 'Medium',
            status: item.status || 'submitted',
            observation: item.observation || 'First aid case reported',
            recommended_action: item.recommendation || 'Medical attention provided',
            responsible_person: item.victim_name || 'Victim',
            is_resolved: item.is_resolved || false,
            is_verified: item.is_verified || false,
            view: item.view || false,
            is_sent: item.is_sent || false,
            is_submit: item.is_submit || false,
          }));
          break;

        case 'dangerous_occurrences':
          transformedData = transformedData.map(item => ({
            ...item,
            module_type: item.module_type || 'Dangerous Occurrence',
            severity_level: item.severity_level || 'High',
            status: item.status || 'submitted',
            observation: item.observation || 'Dangerous occurrence reported',
            recommended_action: item.recommended_action || 'Safety measures required',
            responsible_person: item.supervisor_name || 'Safety Officer',
            is_resolved: item.is_resolved || false,
            is_verified: item.is_verified || false,
            view: item.view || false,
            is_sent: item.is_sent || false,
            is_submit: item.is_submit || false,
          }));
          break;

        case 'sic_meetings':
          transformedData = transformedData.map(item => ({
            ...item,
            module_type: item.module_type || 'SIC Meeting',
            severity_level: 'Medium',
            status: item.status || 'submitted',
            observation: `SIC Meeting with ${item.site_incharge_name}`,
            recommended_action: `Discussion points: ${Array.isArray(item.discussion_points) ? item.discussion_points.join(', ') : 'Not specified'}`,
            responsible_person: item.site_incharge_name,
            is_resolved: item.is_resolved || false,
            is_verified: item.is_verified || false,
            view: item.view || false,
            is_sent: item.is_sent || false,
            is_submit: item.is_submit || false,
          }));
          break;

        case 'good_practices':
          transformedData = transformedData.map(item => ({
            ...item,
            module_type: item.module_type || 'Good Practice',
            severity_level: item.impact_level === 'high' ? 'High' : 
                           item.impact_level === 'medium' ? 'Medium' : 'Low',
            status: item.status || 'submitted',
            observation: item.description || 'Good practice observed',
            recommended_action: `Practice: ${item.practice_title}. Benefits: ${Array.isArray(item.benefits) ? item.benefits.join(', ') : 'Not specified'}`,
            responsible_person: item.observed_person || 'Not specified',
            is_resolved: item.is_resolved || false,
            is_verified: item.is_verified || false,
            view: item.view || false,
            is_sent: item.is_sent || false,
            is_submit: item.is_submit || false,
          }));
          break;

        case 'near_miss_reports':
          transformedData = transformedData.map(item => ({
            ...item,
            module_type: item.module_type || 'Near Miss Report',
            severity_level: item.severity_level || 'Medium',
            status: item.status || 'submitted',
            observation: item.observation || 'Near miss incident reported',
            recommended_action: item.recommended_action || 'Preventive measures required',
            responsible_person: item.reported_by || 'Reporter',
            is_resolved: item.is_resolved || false,
            is_verified: item.is_verified || false,
            view: item.view || false,
            is_sent: item.is_sent || false,
            is_submit: item.is_submit || false,
          }));
          break;

        default:
          // For safety_observations and others
          transformedData = transformedData.map(item => ({
            ...item,
            module_type: item.module_type || module.title,
            is_resolved: item.is_resolved || false,
            is_verified: item.is_verified || false,
            view: item.view || false,
            is_sent: item.is_sent || false,
            is_submit: item.is_submit || false,
          }));
      }

      return transformedData;
    } catch (error) {
      console.error('Error in fetchModuleReports:', error);
      return [];
    }
  };

  // Check if buttons should be enabled
  const areButtonsEnabled = (report) => {
    // Buttons are enabled only when view=true
    return report.view === true;
  };

  // Mark report as resolved
  const markAsResolved = async (report) => {
    try {
      // Check if buttons are enabled (view=true)
      if (!areButtonsEnabled(report)) {
        Alert.alert('Action Not Available', 'This report needs to be viewed by a manager before it can be marked as resolved.');
        return;
      }

      // Check if report is verified
      if (!report.is_verified) {
        Alert.alert('Not Verified', 'This report needs to be verified by a manager before it can be marked as resolved.');
        return;
      }

      Alert.alert(
        'Mark as Resolved',
        'Are you sure you want to mark this report as resolved?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Mark Resolved',
            style: 'destructive',
            onPress: async () => {
              // Determine which table to update based on module_type
              let tableName;
              switch (report.module_type) {
                case 'Safety Observation':
                  tableName = 'safety_observations';
                  break;
                case 'Induction Training':
                  tableName = 'induction_trainings';
                  break;
                case 'Daily Training Talk':
                  tableName = 'daily_training_talks';
                  break;
                case 'PEP Talk':
                  tableName = 'pep_talks';
                  break;
                case 'Special Training':
                  tableName = 'special_trainings';
                  break;
                case 'Safety Advisor':
                case 'Safety Advisor Training':
                  tableName = 'safety_advisor_trainings';
                  break;
                case 'Stop Work Order':
                  tableName = 'stop_work_orders';
                  break;
                case 'First Aid Case':
                  tableName = 'first_aid_cases';
                  break;
                case 'Dangerous Occurrence':
                  tableName = 'dangerous_occurrences';
                  break;
                case 'SIC Meeting':
                  tableName = 'sic_meetings';
                  break;
                case 'Good Practice':
                  tableName = 'good_practices';
                  break;
                case 'Near Miss Report':
                  tableName = 'near_miss_reports';
                  break;
                default:
                  // For unknown types, try to determine based on available fields
                  if (report.supervisor_name && report.training_name) {
                    tableName = 'safety_advisor_trainings';
                  } else if (report.contractor_name && report.persons_attended) {
                    tableName = 'daily_training_talks';
                  } else {
                    tableName = 'safety_observations';
                  }
              }

              console.log('Marking resolved in table:', tableName, 'Module type:', report.module_type);

              const { error } = await supabase
                .from(tableName)
                .update({ 
                  is_resolved: true,
                  resolved_at: new Date().toISOString()
                })
                .eq('id', report.id);

              if (error) {
                console.error('Error marking report as resolved:', error);
                Alert.alert('Error', `Failed to mark report as resolved: ${error.message}`);
                return;
              }

              Alert.alert('Success', 'Report marked as resolved');
              
              // Update the report in state instead of removing it
              const updatedReport = {
                ...report,
                is_resolved: true,
                resolved_at: new Date().toISOString()
              };

              // Update in main reports array
              const updatedReports = reports.map(r => 
                r.id === report.id ? updatedReport : r
              );
              setReports(updatedReports);

              // Remove from module reports (since we don't show resolved reports in modules)
              if (selectedModule) {
                const updatedModuleReports = moduleReports.filter(r => r.id !== report.id);
                setModuleReports(updatedModuleReports);
              }
            },
          },
        ]
      );
    } catch (error) {
      console.error('Error in markAsResolved:', error);
      Alert.alert('Error', 'An unexpected error occurred');
    }
  };

  // Resubmit report
  const resubmitReport = async (report) => {
    try {
      // Check if buttons are enabled (view=true)
      if (!areButtonsEnabled(report)) {
        Alert.alert('Action Not Available', 'This report needs to be viewed by a manager before it can be resubmitted.');
        return;
      }

      // Check if report is verified
      if (!report.is_verified) {
        Alert.alert('Not Verified', 'This report needs to be verified by a manager before it can be resubmitted.');
        return;
      }

      Alert.alert(
        'Resubmit Report',
        'Are you sure you want to resubmit this report? This will mark it for re-sending to managers.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Resubmit',
            style: 'default',
            onPress: async () => {
              try {
                // Determine which table to update based on module_type
                let tableName;
                switch (report.module_type) {
                  case 'Safety Observation':
                    tableName = 'safety_observations';
                    break;
                  case 'Induction Training':
                    tableName = 'induction_trainings';
                    break;
                  case 'Daily Training Talk':
                    tableName = 'daily_training_talks';
                    break;
                  case 'PEP Talk':
                    tableName = 'pep_talks';
                    break;
                  case 'Special Training':
                    tableName = 'special_trainings';
                    break;
                  case 'Safety Advisor':
                  case 'Safety Advisor Training':
                    tableName = 'safety_advisor_trainings';
                    break;
                  case 'Stop Work Order':
                    tableName = 'stop_work_orders';
                    break;
                  case 'First Aid Case':
                    tableName = 'first_aid_cases';
                    break;
                  case 'Dangerous Occurrence':
                    tableName = 'dangerous_occurrences';
                    break;
                  case 'SIC Meeting':
                    tableName = 'sic_meetings';
                    break;
                  case 'Good Practice':
                    tableName = 'good_practices';
                    break;
                  case 'Near Miss Report':
                    tableName = 'near_miss_reports';
                    break;
                  default:
                    // For unknown types, try to determine based on available fields
                    if (report.supervisor_name && report.training_name) {
                      tableName = 'safety_advisor_trainings';
                    } else if (report.contractor_name && report.persons_attended) {
                      tableName = 'daily_training_talks';
                    } else {
                      tableName = 'safety_observations';
                    }
                }

                console.log('Resubmitting report in table:', tableName, 'Module type:', report.module_type);

                // Update the columns as requested: view=false, is_submit=true, is_sent=false
                const { error } = await supabase
                  .from(tableName)
                  .update({ 
                    is_submit: true,    // Set to true
                    is_sent: false,     // Set to false
                    view: false,        // Set to false
                    is_verified: false,
                    updated_at: new Date().toISOString()
                  })
                  .eq('id', report.id);

                if (error) {
                  console.error('Error resubmitting report:', error);
                  Alert.alert('Error', `Failed to resubmit report: ${error.message}`);
                  return;
                }

                Alert.alert('Success', 'Report marked for resubmission');
                
                // Update the report in state to reflect the changes
                const updatedReport = {
                  ...report,
                  is_submit: true,
                  is_sent: false,
                  view: false,
                  updated_at: new Date().toISOString()
                };

                // Update in main reports array
                const updatedReports = reports.map(r => 
                  r.id === report.id ? updatedReport : r
                );
                setReports(updatedReports);

                // Update in module reports if in modal view
                if (selectedModule) {
                  const updatedModuleReports = moduleReports.map(r => 
                    r.id === report.id ? updatedReport : r
                  );
                  setModuleReports(updatedModuleReports);
                }

              } catch (error) {
                console.error('Error in resubmitReport:', error);
                Alert.alert('Error', 'An unexpected error occurred while resubmitting');
              }
            },
          },
        ]
      );
    } catch (error) {
      console.error('Error in resubmitReport:', error);
      Alert.alert('Error', 'An unexpected error occurred');
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchAllReports();
  };

  const handleModulePress = async (module) => {
    setSelectedModule(module);
    setLoading(true);
    
    const moduleReportsData = await fetchModuleReports(module);
    // Filter out resolved reports from module modal
    const unresolvedModuleReports = moduleReportsData.filter(report => report.is_resolved === false);
    setModuleReports(unresolvedModuleReports);
    setLoading(false);
    setShowModuleModal(true);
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

  const getStatusColor = (status) => {
    switch (status) {
      case 'submitted': return '#3B82F6';
      case 'in_review': return '#F59E0B';
      case 'resolved': return '#10B981';
      case 'closed': return '#6B7280';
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

  const formatDateForInput = (date) => {
    if (!date) return '';
    return date.toISOString().split('T')[0];
  };

  // Render module-specific report content
  const renderModuleReportContent = (report) => {
    switch (report.module_type) {
      case 'Safety Observation':
        return (
          <>
            <Text style={[styles.observationPreview, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              {report.observation}
            </Text>
            {report.recommended_action && (
              <Text style={[styles.recommendedAction, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Recommended Action: </Text>
                {report.recommended_action}
              </Text>
            )}
          </>
        );

      case 'Daily Training Talk':
      case 'Induction Training':
        return (
          <>
            <View style={styles.detailRow}>
              <Ionicons name="business-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Contractor: {report.contractor_name}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="people-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Attendees: {report.persons_attended}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="time-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Duration: {report.duration_minutes} mins
              </Text>
            </View>
            {report.topics && report.topics.length > 0 && (
              <View style={styles.detailRow}>
                <Ionicons name="list-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Topics: {Array.isArray(report.topics) ? report.topics.join(', ') : report.topics}
                </Text>
              </View>
            )}
            {report.feedback && (
              <Text style={[styles.feedbackText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Feedback: </Text>
                {report.feedback}
              </Text>
            )}
          </>
        );

      case 'PEP Talk':
        return (
          <>
            <View style={styles.detailRow}>
              <Ionicons name="business-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Contractor: {report.contractor_name}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="people-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Attendees: {report.persons_attended}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="time-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Duration: {report.duration_minutes} mins
              </Text>
            </View>
            {report.topics && report.topics.length > 0 && (
              <View style={styles.detailRow}>
                <Ionicons name="chatbubbles-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Discussion: {Array.isArray(report.topics) ? report.topics.join(', ') : report.topics}
                </Text>
              </View>
            )}
          </>
        );

      case 'Special Training':
        return (
          <>
            <View style={styles.detailRow}>
              <Ionicons name="business-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Contractor: {report.contractor_name}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="people-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Attendees: {report.persons_attended}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="time-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Duration: {report.duration_minutes} mins
              </Text>
            </View>
            {report.discussion && (
              <Text style={[styles.discussionText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Discussion: </Text>
                {report.discussion}
              </Text>
            )}
          </>
        );

      case 'Safety Advisor':
        return (
          <>
            <View style={styles.detailRow}>
              <Ionicons name="person-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Supervisor: {report.supervisor_name}
              </Text>
            </View>
            {report.observation && (
              <Text style={[styles.observationText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Observation: </Text>
                {report.observation}
              </Text>
            )}
            {report.recommended_action && (
              <Text style={[styles.recommendedAction, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Action: </Text>
                {report.recommended_action}
              </Text>
            )}
          </>
        );

      case 'Stop Work Order':
        return (
          <>
            <View style={styles.detailRow}>
              <Ionicons name="business-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Contractor: {report.contractor_name}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="person-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Supervisor: {report.supervisor_name}
              </Text>
            </View>
            {report.work_description && (
              <Text style={[styles.workDescription, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Work: </Text>
                {report.work_description}
              </Text>
            )}
            {report.observation && (
              <Text style={[styles.observationText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Observation: </Text>
                {report.observation}
              </Text>
            )}
            {report.recommended_action && (
              <Text style={[styles.recommendedAction, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Action: </Text>
                {report.recommended_action}
              </Text>
            )}
          </>
        );

      case 'First Aid Case':
        return (
          <>
            <View style={styles.detailRow}>
              <Ionicons name="person-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Victim: {report.victim_name}
              </Text>
            </View>
            {report.work_description && (
              <Text style={[styles.workDescription, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Work: </Text>
                {report.work_description}
              </Text>
            )}
            {report.observation && (
              <Text style={[styles.observationText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Observation: </Text>
                {report.observation}
              </Text>
            )}
            {report.recommendation && (
              <Text style={[styles.recommendedAction, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Recommendation: </Text>
                {report.recommendation}
              </Text>
            )}
          </>
        );

      case 'Dangerous Occurrence':
        return (
          <>
            <View style={styles.detailRow}>
              <Ionicons name="business-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Contractor: {report.contractor_name}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="person-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Supervisor: {report.supervisor_name}
              </Text>
            </View>
            {report.persons_involved && (
              <View style={styles.detailRow}>
                <Ionicons name="people-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Persons Involved: {report.persons_involved}
                </Text>
              </View>
            )}
            {report.observation && (
              <Text style={[styles.observationText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Observation: </Text>
                {report.observation}
              </Text>
            )}
            {report.recommended_action && (
              <Text style={[styles.recommendedAction, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Action: </Text>
                {report.recommended_action}
              </Text>
            )}
          </>
        );

      case 'SIC Meeting':
        return (
          <>
            <View style={styles.detailRow}>
              <Ionicons name="person-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Site Incharge: {report.site_incharge_name}
              </Text>
            </View>
            {report.time && (
              <View style={styles.detailRow}>
                <Ionicons name="time-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Time: {report.time}
                </Text>
              </View>
            )}
            {report.discussion_points && report.discussion_points.length > 0 && (
              <View style={styles.discussionPoints}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Discussion Points:</Text>
                {Array.isArray(report.discussion_points) ? (
                  report.discussion_points.map((point, index) => (
                    <Text key={index} style={[styles.discussionPoint, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                      • {point}
                    </Text>
                  ))
                ) : (
                  <Text style={[styles.discussionPoint, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                    • {report.discussion_points}
                  </Text>
                )}
              </View>
            )}
          </>
        );

      case 'Good Practice':
        return (
          <>
            <View style={styles.detailRow}>
              <Ionicons name="star-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Practice: {report.practice_title}
              </Text>
            </View>
            {report.category && (
              <View style={styles.detailRow}>
                <Ionicons name="folder-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Category: {report.category}
                </Text>
              </View>
            )}
            {report.description && (
              <Text style={[styles.descriptionText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Description: </Text>
                {report.description}
              </Text>
            )}
            {report.benefits && report.benefits.length > 0 && (
              <View style={styles.benefitsSection}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Benefits:</Text>
                {Array.isArray(report.benefits) ? (
                  report.benefits.map((benefit, index) => (
                    <Text key={index} style={[styles.benefitItem, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                      • {benefit}
                    </Text>
                  ))
                ) : (
                  <Text style={[styles.benefitItem, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                    • {report.benefits}
                  </Text>
                )}
              </View>
            )}
          </>
        );

      case 'Near Miss Report':
        return (
          <>
            <View style={styles.detailRow}>
              <Ionicons name="person-outline" size={14} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              <Text style={[styles.detailText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                Reported By: {report.reported_by}
              </Text>
            </View>
            {report.observation && (
              <Text style={[styles.observationText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Observation: </Text>
                {report.observation}
              </Text>
            )}
            {report.recommended_action && (
              <Text style={[styles.recommendedAction, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                <Text style={[styles.labelText, isDarkMode ? styles.darkText : styles.lightText]}>Action: </Text>
                {report.recommended_action}
              </Text>
            )}
          </>
        );

      default:
        return (
          <Text style={[styles.observationPreview, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
            {report.observation || 'No details available'}
          </Text>
        );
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

  const handleReportPress = (report) => {
    let message = '';
    
    if (report.module_type === 'PEP Talk') {
      message = `Module: ${report.module_type}\n\nDate: ${formatDate(report.date)}\n\nLocation: ${report.location}\n\nContractor: ${report.contractor_name}\n\nPersons Attended: ${report.persons_attended}\n\nDuration: ${report.duration_minutes} minutes\n\nTopics: ${Array.isArray(report.topics) ? report.topics.join(', ') : 'Not specified'}\n\nSubmitted: ${formatDateTime(report.created_at)}`;
    } else if (report.module_type === 'Daily Training Talk' || report.module_type === 'Induction Training') {
      message = `Module: ${report.module_type}\n\nDate: ${formatDate(report.date)}\n\nLocation: ${report.location}\n\nContractor: ${report.contractor_name}\n\nSupervisor: ${report.supervisor_name}\n\nPersons Attended: ${report.persons_attended}\n\nDuration: ${report.duration_minutes} minutes\n\nTopics: ${Array.isArray(report.topics) ? report.topics.join(', ') : 'Not specified'}\n\nFeedback: ${report.feedback}\n\nSubmitted: ${formatDateTime(report.created_at)}`;
    } else if (report.module_type === 'Special Training') {
      message = `Module: ${report.module_type}\n\nDate: ${formatDate(report.date)}\n\nLocation: ${report.location}\n\nContractor: ${report.contractor_name}\n\nPersons Attended: ${report.persons_attended}\n\nDuration: ${report.duration_minutes} minutes\n\nDiscussion: ${report.discussion}\n\nSubmitted: ${formatDateTime(report.created_at)}`;
    } else if (report.module_type === 'Safety Advisor') {
      message = `Module: ${report.module_type}\n\nDate: ${formatDate(report.date)}\n\nLocation: ${report.location}\n\nSupervisor: ${report.supervisor_name}\n\nObservation: ${report.observation}\n\nRecommended Action: ${report.recommended_action}\n\nSubmitted: ${formatDateTime(report.created_at)}`;
    } else if (report.module_type === 'Stop Work Order') {
      message = `Module: ${report.module_type}\n\nDate: ${formatDate(report.date)}\n\nLocation: ${report.location}\n\nSeverity Level: ${report.severity_level}\n\nContractor: ${report.contractor_name}\n\nSupervisor: ${report.supervisor_name}\n\nWork Description: ${report.work_description}\n\nObservation: ${report.observation}\n\nRecommended Action: ${report.recommended_action}\n\nSubmitted: ${formatDateTime(report.created_at)}`;
    } else if (report.module_type === 'First Aid Case') {
      message = `Module: ${report.module_type}\n\nDate: ${formatDate(report.date)}\n\nLocation: ${report.location}\n\nSeverity Level: ${report.severity_level}\n\nVictim Name: ${report.victim_name}\n\nWork Description: ${report.work_description}\n\nObservation: ${report.observation}\n\nRecommendation: ${report.recommendation}\n\nSubmitted: ${formatDateTime(report.created_at)}`;
    } else if (report.module_type === 'Dangerous Occurrence') {
      message = `Module: ${report.module_type}\n\nDate: ${formatDate(report.date)}\n\nLocation: ${report.location}\n\nSeverity Level: ${report.severity_level}\n\nContractor: ${report.contractor_name}\n\nSupervisor: ${report.supervisor_name}\n\nPersons Involved: ${report.persons_involved}\n\nObservation: ${report.observation}\n\nRecommended Action: ${report.recommended_action}\n\nSubmitted: ${formatDateTime(report.created_at)}`;
    } else if (report.module_type === 'SIC Meeting') {
      message = `Module: ${report.module_type}\n\nDate: ${formatDate(report.date)}\n\nTime: ${report.time}\n\nLocation: ${report.location}\n\nSite Incharge: ${report.site_incharge_name}\n\nDiscussion Points: ${Array.isArray(report.discussion_points) ? report.discussion_points.join('\n• ') : 'Not specified'}\n\nSubmitted: ${formatDateTime(report.created_at)}`;
    } else if (report.module_type === 'Good Practice') {
      message = `Module: ${report.module_type}\n\nDate: ${formatDate(report.date)}\n\nLocation: ${report.location}\n\nCategory: ${report.category}\n\nPractice Title: ${report.practice_title}\n\nDescription: ${report.description}\n\nObserved Person: ${report.observed_person}\n\nDepartment: ${report.department}\n\nImpact Level: ${report.impact_level}\n\nBenefits: ${Array.isArray(report.benefits) ? report.benefits.join('\n• ') : 'Not specified'}\n\nSubmitted: ${formatDateTime(report.created_at)}`;
    } else if (report.module_type === 'Near Miss Report') {
      message = `Module: ${report.module_type}\n\nDate: ${formatDate(report.date)}\n\nLocation: ${report.location}\n\nSeverity Level: ${report.severity_level}\n\nObservation: ${report.observation}\n\nRecommended Action: ${report.recommended_action}\n\nReported By: ${report.reported_by}\n\nSubmitted: ${formatDateTime(report.created_at)}`;
    } else {
      message = `Module: ${report.module_type || 'Safety Observation'}\n\nLocation: ${report.location}\n\nObservation: ${report.observation}\n\nRecommended Action: ${report.recommended_action}\n\nResponsible Person: ${report.responsible_person || 'Not specified'}\n\nSeverity: ${report.severity_level}\n\nStatus: ${report.status}\n\nSubmitted: ${formatDateTime(report.created_at)}`;
    }
    
    // Add verification status
    message += `\n\nVerification Status: ${report.is_verified ? '✅ Verified by Manager' : '⏳ Pending Verification'}`;
    
    // Add viewed status if applicable
    message += `\n\nManager View Status: ${report.view ? '✅ Viewed by Top Manager' : '⏳ Not Yet Viewed'}`;

    // Add action buttons availability
    message += `\n\nAction Buttons: ${areButtonsEnabled(report) ? '✅ Available' : '⏳ Not Available (Waiting for Manager to view)'}`;

    // Add resubmission status
    if (report.is_submit) {
      message += `\n\n🔄 Marked for Resubmission`;
    }
    
    if (report.image_url) {
      message += `\n\n📷 Image attached - tap on the image icon to view`;
    }

    Alert.alert(
      `${report.module_type || 'Safety'} Report Details`,
      message,
      [{ text: 'OK' }]
    );
  };

  const getModuleReportCount = (moduleTitle) => {
    // Handle different module type variations
    let searchTerms = [moduleTitle];
    
    // Add variations for specific modules
    if (moduleTitle === 'Special Training') {
      searchTerms = ['Special Training', 'Special Technical Training'];
    } else if (moduleTitle === 'Safety Advisor') {
      searchTerms = ['Safety Advisor', 'Safety Advisor Training'];
    } else if (moduleTitle === 'Dangerous Occurrence') {
      searchTerms = ['Dangerous Occurrence'];
    } else if (moduleTitle === 'SIC Meeting') {
      searchTerms = ['SIC Meeting'];
    } else if (moduleTitle === 'Good Practice') {
      searchTerms = ['Good Practice'];
    } else if (moduleTitle === 'Near Miss Report') {
      searchTerms = ['Near Miss Report'];
    }
    
    // Count only unresolved reports
    return reports.filter(report => 
      searchTerms.some(term => report.module_type === term) && 
      report.is_resolved === false
    ).length;
  };

  const getFilteredReports = () => {
    let filtered = [...reports];

    // Filter by summary tab - use is_resolved field
    if (selectedSummaryTab === 'resolved') {
      filtered = filtered.filter(report => report.is_resolved === true);
    } else if (selectedSummaryTab === 'pending') {
      filtered = filtered.filter(report => report.is_resolved === false);
    }

    return filtered;
  };

  const getFilteredModuleReports = () => {
    let filtered = [...moduleReports];

    // Filter by severity
    if (filters.severity) {
      filtered = filtered.filter(report => report.severity_level === filters.severity);
    }

    // Filter by date range
    if (filters.startDate) {
      filtered = filtered.filter(report => new Date(report.created_at) >= filters.startDate);
    }

    if (filters.endDate) {
      const endDate = new Date(filters.endDate);
      endDate.setHours(23, 59, 59, 999);
      filtered = filtered.filter(report => new Date(report.created_at) <= endDate);
    }

    // Filter by search text
    if (filters.searchText) {
      const searchLower = filters.searchText.toLowerCase();
      filtered = filtered.filter(report => 
        report.location?.toLowerCase().includes(searchLower) ||
        report.observation?.toLowerCase().includes(searchLower) ||
        report.recommended_action?.toLowerCase().includes(searchLower) ||
        report.responsible_person?.toLowerCase().includes(searchLower) ||
        (report.contractor_name && report.contractor_name.toLowerCase().includes(searchLower)) ||
        (report.supervisor_name && report.supervisor_name.toLowerCase().includes(searchLower)) ||
        (report.victim_name && report.victim_name.toLowerCase().includes(searchLower)) ||
        (report.site_incharge_name && report.site_incharge_name.toLowerCase().includes(searchLower)) ||
        (report.feedback && report.feedback.toLowerCase().includes(searchLower)) ||
        (report.discussion && report.discussion.toLowerCase().includes(searchLower)) ||
        (report.persons_involved && report.persons_involved.toLowerCase().includes(searchLower)) ||
        (report.practice_title && report.practice_title.toLowerCase().includes(searchLower)) ||
        (report.observed_person && report.observed_person.toLowerCase().includes(searchLower)) ||
        (report.reported_by && report.reported_by.toLowerCase().includes(searchLower)) ||
        (Array.isArray(report.topics) && report.topics.some(topic => topic.toLowerCase().includes(searchLower))) ||
        (Array.isArray(report.discussion_points) && report.discussion_points.some(point => point.toLowerCase().includes(searchLower))) ||
        (Array.isArray(report.benefits) && report.benefits.some(benefit => benefit.toLowerCase().includes(searchLower)))
      );
    }

    return filtered;
  };

  const clearFilters = () => {
    setFilters({
      severity: '',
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

  const handleSummaryTabPress = (tab) => {
    setSelectedSummaryTab(tab);
  };

  const navigateToResolvedReports = () => {
    navigation.navigate('ResolvedReports', { 
      userData, 
      isDarkMode 
    });
  };

  const styles = getStyles(isDarkMode);

  const filteredModuleReports = getFilteredModuleReports();
  const filteredReports = getFilteredReports();
  const recentReportsToShow = showAllRecent ? filteredReports : filteredReports.slice(0, 2);

  // Calculate summary counts based on is_resolved field
  const totalReports = reports.length;
  const resolvedReports = reports.filter(r => r.is_resolved === true).length;
  const pendingReports = reports.filter(r => r.is_resolved === false).length;

  if (loading && !showModuleModal) {
    return (
      <SafeAreaView style={[styles.container, isDarkMode ? styles.darkContainer : styles.lightContainer]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={[styles.loadingText, isDarkMode ? styles.darkText : styles.lightText]}>
            Loading reports...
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
            Safety Reports
          </Text>
          <Text style={[styles.screenSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
            View all submitted safety reports
          </Text>
        </View>
        <View style={styles.placeholder} />
      </View>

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
        {/* All Reports Summary */}
        <View style={[styles.summaryCard, isDarkMode ? styles.darkCard : styles.lightCard]}>
          <View style={styles.summaryHeader}>
            <Text style={[styles.summaryTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Reports Summary
            </Text>
            <TouchableOpacity 
              style={styles.resolvedReportsButton}
              onPress={navigateToResolvedReports}
            >
              <Ionicons name="checkmark-done" size={20} color="#10B981" />
              <Text style={styles.resolvedReportsButtonText}>Resolved</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.summaryStats}>
            <TouchableOpacity 
              style={[
                styles.statItem, 
                selectedSummaryTab === 'all' && styles.statItemActive
              ]}
              onPress={() => handleSummaryTabPress('all')}
            >
              <Text style={[
                styles.statNumber, 
                isDarkMode ? styles.darkText : styles.lightText,
                selectedSummaryTab === 'all' && styles.statNumberActive
              ]}>
                {totalReports}
              </Text>
              <Text style={[
                styles.statLabel, 
                isDarkMode ? styles.darkSubtext : styles.lightSubtext,
                selectedSummaryTab === 'all' && styles.statLabelActive
              ]}>
                Total
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[
                styles.statItem, 
                selectedSummaryTab === 'resolved' && styles.statItemActive
              ]}
              onPress={() => handleSummaryTabPress('resolved')}
            >
              <Text style={[
                styles.statNumber, 
                { color: '#10B981' },
                selectedSummaryTab === 'resolved' && styles.statNumberActive
              ]}>
                {resolvedReports}
              </Text>
              <Text style={[
                styles.statLabel, 
                isDarkMode ? styles.darkSubtext : styles.lightSubtext,
                selectedSummaryTab === 'resolved' && styles.statLabelActive
              ]}>
                Resolved
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[
                styles.statItem, 
                selectedSummaryTab === 'pending' && styles.statItemActive
              ]}
              onPress={() => handleSummaryTabPress('pending')}
            >
              <Text style={[
                styles.statNumber, 
                { color: '#F59E0B' },
                selectedSummaryTab === 'pending' && styles.statNumberActive
              ]}>
                {pendingReports}
              </Text>
              <Text style={[
                styles.statLabel, 
                isDarkMode ? styles.darkSubtext : styles.lightSubtext,
                selectedSummaryTab === 'pending' && styles.statLabelActive
              ]}>
                Pending
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Safety Modules Grid */}
        <View style={styles.modulesSection}>
          <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
            Safety Modules
          </Text>
          <Text style={[styles.sectionSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
            Tap on any module to view submitted reports
          </Text>
          
          <View style={styles.modulesGrid}>
            {safetyModules.map((module) => (
              <TouchableOpacity
                key={module.id}
                style={[styles.moduleCard, isDarkMode ? styles.darkCard : styles.lightCard]}
                onPress={() => handleModulePress(module)}
                activeOpacity={0.7}
              >
                <View style={[styles.moduleIconContainer, { backgroundColor: module.color + '15' }]}>
                  <Ionicons name={module.icon} size={24} color={module.color} />
                </View>
                <Text style={[styles.moduleTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                  {module.title}
                </Text>
                <Text style={[styles.moduleCategory, { color: module.color }]}>
                  {module.category}
                </Text>
                <View style={styles.reportCount}>
                  <Text style={[styles.reportCountText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                    {getModuleReportCount(module.title)} unresolved
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Recent Reports */}
        <View style={styles.recentSection}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              {selectedSummaryTab === 'all' ? 'All Reports' : 
               selectedSummaryTab === 'resolved' ? 'Resolved Reports' : 'Pending Reports'}
            </Text>
            <TouchableOpacity 
              onPress={() => setShowAllRecent(!showAllRecent)}
            >
              <Text style={[styles.viewAllText, { color: '#3B82F6' }]}>
                {showAllRecent ? 'Show Less' : 'View All'}
              </Text>
            </TouchableOpacity>
          </View>
          
          {filteredReports.length === 0 ? (
            <View style={[styles.emptyState, isDarkMode ? styles.darkCard : styles.lightCard]}>
              <Ionicons name="document-text-outline" size={48} color={isDarkMode ? '#475569' : '#CBD5E1'} />
              <Text style={[styles.emptyStateTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                No Reports Yet
              </Text>
              <Text style={[styles.emptyStateSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                {selectedSummaryTab === 'resolved' 
                  ? 'No resolved reports found' 
                  : 'Submit your first safety report to see it here'}
              </Text>
            </View>
          ) : (
            <View style={styles.reportsList}>
              {recentReportsToShow.map((report, index) => (
                <TouchableOpacity
                  key={report.id}
                  style={[
                    styles.reportCard,
                    isDarkMode ? styles.darkCard : styles.lightCard,
                    index === recentReportsToShow.length - 1 && styles.lastReportCard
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
                        {report.module_type || 'Safety Observation'}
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
                    {report.module_type === 'PEP Talk'
                      ? `PEP Talk: ${report.contractor_name} - ${report.persons_attended} attendees`
                      : report.module_type === 'Daily Training Talk' || report.module_type === 'Induction Training'
                      ? `${report.module_type}: ${report.contractor_name} - ${report.persons_attended} attendees`
                      : report.module_type === 'Special Training'
                      ? `Special Training: ${report.contractor_name} - ${report.discussion?.substring(0, 100)}...`
                      : report.module_type === 'Safety Advisor'
                      ? `Safety Advisor: ${report.observation?.substring(0, 100)}...`
                      : report.module_type === 'Stop Work Order'
                      ? `Stop Work: ${report.work_description?.substring(0, 100)}...`
                      : report.module_type === 'First Aid Case'
                      ? `First Aid: ${report.victim_name} - ${report.observation?.substring(0, 100)}...`
                      : report.module_type === 'Dangerous Occurrence'
                      ? `Dangerous Occurrence: ${report.contractor_name} - ${report.observation?.substring(0, 100)}...`
                      : report.module_type === 'SIC Meeting'
                      ? `SIC Meeting: ${report.site_incharge_name} - ${Array.isArray(report.discussion_points) ? report.discussion_points[0]?.substring(0, 100) : 'Meeting conducted'}...`
                      : report.module_type === 'Good Practice'
                      ? `Good Practice: ${report.practice_title} - ${report.description?.substring(0, 100)}...`
                      : report.module_type === 'Near Miss Report'
                      ? `Near Miss: ${report.observation?.substring(0, 100)}...`
                      : report.observation
                    }
                  </Text>

                  <View style={styles.reportFooter}>
                    <View style={styles.statusSection}>
                      <View style={[
                        styles.statusBadge, 
                        { 
                          backgroundColor: report.is_resolved 
                            ? '#10B98120' 
                            : getStatusColor(report.status) + '20' 
                        }
                      ]}>
                        <Text style={[
                          styles.statusText, 
                          { 
                            color: report.is_resolved 
                              ? '#10B981' 
                              : getStatusColor(report.status) 
                          }
                        ]}>
                          {report.is_resolved ? 'Resolved' : (report.status.charAt(0).toUpperCase() + report.status.slice(1))}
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
                        {formatDate(report.created_at)}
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
                    {report.is_submit && (
                      <View style={styles.resubmitBadge}>
                        <Ionicons name="refresh" size={12} color="#F59E0B" />
                        <Text style={styles.resubmitBadgeText}>Marked for Resubmission</Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
        
        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* Module Reports Modal */}
      <Modal
        visible={showModuleModal}
        animationType="slide"
        onRequestClose={() => setShowModuleModal(false)}
      >
        <SafeAreaView style={[styles.container, isDarkMode ? styles.darkContainer : styles.lightContainer]}>
          <View style={[styles.modalHeader, isDarkMode ? styles.darkHeader : styles.lightHeader]}>
            <TouchableOpacity style={styles.backButton} onPress={() => setShowModuleModal(false)}>
              <Ionicons name="arrow-back" size={24} color={isDarkMode ? '#FFFFFF' : '#1E293B'} />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <Text style={[styles.screenTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                {selectedModule?.title}
              </Text>
              <Text style={[styles.screenSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                {filteredModuleReports.length} unresolved report{filteredModuleReports.length !== 1 ? 's' : ''} found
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
                  placeholder="Search in reports..."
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

              {/* Date Range Filter */}
              <View style={styles.filterRow}>
                <View style={styles.filterGroup}>
                  <Text style={[styles.filterLabel, isDarkMode ? styles.darkText : styles.lightText]}>Date Range</Text>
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
            showsVerticalScrollIndicator={false}
          >
            {filteredModuleReports.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="document-text-outline" size={64} color={isDarkMode ? '#475569' : '#CBD5E1'} />
                <Text style={[styles.emptyStateTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                  No Unresolved Reports
                </Text>
                <Text style={[styles.emptyStateSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  {moduleReports.length === 0 
                    ? `No unresolved ${selectedModule?.title} reports`
                    : 'No unresolved reports match your filters'
                  }
                </Text>
                {moduleReports.length > 0 && (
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
                {filteredModuleReports.map((report, index) => (
                  <TouchableOpacity
                    key={report.id}
                    style={[
                      styles.reportCard,
                      isDarkMode ? styles.darkCard : styles.lightCard,
                      index === filteredModuleReports.length - 1 && styles.lastReportCard
                    ]}
                    onPress={() => handleReportPress(report)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.reportHeader}>
                      <View style={styles.reportTitleSection}>
                        <Text style={[styles.reportLocation, isDarkMode ? styles.darkText : styles.lightText]}>
                          {report.location}
                        </Text>
                        <Text style={[styles.reportDate, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                          {formatDate(report.date || report.created_at)}
                        </Text>
                      </View>
                      
                      <View style={[styles.severityBadge, { backgroundColor: getSeverityColor(report.severity_level) + '20' }]}>
                        <View style={[styles.severityDot, { backgroundColor: getSeverityColor(report.severity_level) }]} />
                        <Text style={[styles.severityText, { color: getSeverityColor(report.severity_level) }]}>
                          {report.severity_level}
                        </Text>
                      </View>
                    </View>

                    {/* Module-specific content */}
                    <View style={styles.moduleContent}>
                      {renderModuleReportContent(report)}
                    </View>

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
                        <View style={[
                          styles.statusBadge, 
                          { 
                            backgroundColor: getStatusColor(report.status) + '20' 
                          }
                        ]}>
                          <Text style={[
                            styles.statusText, 
                            { 
                              color: getStatusColor(report.status) 
                            }
                          ]}>
                            {report.status.charAt(0).toUpperCase() + report.status.slice(1)}
                          </Text>
                        </View>
                        
                        <Text style={[styles.responsiblePerson, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                          {getResponsiblePersonLabel(report)}: {getResponsiblePersonValue(report)}
                        </Text>
                      </View>

                      {report.image_url && (
                        <TouchableOpacity 
                          style={styles.imageIndicator}
                          onPress={() => handleImagePress(report.image_url)}
                        >
                          <Ionicons name="image" size={18} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                        </TouchableOpacity>
                      )}
                    </View>

                    <View style={styles.submittedInfo}>
                      <Text style={[styles.submittedText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                        Submitted by {report.user_name} • {formatDateTime(report.created_at)}
                      </Text>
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
                      {report.is_submit && (
                        <View style={styles.resubmitBadge}>
                          <Ionicons name="refresh" size={12} color="#F59E0B" />
                          <Text style={styles.resubmitBadgeText}>Marked for Resubmission</Text>
                        </View>
                      )}
                    </View>

                    {/* Action Buttons */}
                    <View style={styles.actionButtons}>
                      <TouchableOpacity 
                        style={[
                          styles.resolveButton,
                          (!areButtonsEnabled(report) || !report.is_verified) && styles.disabledButton
                        ]}
                        onPress={() => markAsResolved(report)}
                        disabled={!areButtonsEnabled(report) || !report.is_verified}
                      >
                        <Ionicons 
                          name="checkmark-circle" 
                          size={16} 
                          color={(areButtonsEnabled(report) && report.is_verified) ? "#10B981" : "#94A3B8"} 
                        />
                        <Text style={[
                          styles.resolveButtonText,
                          (!areButtonsEnabled(report) || !report.is_verified) && styles.disabledButtonText
                        ]}>
                          Mark Resolved
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity 
                        style={[
                          styles.resubmitButton,
                          (!areButtonsEnabled(report) || !report.is_verified) && styles.disabledButton
                        ]}
                        onPress={() => resubmitReport(report)}
                        disabled={!areButtonsEnabled(report) || !report.is_verified}
                      >
                        <Ionicons 
                          name="refresh" 
                          size={16} 
                          color={(areButtonsEnabled(report) && report.is_verified) ? "#3B82F6" : "#94A3B8"} 
                        />
                        <Text style={[
                          styles.resubmitButtonText,
                          (!areButtonsEnabled(report) || !report.is_verified) && styles.disabledButtonText
                        ]}>
                          Resubmit
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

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
  modalHeader: {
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
  placeholder: {
    width: 40,
  },
  resolvedReportsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: isDarkMode ? '#334155' : '#F1F5F9',
  },
  resolvedReportsButtonText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#10B981',
    marginLeft: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 20,
  },
  summaryCard: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: isDarkMode ? 0 : 0.1,
    shadowRadius: 4,
    elevation: isDarkMode ? 0 : 2,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  summaryStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: isDarkMode ? '#334155' : '#F1F5F9',
  },
  statItemActive: {
    backgroundColor: '#3B82F6',
    transform: [{ scale: 1.05 }],
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statNumberActive: {
    color: '#FFFFFF',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  statLabelActive: {
    color: '#FFFFFF',
  },
  modulesSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '500',
  },
  modulesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  moduleCard: {
    width: (width - 64) / 2,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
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
  moduleIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  moduleTitle: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 4,
  },
  moduleCategory: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 8,
  },
  reportCount: {
    marginTop: 4,
  },
  reportCountText: {
    fontSize: 11,
    fontWeight: '500',
  },
  recentSection: {
    marginBottom: 20,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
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
  reportDate: {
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
  // Module-specific content styles
  moduleContent: {
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  detailText: {
    fontSize: 13,
    marginLeft: 6,
    flex: 1,
  },
  labelText: {
    fontWeight: '600',
  },
  observationText: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  recommendedAction: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  workDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  discussionText: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  feedbackText: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  descriptionText: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
  discussionPoints: {
    marginBottom: 8,
  },
  discussionPoint: {
    fontSize: 13,
    lineHeight: 18,
    marginLeft: 8,
  },
  benefitsSection: {
    marginBottom: 8,
  },
  benefitItem: {
    fontSize: 13,
    lineHeight: 18,
    marginLeft: 8,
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
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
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
  resubmitBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#F59E0B20',
  },
  resubmitBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#F59E0B',
    marginLeft: 4,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  resolveButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#10B98120',
    borderWidth: 1,
    borderColor: '#10B981',
  },
  resubmitButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#3B82F620',
    borderWidth: 1,
    borderColor: '#3B82F6',
  },
  disabledButton: {
    opacity: 0.5,
    borderColor: isDarkMode ? '#475569' : '#E2E8F0',
  },
  resolveButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#10B981',
    marginLeft: 4,
  },
  resubmitButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B82F6',
    marginLeft: 4,
  },
  disabledButtonText: {
    color: isDarkMode ? '#94A3B8' : '#64748B',
  },
  submittedInfo: {
    borderTopWidth: 1,
    borderTopColor: isDarkMode ? '#334155' : '#F1F5F9',
    paddingTop: 8,
    marginTop: 8,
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
  // Filter Styles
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
});

export default ReportsPage;