import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
  KeyboardAvoidingView,
  StatusBar,
  SafeAreaView,
  Dimensions,
  ActivityIndicator,
  Modal
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

const SICMeeting = ({ navigation, route }) => {
  const { userData, isDarkMode: parentDarkMode = true } = route.params || {};

  const [formData, setFormData] = useState({
    date: new Date(),
    time: new Date(),
    location: '',
    siteInchargeName: '',
    discussionPoints: [''],
  });

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [errors, setErrors] = useState({});
  const [isDarkMode, setIsDarkMode] = useState(parentDarkMode);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (parentDarkMode !== undefined) {
      setIsDarkMode(parentDarkMode);
    }
  }, [parentDarkMode]);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.location.trim()) newErrors.location = 'Location is required';
    if (!formData.siteInchargeName.trim()) newErrors.siteInchargeName = 'Site Incharge name is required';
    
    // Validate that at least one discussion point is provided
    const hasDiscussionPoints = formData.discussionPoints.some(point => point.trim() !== '');
    if (!hasDiscussionPoints) newErrors.discussionPoints = 'At least one discussion point is required';
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleDateChange = (event, selectedDate) => {
    setShowDatePicker(false);
    if (selectedDate) setFormData({ ...formData, date: selectedDate });
  };

  const handleTimeChange = (event, selectedTime) => {
    setShowTimePicker(false);
    if (selectedTime) setFormData({ ...formData, time: selectedTime });
  };

  const handleInputChange = (field, value) => {
    setFormData({ ...formData, [field]: value });
    if (errors[field]) setErrors({ ...errors, [field]: '' });
  };

  const getCurrentLocation = async () => {
    try {
      setIsGettingLocation(true);
      
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Location permission is required to get current location.');
        return;
      }

      let location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      let geocode = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      });

      if (geocode.length > 0) {
        const address = geocode[0];
        const locationString = [
          address.name,
          address.street,
          address.district,
          address.city,
          address.region
        ].filter(Boolean).join(', ');
        
        handleInputChange('location', locationString || 'Current Location');
        Alert.alert('Success', 'Current location fetched successfully!');
      }
    } catch (error) {
      console.error('Error getting location:', error);
      Alert.alert('Error', 'Failed to get current location. Please try again or enter manually.');
    } finally {
      setIsGettingLocation(false);
    }
  };

  const addDiscussionPoint = () => {
    setFormData(prev => ({
      ...prev,
      discussionPoints: [...prev.discussionPoints, '']
    }));
  };

  const removeDiscussionPoint = (index) => {
    if (formData.discussionPoints.length > 1) {
      setFormData(prev => ({
        ...prev,
        discussionPoints: prev.discussionPoints.filter((_, i) => i !== index)
      }));
    }
  };

  const updateDiscussionPoint = (index, value) => {
    const newPoints = [...formData.discussionPoints];
    newPoints[index] = value;
    setFormData(prev => ({ ...prev, discussionPoints: newPoints }));
    if (errors.discussionPoints) setErrors({ ...errors, discussionPoints: '' });
  };

  const resetForm = () => {
    setFormData({
      date: new Date(),
      time: new Date(),
      location: '',
      siteInchargeName: '',
      discussionPoints: [''],
    });
    setErrors({});
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      Alert.alert('Validation Error', 'Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);

    try {
      const sicMeetingData = {
        user_id: userData?.id,
        emp_id: userData?.emp_id,
        user_name: userData?.name,
        date: formData.date.toISOString().split('T')[0],
        time: formData.time.toTimeString().split(' ')[0],
        location: formData.location,
        site_incharge_name: formData.siteInchargeName,
        discussion_points: formData.discussionPoints.filter(point => point.trim() !== ''),
        // status: 'submitted',
        created_at: new Date().toISOString(),
        module_type: 'SIC Meeting',
        is_resolved: false,
        is_sent: false,
        is_verified: false,
        is_submit: true,
      };

      console.log('Submitting SIC meeting:', sicMeetingData);

      const { data, error } = await supabase
        .from('sic_meetings')
        .insert([sicMeetingData])
        .select();

      if (error) {
        console.error('Error submitting SIC meeting:', error);
        Alert.alert('Error', `Failed to submit SIC meeting: ${error.message}`);
        return;
      }

      Alert.alert(
        'Success',
        'SIC Meeting report submitted successfully!',
        [
          {
            text: 'OK',
            onPress: () => {
              resetForm();
              navigation.navigate('HomeScreen', { 
                userData,
                isDarkMode,
                refresh: true 
              });
            },
          },
        ]
      );
    } catch (error) {
      console.error('Error in handleSubmit:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    Alert.alert(
      'Cancel Report',
      'Are you sure you want to cancel? All unsaved changes will be lost.',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes',
          style: 'destructive',
          onPress: () => {
            resetForm();
            navigation.goBack();
          },
        },
      ]
    );
  };

  const formatDate = (date) =>
    date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });

  const formatTime = (time) =>
    time.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true 
    });

  const styles = getStyles(isDarkMode);

  return (
    <SafeAreaView style={[styles.container, isDarkMode ? styles.darkContainer : styles.lightContainer]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      
      <KeyboardAvoidingView 
        style={{ flex: 1 }}
        behavior={isIOS ? 'padding' : 'height'}
        keyboardVerticalOffset={isIOS ? 90 : 0}
      >
        {/* Header */}
        <View style={[styles.header, isDarkMode ? styles.darkHeader : styles.lightHeader]}>
          <TouchableOpacity style={styles.backButton} onPress={handleCancel}>
            <Ionicons name="arrow-back" size={24} color={isDarkMode ? '#FFFFFF' : '#1E293B'} />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <Text style={[styles.screenTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              SIC Meeting
            </Text>
            <Text style={[styles.screenSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              Site Incharge Meeting Report
            </Text>
          </View>
          <View style={styles.placeholder} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Meeting Information Section */}
          <View style={[styles.section, isDarkMode ? styles.darkCard : styles.lightCard]}>
            <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Meeting Information
            </Text>
            
            <View style={styles.row}>
              <View style={[styles.formGroup, styles.halfWidth]}>
                <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Date</Text>
                <TouchableOpacity 
                  style={[styles.datePicker, isDarkMode ? styles.darkInput : styles.lightInput]} 
                  onPress={() => setShowDatePicker(true)}
                >
                  <Ionicons name="calendar-outline" size={20} color="#3B82F6" />
                  <Text style={[styles.dateText, isDarkMode ? styles.darkText : styles.lightText]}>
                    {formatDate(formData.date)}
                  </Text>
                  <Ionicons name="chevron-down" size={16} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                </TouchableOpacity>
              </View>

              <View style={[styles.formGroup, styles.halfWidth]}>
                <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Time</Text>
                <TouchableOpacity 
                  style={[styles.datePicker, isDarkMode ? styles.darkInput : styles.lightInput]} 
                  onPress={() => setShowTimePicker(true)}
                >
                  <Ionicons name="time-outline" size={20} color="#3B82F6" />
                  <Text style={[styles.dateText, isDarkMode ? styles.darkText : styles.lightText]}>
                    {formatTime(formData.time)}
                  </Text>
                  <Ionicons name="chevron-down" size={16} color={isDarkMode ? '#94A3B8' : '#64748B'} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Location Field */}
            <View style={styles.formGroup}>
              <View style={styles.locationHeader}>
                <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Location *</Text>
                <TouchableOpacity 
                  style={styles.locationButton}
                  onPress={getCurrentLocation}
                  disabled={isGettingLocation}
                >
                  <Ionicons 
                    name="location" 
                    size={16} 
                    color={isGettingLocation ? '#94A3B8' : '#3B82F6'} 
                  />
                  <Text style={[
                    styles.locationButtonText, 
                    { color: isGettingLocation ? '#94A3B8' : '#3B82F6' }
                  ]}>
                    {isGettingLocation ? 'Getting Location...' : 'Use Current'}
                  </Text>
                </TouchableOpacity>
              </View>
              <TextInput
                style={[
                  styles.textInput, 
                  isDarkMode ? styles.darkInput : styles.lightInput,
                  errors.location && styles.inputError,
                  { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                ]}
                placeholder="Enter meeting location or use current location"
                placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                value={formData.location}
                onChangeText={(text) => handleInputChange('location', text)}
              />
              {errors.location && <Text style={styles.errorText}>{errors.location}</Text>}
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Site Incharge Name *</Text>
              <TextInput
                style={[
                  styles.textInput, 
                  isDarkMode ? styles.darkInput : styles.lightInput,
                  errors.siteInchargeName && styles.inputError,
                  { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                ]}
                placeholder="Enter site incharge name"
                placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                value={formData.siteInchargeName}
                onChangeText={(text) => handleInputChange('siteInchargeName', text)}
              />
              {errors.siteInchargeName && <Text style={styles.errorText}>{errors.siteInchargeName}</Text>}
            </View>
          </View>

          {/* Discussion Points Section */}
          <View style={[styles.section, isDarkMode ? styles.darkCard : styles.lightCard]}>
            <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Discussion Points *
            </Text>
            <Text style={[styles.sectionSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              List the key points discussed in the meeting
            </Text>
            
            {formData.discussionPoints.map((point, index) => (
              <View key={index} style={styles.pointRow}>
                <View style={styles.pointNumber}>
                  <Text style={[styles.pointNumberText, isDarkMode ? styles.darkText : styles.lightText]}>
                    {index + 1}
                  </Text>
                </View>
                <TextInput
                  style={[
                    styles.textInput, 
                    styles.flex1, 
                    isDarkMode ? styles.darkInput : styles.lightInput,
                    errors.discussionPoints && styles.inputError,
                    { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                  ]}
                  placeholder={`Discussion point ${index + 1} *`}
                  placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                  value={point}
                  onChangeText={(text) => updateDiscussionPoint(index, text)}
                  multiline
                />
                {formData.discussionPoints.length > 1 && (
                  <TouchableOpacity 
                    style={styles.removePointButton}
                    onPress={() => removeDiscussionPoint(index)}
                  >
                    <Ionicons name="close-circle" size={24} color="#EF4444" />
                  </TouchableOpacity>
                )}
              </View>
            ))}
            
            <TouchableOpacity style={styles.addPointButton} onPress={addDiscussionPoint}>
              <Ionicons name="add-circle-outline" size={20} color="#3B82F6" />
              <Text style={[styles.addPointText, isDarkMode ? styles.darkText : styles.lightText]}>
                Add Another Point
              </Text>
            </TouchableOpacity>
            
            {errors.discussionPoints && <Text style={styles.errorText}>{errors.discussionPoints}</Text>}
          </View>

          <View style={styles.bottomSpacer} />
        </ScrollView>

        {/* Action Buttons */}
        <View style={[styles.actionBar, isDarkMode ? styles.darkNav : styles.lightNav]}>
          <TouchableOpacity 
            style={[styles.actionButton, styles.cancelButton]} 
            onPress={handleCancel}
            disabled={isSubmitting}
          >
            <Ionicons name="close" size={20} color={isDarkMode ? '#94A3B8' : '#64748B'} />
            <Text style={[styles.cancelButtonText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              Cancel
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.actionButton, styles.submitButton, isSubmitting && styles.submitButtonDisabled]} 
            onPress={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Ionicons name="checkmark" size={20} color="white" />
            )}
            <Text style={styles.submitButtonText}>
              {isSubmitting ? 'Submitting...' : 'Submit Report'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Date Picker */}
      {showDatePicker && (
        <DateTimePicker
          value={formData.date}
          mode="date"
          display={isIOS ? 'spinner' : 'default'}
          onChange={handleDateChange}
          maximumDate={new Date()}
        />
      )}

      {/* Time Picker */}
      {showTimePicker && (
        <DateTimePicker
          value={formData.time}
          mode="time"
          display={isIOS ? 'spinner' : 'default'}
          onChange={handleTimeChange}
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
    paddingTop: isIOS ? 60 : 40,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkHeader: {
    backgroundColor: '#1E293B',
  },
  lightHeader: {
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    position: 'absolute',
    left: 20,
    padding: 8,
  },
  headerContent: {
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 100,
  },
  section: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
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
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#3B82F6',
    marginBottom: 16,
  },
  sectionSubtitle: {
    fontSize: 14,
    marginBottom: 16,
  },
  formGroup: {
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfWidth: {
    width: '48%',
  },
  flex1: {
    flex: 1,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  locationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: isDarkMode ? '#334155' : '#F1F5F9',
  },
  locationButtonText: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  datePicker: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  darkInput: {
    backgroundColor: '#334155',
    borderColor: '#475569',
  },
  lightInput: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
  },
  dateText: {
    fontSize: 16,
    marginLeft: 12,
    flex: 1,
  },
  textInput: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    fontSize: 16,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  pointNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: isDarkMode ? '#334155' : '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 8,
  },
  pointNumberText: {
    fontSize: 14,
    fontWeight: '600',
  },
  removePointButton: {
    padding: 8,
    marginLeft: 12,
    marginTop: 8,
  },
  addPointButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: isDarkMode ? '#334155' : '#F1F5F9',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: isDarkMode ? '#475569' : '#E5E7EB',
    borderStyle: 'dashed',
    marginBottom: 16,
  },
  addPointText: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '600',
  },
  errorText: {
    color: '#EF4444',
    fontSize: 14,
    marginTop: 4,
  },
  inputError: {
    borderColor: '#EF4444',
  },
  actionBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 20,
    borderTopWidth: 1,
  },
  darkNav: {
    backgroundColor: '#1E293B',
    borderTopColor: '#334155',
  },
  lightNav: {
    backgroundColor: '#FFFFFF',
    borderTopColor: '#E2E8F0',
  },
  actionButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    marginHorizontal: 6,
    minHeight: 56,
  },
  cancelButton: {
    backgroundColor: isDarkMode ? '#334155' : '#F1F5F9',
    borderWidth: 1,
    borderColor: isDarkMode ? '#475569' : '#D1D5DB',
  },
  submitButton: {
    backgroundColor: '#3B82F6',
  },
  submitButtonDisabled: {
    backgroundColor: '#9CA3AF',
    opacity: 0.7,
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
    marginLeft: 8,
  },
  bottomSpacer: {
    height: 20,
  },
});

export default SICMeeting;