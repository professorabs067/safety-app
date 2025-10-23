import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { supabase } from '../lib/supabase';

const DetailsScreen = ({ navigation, route }) => {
  const { userData } = route.params || {};
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [existingData, setExistingData] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    projectCode: '',
    projectName: '',
    safetyOfficerName: '',
    safetyOfficerEmail: '',
    safetyOfficerMobile: '',
    emergencyContact1Name: '',
    emergencyContact1Mobile: '',
    emergencyContact2Name: '',
    emergencyContact2Mobile: '',
  });

  // Check if user already submitted details
  useEffect(() => {
    checkExistingDetails();
  }, []);

  // Add cleanMobile function
  const cleanMobile = (mobile) => {
    return mobile.replace(/\D/g, '');
  };

  const checkExistingDetails = async () => {
    if (!userData?.auth_id) return;

    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('employee_details')
        .select('*')
        .eq('auth_id', userData.auth_id)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows
        console.error('Error checking existing details:', error);
        return;
      }

      if (data) {
        setExistingData(data);
        // Pre-fill form with existing data
        setFormData({
          projectCode: data.project_code || '',
          projectName: data.project_name || '',
          safetyOfficerName: data.safety_officer_name || '',
          safetyOfficerEmail: data.safety_officer_email || '',
          safetyOfficerMobile: data.safety_officer_mobile || '',
          emergencyContact1Name: data.emergency_contact_1_name || '',
          emergencyContact1Mobile: data.emergency_contact_1_mobile || '',
          emergencyContact2Name: data.emergency_contact_2_name || '',
          emergencyContact2Mobile: data.emergency_contact_2_mobile || '',
        });
      }
    } catch (error) {
      console.error('Error in checkExistingDetails:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const validateForm = () => {
    const requiredFields = [
      'projectCode', 'projectName', 'safetyOfficerName', 
      'safetyOfficerEmail', 'safetyOfficerMobile',
      'emergencyContact1Name', 'emergencyContact1Mobile',
      'emergencyContact2Name', 'emergencyContact2Mobile'
    ];

    for (const field of requiredFields) {
      if (!formData[field]?.trim()) {
        Alert.alert('Error', 'Please fill in all required fields');
        return false;
      }
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.safetyOfficerEmail)) {
      Alert.alert('Error', 'Please enter a valid email address');
      return false;
    }

    // Validate mobile numbers (10 digits)
    const mobileRegex = /^\d{10}$/;
    if (!mobileRegex.test(cleanMobile(formData.safetyOfficerMobile))) {
      Alert.alert('Error', 'Please enter a valid 10-digit mobile number for Safety Officer');
      return false;
    }
    if (!mobileRegex.test(cleanMobile(formData.emergencyContact1Mobile))) {
      Alert.alert('Error', 'Please enter a valid 10-digit mobile number for Emergency Contact 1');
      return false;
    }
    if (!mobileRegex.test(cleanMobile(formData.emergencyContact2Mobile))) {
      Alert.alert('Error', 'Please enter a valid 10-digit mobile number for Emergency Contact 2');
      return false;
    }

    return true;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setSaving(true);
    try {
      // Use the userData passed from previous screens (most reliable)
      const userId = userData?.auth_id;
      
      if (!userId) {
        console.error('No user ID available');
        Alert.alert('Error', 'User session not found. Please login again.');
        navigation.replace('AuthScreen');
        return;
      }

      console.log('Using user ID for details:', userId);
      
      const detailsData = {
        auth_id: userId,
        emp_id: userData.emp_id,
        project_code: formData.projectCode.trim(),
        project_name: formData.projectName.trim(),
        safety_officer_name: formData.safetyOfficerName.trim(),
        safety_officer_email: formData.safetyOfficerEmail.trim().toLowerCase(),
        safety_officer_mobile: cleanMobile(formData.safetyOfficerMobile),
        emergency_contact_1_name: formData.emergencyContact1Name.trim(),
        emergency_contact_1_mobile: cleanMobile(formData.emergencyContact1Mobile),
        emergency_contact_2_name: formData.emergencyContact2Name.trim(),
        emergency_contact_2_mobile: cleanMobile(formData.emergencyContact2Mobile),
        detailscreen_submit: true,
        submitted_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      let result;

      // Use Promise.all for parallel database operations for faster performance
      const [employeeDetailsResult, registeredUpdateResult] = await Promise.all([
        // Employee details operation
        (async () => {
          if (existingData) {
            const { data, error } = await supabase
              .from('employee_details')
              .update(detailsData)
              .eq('auth_id', userId)
              .select();
            if (error) throw error;
            return data;
          } else {
            const { data, error } = await supabase
              .from('employee_details')
              .insert([detailsData])
              .select();
            if (error) throw error;
            return data;
          }
        })(),
        
        // Registered table update
        (async () => {
          const { data, error } = await supabase
            .from('registered')
            .update({ 
              detailscreen_submit: true,
              updated_at: new Date().toISOString()
            })
            .eq('auth_id', userId)
            .select();
          if (error) {
            console.error('Error updating registered table:', error);
            return null;
          }
          return data;
        })()
      ]);

      result = employeeDetailsResult;

      Alert.alert(
        'Success', 
        existingData ? 'Details updated successfully!' : 'Details saved successfully!',
        [
          {
            text: 'Continue to Home',
            onPress: () => {
              navigation.replace('HomeScreen', { 
                userData: { 
                  ...userData, 
                  detailscreen_submit: true,
                  auth_id: userId 
                } 
              });
            }
          }
        ]
      );

    } catch (error) {
      console.error('Error saving details:', error);
      
      // Check if it's an RLS policy error
      if (error.message?.includes('row-level security') || error.code === '42501') {
        Alert.alert(
          'Permission Error', 
          'Unable to save details due to security policies. Please contact administrator.'
        );
      } else {
        Alert.alert('Error', 'Failed to save details. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    navigation.goBack();
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Loading your details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 20}
      >
        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Minimal Header */}
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <TouchableOpacity 
                style={styles.backButton}
                onPress={() => navigation.goBack()}
                disabled={saving}
              >
                <Text style={styles.backButtonText}>←</Text>
              </TouchableOpacity>
              <View style={styles.logoContainer}>
                <View style={styles.logoCircle}>
                  <Text style={styles.logoIcon}>⚡</Text>
                </View>
                <Text style={styles.appName}>SafetyPro</Text>
              </View>
              <View style={styles.placeholder} />
            </View>
            <Text style={styles.tagline}>Employee Identity & Details</Text>
            {userData?.name && (
              <Text style={styles.userName}>Welcome, {userData.name}</Text>
            )}
          </View>

          {/* Main Content Card */}
          <View style={styles.mainCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Employee Safety ID</Text>
              <Text style={styles.cardSubtitle}>Construction Site Access Card</Text>
              {existingData && (
                <Text style={styles.existingDataNote}>
                  ✓ You have already submitted details. You can update them below.
                </Text>
              )}
            </View>

            {/* Project Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>PROJECT DETAILS</Text>
                <View style={styles.sectionLine} />
              </View>
              
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Project Code *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter project code (e.g., MEIL-CON-2025)"
                  placeholderTextColor="#9CA3AF"
                  value={formData.projectCode}
                  onChangeText={(value) => handleInputChange('projectCode', value)}
                  editable={!saving}
                  returnKeyType="next"
                  blurOnSubmit={false}
                />
              </View>
              
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Project Name *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter project name"
                  placeholderTextColor="#9CA3AF"
                  value={formData.projectName}
                  onChangeText={(value) => handleInputChange('projectName', value)}
                  editable={!saving}
                  multiline
                  numberOfLines={2}
                  returnKeyType="next"
                  blurOnSubmit={false}
                />
              </View>
            </View>

            {/* Safety Officer Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>SAFETY OFFICER</Text>
                <View style={styles.sectionLine} />
              </View>
              
              <View style={styles.fieldContainer}>
                <Text style={styles.fieldLabel}>Name *</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter safety officer name"
                  placeholderTextColor="#9CA3AF"
                  value={formData.safetyOfficerName}
                  onChangeText={(value) => handleInputChange('safetyOfficerName', value)}
                  editable={!saving}
                  returnKeyType="next"
                  blurOnSubmit={false}
                />
              </View>
              
              <View style={styles.fieldRow}>
                <View style={[styles.fieldContainer, styles.flex1]}>
                  <Text style={styles.fieldLabel}>Email ID *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="officer@meil.com"
                    placeholderTextColor="#9CA3AF"
                    value={formData.safetyOfficerEmail}
                    onChangeText={(value) => handleInputChange('safetyOfficerEmail', value)}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    editable={!saving}
                    returnKeyType="next"
                    blurOnSubmit={false}
                  />
                </View>
                
                <View style={[styles.fieldContainer, styles.flex1]}>
                  <Text style={styles.fieldLabel}>Mobile *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="9876543210"
                    placeholderTextColor="#9CA3AF"
                    value={formData.safetyOfficerMobile}
                    onChangeText={(value) => handleInputChange('safetyOfficerMobile', value)}
                    keyboardType="phone-pad"
                    maxLength={10}
                    editable={!saving}
                    returnKeyType="next"
                    blurOnSubmit={false}
                  />
                </View>
              </View>
            </View>

            {/* Emergency Contact Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>EMERGENCY CONTACTS</Text>
                <View style={styles.sectionLine} />
              </View>
              
              {/* Emergency Contact 1 */}
              <View style={styles.emergencyContact}>
                <View style={styles.contactBadge}>
                  <Text style={styles.contactBadgeText}>1</Text>
                </View>
                <View style={styles.contactDetails}>
                  <View style={styles.fieldContainer}>
                    <Text style={styles.fieldLabel}>Person Name *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Enter contact person name"
                      placeholderTextColor="#9CA3AF"
                      value={formData.emergencyContact1Name}
                      onChangeText={(value) => handleInputChange('emergencyContact1Name', value)}
                      editable={!saving}
                      returnKeyType="next"
                      blurOnSubmit={false}
                    />
                  </View>
                  <View style={styles.fieldContainer}>
                    <Text style={styles.fieldLabel}>Mobile Number *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="9876543210"
                      placeholderTextColor="#9CA3AF"
                      value={formData.emergencyContact1Mobile}
                      onChangeText={(value) => handleInputChange('emergencyContact1Mobile', value)}
                      keyboardType="phone-pad"
                      maxLength={10}
                      editable={!saving}
                      returnKeyType="next"
                      blurOnSubmit={false}
                    />
                  </View>
                </View>
              </View>

              {/* Emergency Contact 2 */}
              <View style={styles.emergencyContact}>
                <View style={styles.contactBadge}>
                  <Text style={styles.contactBadgeText}>2</Text>
                </View>
                <View style={styles.contactDetails}>
                  <View style={styles.fieldContainer}>
                    <Text style={styles.fieldLabel}>Person Name *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="Enter contact person name"
                      placeholderTextColor="#9CA3AF"
                      value={formData.emergencyContact2Name}
                      onChangeText={(value) => handleInputChange('emergencyContact2Name', value)}
                      editable={!saving}
                      returnKeyType="next"
                      blurOnSubmit={false}
                    />
                  </View>
                  <View style={styles.fieldContainer}>
                    <Text style={styles.fieldLabel}>Mobile Number *</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="9876543210"
                      placeholderTextColor="#9CA3AF"
                      value={formData.emergencyContact2Mobile}
                      onChangeText={(value) => handleInputChange('emergencyContact2Mobile', value)}
                      keyboardType="phone-pad"
                      maxLength={10}
                      editable={!saving}
                      returnKeyType="done"
                    />
                  </View>
                </View>
              </View>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionButtons}>
              <TouchableOpacity 
                style={[styles.button, styles.cancelButton]}
                onPress={handleCancel}
                disabled={saving}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.button, styles.saveButton, saving && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <View style={styles.buttonLoadingContainer}>
                    <ActivityIndicator color="#FFFFFF" size="small" />
                    <Text style={styles.buttonLoadingText}>Saving...</Text>
                  </View>
                ) : (
                  <Text style={styles.saveButtonText}>
                    {existingData ? 'Update Details' : 'Save Details'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Minimal Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              © 2025 MEIL Construction • Building Safety
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#64748B',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 16,
  },
  backButton: {
    padding: 8,
  },
  backButtonText: {
    color: '#3B82F6',
    fontSize: 24,
    fontWeight: 'bold',
  },
  logoContainer: {
    alignItems: 'center',
  },
  logoCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  logoIcon: {
    fontSize: 20,
    color: '#FFFFFF',
  },
  appName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
    letterSpacing: -0.5,
  },
  placeholder: {
    width: 40,
  },
  tagline: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '400',
    marginBottom: 4,
  },
  userName: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '600',
  },
  mainCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    marginBottom: 20,
  },
  cardHeader: {
    marginBottom: 32,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
    marginBottom: 8,
  },
  cardSubtitle: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '400',
    marginBottom: 8,
  },
  existingDataNote: {
    fontSize: 13,
    color: '#10B981',
    textAlign: 'center',
    fontWeight: '500',
    fontStyle: 'italic',
  },
  section: {
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3B82F6',
    letterSpacing: 0.5,
    marginRight: 12,
  },
  sectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  fieldRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  fieldContainer: {
    marginBottom: 16,
  },
  flex1: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
    letterSpacing: -0.2,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    color: '#1E293B',
    fontSize: 15,
    fontWeight: '500',
    minHeight: 48,
  },
  emergencyContact: {
    flexDirection: 'row',
    marginBottom: 24,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  contactBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    marginTop: 4,
  },
  contactBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  contactDetails: {
    flex: 1,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
    marginTop: 8,
  },
  button: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
  },
  saveButton: {
    backgroundColor: '#3B82F6',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveButtonDisabled: {
    backgroundColor: '#93C5FD',
    shadowOpacity: 0,
  },
  cancelButtonText: {
    color: '#374151',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLoadingText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  footer: {
    marginTop: 32,
    alignItems: 'center',
  },
  footerText: {
    color: '#94A3B8',
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '400',
  },
});

export default DetailsScreen;