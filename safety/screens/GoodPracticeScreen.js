import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Alert,
  ActivityIndicator,
  TextInput,
  Modal,
  Image,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';

const isIOS = Platform.OS === 'ios';

const GoodPracticeScreen = ({ navigation, route }) => {
  const { userData, isDarkMode: parentDarkMode = true } = route.params || {};
  
  const [formData, setFormData] = useState({
    date: new Date(),
    location: '',
    category: 'general',
    practiceTitle: '',
    description: '',
    observedPerson: '',
    department: '',
    impactLevel: 'medium',
    benefits: [''],
    image: null,
  });

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [recentPractices, setRecentPractices] = useState([]);
  const [isDarkMode, setIsDarkMode] = useState(parentDarkMode);
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  useEffect(() => {
    if (parentDarkMode !== undefined) {
      setIsDarkMode(parentDarkMode);
    }
  }, [parentDarkMode]);

  useEffect(() => {
    fetchRecentPractices();
  }, []);

  const categories = [
    { value: 'general', label: 'General Safety', icon: 'shield-check', color: '#3B82F6' },
    { value: 'environmental', label: 'Environmental', icon: 'leaf', color: '#10B981' },
    { value: 'emergency', label: 'Emergency', icon: 'alert-circle', color: '#EF4444' },
    { value: 'ppe', label: 'PPE Usage', icon: 'hard-hat', color: '#F59E0B' },
    { value: 'tool', label: 'Tool Safety', icon: 'hammer', color: '#8B5CF6' },
    { value: 'housekeeping', label: 'Housekeeping', icon: 'broom', color: '#06B6D4' },
  ];

  const impactLevels = [
    { value: 'low', label: 'Low Impact', color: '#10B981' },
    { value: 'medium', label: 'Medium Impact', color: '#F59E0B' },
    { value: 'high', label: 'High Impact', color: '#EF4444' },
  ];

  const fetchRecentPractices = async () => {
    try {
      const { data, error } = await supabase
        .from('good_practices')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);

      if (error) throw error;
      setRecentPractices(data || []);
    } catch (error) {
      console.error('Error fetching recent practices:', error);
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.location.trim()) newErrors.location = 'Location is required';
    if (!formData.practiceTitle.trim()) newErrors.practiceTitle = 'Practice title is required';
    if (!formData.description.trim()) newErrors.description = 'Description is required';
    if (formData.benefits.some(benefit => !benefit.trim())) newErrors.benefits = 'All benefits must be filled';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field, value) => {
    setFormData({ ...formData, [field]: value });
    if (errors[field]) setErrors({ ...errors, [field]: '' });
  };

  const handleDateChange = (event, selectedDate) => {
    setShowDatePicker(false);
    if (selectedDate) setFormData({ ...formData, date: selectedDate });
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

  const addBenefit = () => {
    setFormData({
      ...formData,
      benefits: [...formData.benefits, '']
    });
  };

  const removeBenefit = (index) => {
    const newBenefits = formData.benefits.filter((_, i) => i !== index);
    setFormData({ ...formData, benefits: newBenefits });
  };

  const updateBenefit = (index, value) => {
    const newBenefits = [...formData.benefits];
    newBenefits[index] = value;
    setFormData({ ...formData, benefits: newBenefits });
  };

  const handleImagePick = async () => {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (!permissionResult.granted) {
        Alert.alert('Permission required', 'Gallery permission is needed!');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setFormData({ ...formData, image: result.assets[0] });
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
  };

  const removeImage = () => {
    setFormData({ ...formData, image: null });
  };

  const uploadImageToStorage = async (imageUri) => {
    try {
      if (!imageUri) return null;

      const timestamp = new Date().getTime();
      const fileName = `${userData?.emp_id}_good_practice_${timestamp}.jpg`.replace(/[^a-zA-Z0-9._-]/g, '_');

      const formData = new FormData();
      formData.append('file', {
        uri: imageUri,
        type: 'image/jpeg',
        name: fileName,
      });

      const { data, error } = await supabase.storage
        .from('good-practices')
        .upload(fileName, formData, {
          contentType: 'image/jpeg',
          cacheControl: '3600',
          upsert: false,
        });

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from('good-practices')
        .getPublicUrl(fileName);

      return urlData.publicUrl;
    } catch (error) {
      console.error('Upload failed:', error);
      throw new Error(`Image upload failed: ${error.message}`);
    }
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      Alert.alert('Validation Error', 'Please fill in all required fields');
      return;
    }

    setLoading(true);

    try {
      let imageUrl = null;

      // Upload image if exists
      if (formData.image && formData.image.uri) {
        try {
          imageUrl = await uploadImageToStorage(formData.image.uri);
        } catch (error) {
          console.error('Failed to upload image:', error);
          Alert.alert(
            'Image Upload Warning', 
            'Practice will be submitted without image.',
            [{ text: 'Continue Anyway' }]
          );
        }
      }

      // Prepare data for Supabase with all required fields for Reports page
      const practiceData = {
        user_id: userData?.id,
        emp_id: userData?.emp_id,
        user_name: userData?.name,
        date: formData.date.toISOString().split('T')[0],
        location: formData.location,
        category: formData.category,
        practice_title: formData.practiceTitle,
        description: formData.description,
        observed_person: formData.observedPerson,
        department: formData.department,
        impact_level: formData.impactLevel,
        benefits: formData.benefits.filter(benefit => benefit.trim()),
        image_url: imageUrl,
        module_type: 'Good Practice',
        status: 'submitted',
        severity_level: formData.impactLevel === 'high' ? 'High' : 
                      formData.impactLevel === 'medium' ? 'Medium' : 'Low',
        observation: formData.description,
        recommended_action: `Practice: ${formData.practiceTitle}. Benefits: ${formData.benefits.filter(benefit => benefit.trim()).join(', ')}`,
        responsible_person: formData.observedPerson || 'Not specified',
        created_at: new Date().toISOString(),
        is_resolved: false,
        is_sent: false,
        is_verified: false,
        is_submit: true,
      };

      const { data, error } = await supabase
        .from('good_practices')
        .insert([practiceData])
        .select();

      if (error) {
        console.error('Error submitting good practice:', error);
        Alert.alert('Error', `Failed to submit good practice: ${error.message}`);
        return;
      }

      setShowSubmitModal(true);
      resetForm();
      fetchRecentPractices();

    } catch (error) {
      console.error('Error in handleSubmit:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      date: new Date(),
      location: '',
      category: 'general',
      practiceTitle: '',
      description: '',
      observedPerson: '',
      department: '',
      impactLevel: 'medium',
      benefits: [''],
      image: null,
    });
    setErrors({});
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
              Good Practice
            </Text>
            <Text style={[styles.screenSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              Report Safety Best Practices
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
          {/* Basic Information Section */}
          <View style={[styles.section, isDarkMode ? styles.darkCard : styles.lightCard]}>
            <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Practice Details
            </Text>
            
            {/* Date Field */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Date</Text>
              <TouchableOpacity 
                style={[styles.datePicker, isDarkMode ? styles.darkInput : styles.lightInput]} 
                onPress={() => setShowDatePicker(true)}
              >
                <Ionicons name="calendar-outline" size={20} color="#10B981" />
                <Text style={[styles.dateText, isDarkMode ? styles.darkText : styles.lightText]}>
                  {formatDate(formData.date)}
                </Text>
                <Ionicons name="chevron-down" size={16} color={isDarkMode ? '#94A3B8' : '#64748B'} />
              </TouchableOpacity>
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
                    color={isGettingLocation ? '#94A3B8' : '#10B981'} 
                  />
                  <Text style={[
                    styles.locationButtonText, 
                    { color: isGettingLocation ? '#94A3B8' : '#10B981' }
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
                placeholder="Enter location where practice was observed"
                placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                value={formData.location}
                onChangeText={(text) => handleInputChange('location', text)}
              />
              {errors.location && <Text style={styles.errorText}>{errors.location}</Text>}
            </View>

            {/* Category */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Category</Text>
              <View style={styles.categoriesGrid}>
                {categories.map((category) => (
                  <TouchableOpacity
                    key={category.value}
                    style={[
                      styles.categoryCard,
                      isDarkMode ? styles.darkCategoryCard : styles.lightCategoryCard,
                      formData.category === category.value && { borderColor: category.color }
                    ]}
                    onPress={() => handleInputChange('category', category.value)}
                  >
                    <MaterialCommunityIcons 
                      name={category.icon} 
                      size={20} 
                      color={formData.category === category.value ? category.color : (isDarkMode ? '#94A3B8' : '#64748B')} 
                    />
                    <Text style={[
                      styles.categoryText,
                      isDarkMode ? styles.darkText : styles.lightText,
                      formData.category === category.value && { color: category.color, fontWeight: '600' }
                    ]}>
                      {category.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          {/* Practice Description Section */}
          <View style={[styles.section, isDarkMode ? styles.darkCard : styles.lightCard]}>
            <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Practice Information
            </Text>
            
            {/* Practice Title */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Practice Title *</Text>
              <TextInput
                style={[
                  styles.textInput, 
                  isDarkMode ? styles.darkInput : styles.lightInput,
                  errors.practiceTitle && styles.inputError,
                  { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                ]}
                placeholder="Enter a descriptive title for the practice"
                placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                value={formData.practiceTitle}
                onChangeText={(text) => handleInputChange('practiceTitle', text)}
              />
              {errors.practiceTitle && <Text style={styles.errorText}>{errors.practiceTitle}</Text>}
            </View>

            {/* Description */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Description *</Text>
              <TextInput
                style={[
                  styles.textArea, 
                  isDarkMode ? styles.darkInput : styles.lightInput,
                  errors.description && styles.inputError,
                  { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                ]}
                placeholder="Describe the good practice in detail..."
                placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                value={formData.description}
                onChangeText={(text) => handleInputChange('description', text)}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
              {errors.description && <Text style={styles.errorText}>{errors.description}</Text>}
            </View>

            {/* Observed Person & Department */}
            <View style={styles.row}>
              <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Observed Person</Text>
                <TextInput
                  style={[
                    styles.textInput, 
                    isDarkMode ? styles.darkInput : styles.lightInput,
                    { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                  ]}
                  placeholder="Person demonstrating practice"
                  placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                  value={formData.observedPerson}
                  onChangeText={(text) => handleInputChange('observedPerson', text)}
                />
              </View>
              <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Department</Text>
                <TextInput
                  style={[
                    styles.textInput, 
                    isDarkMode ? styles.darkInput : styles.lightInput,
                    { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                  ]}
                  placeholder="Department/Team"
                  placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                  value={formData.department}
                  onChangeText={(text) => handleInputChange('department', text)}
                />
              </View>
            </View>
          </View>

          {/* Benefits Section */}
          <View style={[styles.section, isDarkMode ? styles.darkCard : styles.lightCard]}>
            <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Benefits & Impact
            </Text>
            
            {/* Impact Level */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Impact Level</Text>
              <View style={styles.impactButtons}>
                {impactLevels.map((level) => (
                  <TouchableOpacity
                    key={level.value}
                    style={[
                      styles.impactButton,
                      isDarkMode ? styles.darkImpactButton : styles.lightImpactButton,
                      formData.impactLevel === level.value && { borderColor: level.color }
                    ]}
                    onPress={() => handleInputChange('impactLevel', level.value)}
                  >
                    <View style={[styles.impactDot, { backgroundColor: level.color }]} />
                    <Text style={[
                      styles.impactText,
                      isDarkMode ? styles.darkText : styles.lightText,
                      formData.impactLevel === level.value && { color: level.color, fontWeight: '600' }
                    ]}>
                      {level.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Benefits */}
            <View style={styles.formGroup}>
              <View style={styles.benefitsHeader}>
                <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>
                  Key Benefits *
                </Text>
                <TouchableOpacity style={styles.addButton} onPress={addBenefit}>
                  <Ionicons name="add-circle" size={20} color="#10B981" />
                  <Text style={styles.addButtonText}>Add Benefit</Text>
                </TouchableOpacity>
              </View>
              
              {formData.benefits.map((benefit, index) => (
                <View key={index} style={styles.benefitItem}>
                  <TextInput
                    style={[
                      styles.textInput, 
                      isDarkMode ? styles.darkInput : styles.lightInput,
                      { color: isDarkMode ? '#FFFFFF' : '#1E293B', flex: 1 }
                    ]}
                    placeholder={`Benefit ${index + 1}`}
                    placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                    value={benefit}
                    onChangeText={(text) => updateBenefit(index, text)}
                  />
                  {formData.benefits.length > 1 && (
                    <TouchableOpacity 
                      style={styles.removeButton}
                      onPress={() => removeBenefit(index)}
                    >
                      <Ionicons name="close-circle" size={20} color="#EF4444" />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
              {errors.benefits && <Text style={styles.errorText}>{errors.benefits}</Text>}
            </View>
          </View>

          {/* Media Section */}
          <View style={[styles.section, isDarkMode ? styles.darkCard : styles.lightCard]}>
            <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Supporting Evidence
            </Text>
            
            <View style={styles.formGroup}>
              <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Practice Image</Text>
              <View style={[styles.imageSection, isDarkMode ? styles.darkInput : styles.lightInput]}>
                {formData.image ? (
                  <View style={styles.imagePreviewContainer}>
                    <Image 
                      source={{ uri: formData.image.uri }} 
                      style={styles.previewImage} 
                      resizeMode="cover"
                    />
                    <TouchableOpacity style={styles.removeImageBtn} onPress={removeImage}>
                      <Ionicons name="trash-outline" size={20} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={styles.imageButton} 
                    onPress={handleImagePick}
                  >
                    <View style={[styles.imageButtonIcon, isDarkMode ? styles.darkImageButton : styles.lightImageButton]}>
                      <Ionicons name="camera" size={32} color="#10B981" />
                    </View>
                    <Text style={[styles.imageButtonText, isDarkMode ? styles.darkText : styles.lightText]}>
                      Add Practice Photo
                    </Text>
                    <Text style={[styles.imageButtonSubtext, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                      Show the good practice in action
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>

          {/* Recent Practices */}
          {recentPractices.length > 0 && (
            <View style={[styles.section, isDarkMode ? styles.darkCard : styles.lightCard]}>
              <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                Recent Submissions
              </Text>
              {recentPractices.map((practice, index) => (
                <View key={practice.id} style={styles.recentPractice}>
                  <View style={styles.recentPracticeHeader}>
                    <Text style={[styles.recentTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                      {practice.practice_title}
                    </Text>
                    <Text style={[styles.recentCategory, { color: categories.find(c => c.value === practice.category)?.color || '#6B7280' }]}>
                      {practice.category}
                    </Text>
                  </View>
                  <Text style={[styles.recentDescription, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                    {practice.description.length > 100 ? practice.description.substring(0, 100) + '...' : practice.description}
                  </Text>
                  <Text style={[styles.recentDate, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                    {new Date(practice.created_at).toLocaleDateString()}
                  </Text>
                </View>
              ))}
            </View>
          )}

          <View style={styles.bottomSpacer} />
        </ScrollView>

        {/* Action Buttons */}
        <View style={[styles.actionBar, isDarkMode ? styles.darkNav : styles.lightNav]}>
          <TouchableOpacity 
            style={[styles.actionButton, styles.cancelButton]} 
            onPress={handleCancel}
            disabled={loading}
          >
            <Ionicons name="close" size={20} color={isDarkMode ? '#94A3B8' : '#64748B'} />
            <Text style={[styles.cancelButtonText, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              Cancel
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.actionButton, styles.submitButton, loading && styles.submitButtonDisabled]} 
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Ionicons name="checkmark" size={20} color="white" />
            )}
            <Text style={styles.submitButtonText}>
              {loading ? 'Submitting...' : 'Submit Practice'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* DateTime Picker */}
      {showDatePicker && (
        <DateTimePicker
          value={formData.date}
          mode="date"
          display={isIOS ? 'spinner' : 'default'}
          onChange={handleDateChange}
          maximumDate={new Date()}
        />
      )}

      {/* Success Modal */}
      <Modal
        visible={showSubmitModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSubmitModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, isDarkMode ? styles.darkCard : styles.lightCard]}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark-circle" size={64} color="#10B981" />
            </View>
            <Text style={[styles.modalTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Practice Submitted!
            </Text>
            <Text style={[styles.modalSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              Thank you for sharing this safety best practice. Your contribution helps create a safer workplace for everyone.
            </Text>
            <TouchableOpacity 
              style={styles.modalButton}
              onPress={() => {
                setShowSubmitModal(false);
                navigation.navigate('HomeScreen', { 
                  userData,
                  isDarkMode,
                  refresh: true 
                });
              }}
            >
              <Text style={styles.modalButtonText}>Continue</Text>
            </TouchableOpacity>
          </View>
        </View>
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
    color: '#10B981',
    marginBottom: 16,
  },
  formGroup: {
    marginBottom: 20,
  },
  row: {
    flexDirection: 'row',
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
  textArea: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    minHeight: 120,
    textAlignVertical: 'top',
    fontSize: 16,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryCard: {
    flex: 1,
    minWidth: '30%',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  darkCategoryCard: {
    backgroundColor: '#334155',
  },
  lightCategoryCard: {
    backgroundColor: '#F1F5F9',
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
    textAlign: 'center',
  },
  impactButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  impactButton: {
    flex: 1,
    borderRadius: 12,
    padding: 12,
    borderWidth: 2,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkImpactButton: {
    backgroundColor: '#334155',
  },
  lightImpactButton: {
    backgroundColor: '#F1F5F9',
  },
  impactDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  impactText: {
    fontSize: 12,
    fontWeight: '500',
  },
  benefitsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
  },
  addButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#10B981',
    marginLeft: 4,
  },
  benefitItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  removeButton: {
    padding: 8,
    marginLeft: 8,
  },
  imageSection: {
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
  },
  imageButton: {
    alignItems: 'center',
    padding: 32,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    borderStyle: 'dashed',
  },
  imageButtonIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  darkImageButton: {
    backgroundColor: '#334155',
  },
  lightImageButton: {
    backgroundColor: '#F1F5F9',
  },
  imageButtonText: {
    marginTop: 8,
    fontWeight: '600',
    fontSize: 16,
  },
  imageButtonSubtext: {
    marginTop: 4,
    fontSize: 14,
    textAlign: 'center',
  },
  imagePreviewContainer: {
    position: 'relative',
    alignItems: 'center',
  },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
  },
  removeImageBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'white',
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  recentPractice: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: isDarkMode ? '#334155' : '#F1F5F9',
    marginBottom: 12,
  },
  recentPracticeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  recentTitle: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  recentCategory: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  recentDescription: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 8,
  },
  recentDate: {
    fontSize: 11,
    fontWeight: '500',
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
    backgroundColor: '#10B981',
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  successIcon: {
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
  },
  modalSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  modalButton: {
    backgroundColor: '#10B981',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default GoodPracticeScreen;