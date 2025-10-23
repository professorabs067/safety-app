import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  SafeAreaView,
  TextInput,
  Alert,
  Image,
  Modal,
  Platform,
  Dimensions,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

const DailyTrainingTalk = ({ navigation, route }) => {
  const { userData, isDarkMode: parentDarkMode = true } = route.params || {};

  const [formData, setFormData] = useState({
    date: new Date(),
    location: '',
    contractorName: '',
    personsAttended: '',
    duration: '',
    image: null,
    feedback: '',
    topics: [''],
    supervisorName: '',
  });

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showImagePreview, setShowImagePreview] = useState(false);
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
    if (!formData.contractorName.trim()) newErrors.contractorName = 'Contractor name is required';
    if (!formData.personsAttended.trim() || isNaN(formData.personsAttended) || parseInt(formData.personsAttended) <= 0) 
      newErrors.personsAttended = 'Valid number of persons is required';
    if (!formData.duration.trim() || isNaN(formData.duration) || parseInt(formData.duration) <= 0) 
      newErrors.duration = 'Valid duration is required';
    if (!formData.feedback.trim()) newErrors.feedback = 'Feedback is required';
    if (!formData.supervisorName.trim()) newErrors.supervisorName = 'Supervisor name is required';
    
    // Validate that at least one topic is provided
    const hasTopics = formData.topics.some(topic => topic.trim() !== '');
    if (!hasTopics) newErrors.topics = 'At least one topic is required';
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (field, value) => {
    setFormData({ ...formData, [field]: value });
    if (errors[field]) setErrors({ ...errors, [field]: '' });
  };

  const handleDateChange = (event, selectedDate) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setFormData({ ...formData, date: selectedDate });
    }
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

  const addTopic = () => {
    setFormData(prev => ({
      ...prev,
      topics: [...prev.topics, '']
    }));
  };

  const removeTopic = (index) => {
    if (formData.topics.length > 1) {
      setFormData(prev => ({
        ...prev,
        topics: prev.topics.filter((_, i) => i !== index)
      }));
    }
  };

  const updateTopic = (index, value) => {
    const newTopics = [...formData.topics];
    newTopics[index] = value;
    setFormData(prev => ({ ...prev, topics: newTopics }));
    if (errors.topics) setErrors({ ...errors, topics: '' });
  };

  const handleImagePick = async (source, allowEditing = false) => {
    try {
      let permissionResult;
      if (source === 'Camera') {
        permissionResult = await ImagePicker.requestCameraPermissionsAsync();
      } else {
        permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      }

      if (!permissionResult.granted) {
        Alert.alert('Permission required', 'Camera or Gallery permission is needed!');
        return;
      }

      let result;
      const options = {
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: allowEditing,
        aspect: allowEditing ? [4, 3] : undefined,
        quality: 0.8,
      };

      if (source === 'Camera') {
        result = await ImagePicker.launchCameraAsync(options);
      } else {
        result = await ImagePicker.launchImageLibraryAsync(options);
      }

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const selectedImage = result.assets[0];
        setFormData({ ...formData, image: selectedImage });
      }
    } catch (error) {
      console.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    }
    setShowImageModal(false);
  };

  const removeImage = () => {
    setFormData({ ...formData, image: null });
  };

  const resetForm = () => {
    setFormData({
      date: new Date(),
      location: '',
      contractorName: '',
      personsAttended: '',
      duration: '',
      image: null,
      feedback: '',
      topics: [''],
      supervisorName: '',
    });
    setErrors({});
  };

  // Fixed function to upload image to Supabase Storage - same as SafetyObservationScreen
  const uploadImageToStorage = async (imageUri, empId, userName) => {
    try {
      if (!imageUri) {
        console.log('No image URI provided');
        return null;
      }

      console.log('Starting image upload...');
      console.log('Image URI:', imageUri);

      const timestamp = new Date().getTime();
      const fileName = `${empId}_${userName}_${timestamp}.jpg`.replace(/[^a-zA-Z0-9._-]/g, '_');

      console.log('File name:', fileName);

      // React Native compatible upload using FormData
      const formData = new FormData();
      formData.append('file', {
        uri: imageUri,
        type: 'image/jpeg',
        name: fileName,
      });

      console.log('Uploading with FormData...');

      const { data, error } = await supabase.storage
        .from('daily-training-talks')
        .upload(fileName, formData, {
          contentType: 'image/jpeg',
          cacheControl: '3600',
          upsert: false,
        });

      if (error) {
        console.error('Supabase upload error:', error);
        
        // Check for specific error types
        if (error.message?.includes('row-level security policy')) {
          throw new Error('Storage bucket RLS policy is blocking uploads. Please check Supabase storage policies.');
        }
        
        if (error.message?.includes('Bucket not found')) {
          throw new Error('Storage bucket "daily-training-talks" not found. Please create it in Supabase dashboard.');
        }
        
        throw error;
      }

      console.log('Upload successful:', data);

      // Get the public URL
      const { data: urlData } = supabase.storage
        .from('daily-training-talks')
        .getPublicUrl(fileName);

      console.log('Public URL:', urlData.publicUrl);
      return urlData.publicUrl;

    } catch (error) {
      console.error('Upload failed:', error);
      
      // Provide more specific error messages
      if (error.message?.includes('RLS policy')) {
        throw new Error('Storage bucket RLS policy is blocking uploads. Please check Supabase storage policies.');
      }
      
      if (error.message?.includes('Bucket not found')) {
        throw new Error('Storage bucket "daily-training-talks" not found. Please create it in Supabase dashboard.');
      }
      
      throw new Error(`Image upload failed: ${error.message}`);
    }
  };

  // Simplified storage bucket check - same as SafetyObservationScreen
  const ensureStorageBucket = async () => {
    try {
      // Simple check to see if bucket is accessible
      const { data, error } = await supabase.storage
        .from('daily-training-talks')
        .list('', { limit: 1 });
      
      if (error) {
        console.log('Storage bucket warning:', error.message);
        // Don't throw error, just log it and continue
      } else {
        console.log('Storage bucket is accessible');
      }
      
      return true;
    } catch (error) {
      console.log('Storage bucket check completed with warning:', error.message);
      return true; // Continue anyway
    }
  };

  // Main submit function
  const handleSubmit = async () => {
    if (!validateForm()) {
      Alert.alert('Validation Error', 'Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);

    try {
      let imageUrl = null;

      // Upload image if exists
      if (formData.image && formData.image.uri) {
        try {
          console.log('Starting image upload process...');
          imageUrl = await uploadImageToStorage(
            formData.image.uri,
            userData?.emp_id || 'unknown',
            userData?.name || 'Unknown'
          );
          console.log('Image uploaded successfully:', imageUrl);
        } catch (error) {
          console.error('Failed to upload image:', error);
          
          if (error.message.includes('RLS policy')) {
            Alert.alert(
              'Storage Configuration Required', 
              'Image upload is currently disabled due to security policies. The report will be submitted without an image. Please contact administrator.',
              [{ text: 'Continue Without Image' }]
            );
          } else {
            Alert.alert(
              'Image Upload Warning', 
              'Report will be submitted without image. You can try adding the image later.',
              [{ text: 'Continue Anyway' }]
            );
          }
        }
      }

      // Prepare data for Supabase with all required fields
      const trainingData = {
        user_id: userData?.id,
        emp_id: userData?.emp_id,
        user_name: userData?.name,
        date: formData.date.toISOString().split('T')[0],
        location: formData.location,
        contractor_name: formData.contractorName,
        supervisor_name: formData.supervisorName,
        persons_attended: parseInt(formData.personsAttended),
        duration_minutes: parseInt(formData.duration),
        image_url: imageUrl,
        feedback: formData.feedback,
        topics: formData.topics.filter(topic => topic.trim() !== ''),
        created_at: new Date().toISOString(),
        module_type: 'Daily Training Talk',
        is_resolved: false,
        is_verified: false,
        is_sent: false,
        is_submit: true,
      };

      console.log('Submitting daily training talk:', trainingData);

      // Insert into Supabase
      const { data, error } = await supabase
        .from('daily_training_talks')
        .insert([trainingData])
        .select();

      if (error) {
        console.error('Error submitting daily training talk:', error);
        Alert.alert('Error', `Failed to submit daily training talk: ${error.message}`);
        return;
      }

      Alert.alert(
        'Success',
        `Daily Training Talk submitted successfully!${imageUrl ? ' Image uploaded.' : ' Report submitted without image.'}`,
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
              Daily Training Talk
            </Text>
            <Text style={[styles.screenSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              Safety Briefing & Discussion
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
              Training Details
            </Text>
            
            {/* Date Field */}
            <View style={styles.formGroup}>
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
                placeholder="Enter training location"
                placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                value={formData.location}
                onChangeText={(text) => handleInputChange('location', text)}
              />
              {errors.location && <Text style={styles.errorText}>{errors.location}</Text>}
            </View>

            {/* Contractor Name */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Name of Contractor *</Text>
              <TextInput
                style={[
                  styles.textInput, 
                  isDarkMode ? styles.darkInput : styles.lightInput,
                  errors.contractorName && styles.inputError,
                  { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                ]}
                placeholder="Enter contractor company name"
                placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                value={formData.contractorName}
                onChangeText={(text) => handleInputChange('contractorName', text)}
              />
              {errors.contractorName && <Text style={styles.errorText}>{errors.contractorName}</Text>}
            </View>

            {/* Supervisor Name */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Supervisor Name *</Text>
              <TextInput
                style={[
                  styles.textInput, 
                  isDarkMode ? styles.darkInput : styles.lightInput,
                  errors.supervisorName && styles.inputError,
                  { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                ]}
                placeholder="Enter supervisor name"
                placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                value={formData.supervisorName}
                onChangeText={(text) => handleInputChange('supervisorName', text)}
              />
              {errors.supervisorName && <Text style={styles.errorText}>{errors.supervisorName}</Text>}
            </View>

            {/* Persons Attended and Duration */}
            <View style={styles.row}>
              <View style={[styles.formGroup, styles.halfWidth]}>
                <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Persons Attended *</Text>
                <TextInput
                  style={[
                    styles.textInput, 
                    isDarkMode ? styles.darkInput : styles.lightInput,
                    errors.personsAttended && styles.inputError,
                    { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                  ]}
                  placeholder="Number"
                  placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                  value={formData.personsAttended}
                  onChangeText={(text) => handleInputChange('personsAttended', text)}
                  keyboardType="numeric"
                />
                {errors.personsAttended && <Text style={styles.errorText}>{errors.personsAttended}</Text>}
              </View>

              <View style={[styles.formGroup, styles.halfWidth]}>
                <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Duration (Minutes) *</Text>
                <TextInput
                  style={[
                    styles.textInput, 
                    isDarkMode ? styles.darkInput : styles.lightInput,
                    errors.duration && styles.inputError,
                    { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                  ]}
                  placeholder="Minutes"
                  placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                  value={formData.duration}
                  onChangeText={(text) => handleInputChange('duration', text)}
                  keyboardType="numeric"
                />
                {errors.duration && <Text style={styles.errorText}>{errors.duration}</Text>}
              </View>
            </View>
          </View>

          {/* Training Topics Section */}
          <View style={[styles.section, isDarkMode ? styles.darkCard : styles.lightCard]}>
            <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Training Topics
            </Text>
            <Text style={[styles.sectionSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              Enter the topics discussed in today's training
            </Text>
            
            {formData.topics.map((topic, index) => (
              <View key={index} style={styles.topicRow}>
                <TextInput
                  style={[
                    styles.textInput, 
                    styles.flex1, 
                    isDarkMode ? styles.darkInput : styles.lightInput,
                    errors.topics && styles.inputError,
                    { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                  ]}
                  placeholder={`Topic ${index + 1} *`}
                  placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                  value={topic}
                  onChangeText={(text) => updateTopic(index, text)}
                />
                {formData.topics.length > 1 && (
                  <TouchableOpacity 
                    style={styles.removeTopicButton}
                    onPress={() => removeTopic(index)}
                  >
                    <Ionicons name="close-circle" size={24} color="#EF4444" />
                  </TouchableOpacity>
                )}
              </View>
            ))}
            
            <TouchableOpacity style={styles.addTopicButton} onPress={addTopic}>
              <Ionicons name="add-circle-outline" size={20} color="#3B82F6" />
              <Text style={[styles.addTopicText, { color: '#3B82F6' }]}>Add Another Topic</Text>
            </TouchableOpacity>
            
            {errors.topics && <Text style={styles.errorText}>{errors.topics}</Text>}
          </View>

          {/* Feedback & Media Section */}
          <View style={[styles.section, isDarkMode ? styles.darkCard : styles.lightCard]}>
            <Text style={[styles.sectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Feedback & Media
            </Text>
            
            <View style={styles.formGroup}>
              <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Feedback / Discussion *</Text>
              <TextInput
                style={[
                  styles.textArea, 
                  isDarkMode ? styles.darkInput : styles.lightInput,
                  errors.feedback && styles.inputError,
                  { color: isDarkMode ? '#FFFFFF' : '#1E293B' }
                ]}
                placeholder="Enter training feedback, key discussion points, observations, and action items..."
                placeholderTextColor={isDarkMode ? '#94A3B8' : '#9CA3AF'}
                value={formData.feedback}
                onChangeText={(text) => handleInputChange('feedback', text)}
                multiline
                numberOfLines={6}
                textAlignVertical="top"
              />
              {errors.feedback && <Text style={styles.errorText}>{errors.feedback}</Text>}
            </View>

            {/* Image Upload Section */}
            <View style={styles.formGroup}>
              <Text style={[styles.label, isDarkMode ? styles.darkText : styles.lightText]}>Training Image</Text>
              <View style={[styles.imageSection, isDarkMode ? styles.darkInput : styles.lightInput]}>
                {formData.image ? (
                  <View style={styles.imagePreviewContainer}>
                    <TouchableOpacity 
                      style={styles.imagePreview}
                      onPress={() => setShowImagePreview(true)}
                    >
                      <Image 
                        source={{ uri: formData.image.uri }} 
                        style={styles.previewImage} 
                        resizeMode="cover"
                      />
                      <View style={styles.imageOverlay}>
                        <Ionicons name="expand" size={20} color="white" />
                        <Text style={styles.imageOverlayText}>Tap to preview full image</Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.removeImageBtn} onPress={removeImage}>
                      <Ionicons name="trash-outline" size={20} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={styles.imageButton} 
                    onPress={() => setShowImageModal(true)}
                  >
                    <View style={styles.imageButtonIcon}>
                      <Ionicons name="camera" size={32} color="#3B82F6" />
                    </View>
                    <Text style={[styles.imageButtonText, isDarkMode ? styles.darkText : styles.lightText]}>
                      Add Training Photo
                    </Text>
                    <Text style={[styles.imageButtonSubtext, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                      Image will be saved with your report
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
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

      {/* Image Source Modal */}
      <Modal
        visible={showImageModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowImageModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, isDarkMode ? styles.darkCard : styles.lightCard]}>
            <Text style={[styles.modalTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Select Image Source
            </Text>
            <Text style={[styles.modalSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
              Choose how you want to add an image
            </Text>
            
            {/* Camera Options */}
            <Text style={[styles.modalSectionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
              Take Photo
            </Text>
            
            <TouchableOpacity 
              style={[styles.modalOption, isDarkMode ? styles.darkInput : styles.lightInput]} 
              onPress={() => handleImagePick('Camera', false)}
            >
              <View style={styles.modalOptionIcon}>
                <Ionicons name="camera" size={28} color="#3B82F6" />
              </View>
              <View style={styles.modalOptionTextContainer}>
                <Text style={[styles.modalOptionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                  Take Full Photo
                </Text>
                <Text style={[styles.modalOptionSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Capture image without cropping
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.modalOption, isDarkMode ? styles.darkInput : styles.lightInput]} 
              onPress={() => handleImagePick('Camera', true)}
            >
              <View style={styles.modalOptionIcon}>
                <Ionicons name="crop" size={28} color="#3B82F6" />
              </View>
              <View style={styles.modalOptionTextContainer}>
                <Text style={[styles.modalOptionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                  Take & Crop Photo
                </Text>
                <Text style={[styles.modalOptionSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Capture image with cropping tool
                </Text>
              </View>
            </TouchableOpacity>

            {/* Gallery Options */}
            <Text style={[styles.modalSectionTitle, isDarkMode ? styles.darkText : styles.lightText, { marginTop: 16 }]}>
              Choose from Gallery
            </Text>
            
            <TouchableOpacity 
              style={[styles.modalOption, isDarkMode ? styles.darkInput : styles.lightInput]} 
              onPress={() => handleImagePick('Gallery', false)}
            >
              <View style={styles.modalOptionIcon}>
                <Ionicons name="images" size={28} color="#3B82F6" />
              </View>
              <View style={styles.modalOptionTextContainer}>
                <Text style={[styles.modalOptionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                  Choose Full Image
                </Text>
                <Text style={[styles.modalOptionSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Select image without cropping
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.modalOption, isDarkMode ? styles.darkInput : styles.lightInput]} 
              onPress={() => handleImagePick('Gallery', true)}
            >
              <View style={styles.modalOptionIcon}>
                <Ionicons name="crop" size={28} color="#3B82F6" />
              </View>
              <View style={styles.modalOptionTextContainer}>
                <Text style={[styles.modalOptionTitle, isDarkMode ? styles.darkText : styles.lightText]}>
                  Choose & Crop Image
                </Text>
                <Text style={[styles.modalOptionSubtitle, isDarkMode ? styles.darkSubtext : styles.lightSubtext]}>
                  Select image with cropping tool
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.modalCancel, isDarkMode ? styles.darkInput : styles.lightInput]} 
              onPress={() => setShowImageModal(false)}
            >
              <Text style={[styles.modalCancelText, isDarkMode ? styles.darkText : styles.lightText]}>
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Image Preview Modal */}
      <Modal
        visible={showImagePreview}
        transparent
        animationType="fade"
        onRequestClose={() => setShowImagePreview(false)}
      >
        <View style={styles.previewModalContainer}>
          <TouchableOpacity 
            style={styles.previewCloseButton} 
            onPress={() => setShowImagePreview(false)}
          >
            <Ionicons name="close" size={30} color="white" />
          </TouchableOpacity>
          {formData.image && (
            <Image 
              source={{ uri: formData.image.uri }} 
              style={styles.fullscreenImage} 
              resizeMode="contain" 
            />
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
};

// ... (keep the same getStyles function from your previous code)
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
  textArea: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    minHeight: 120,
    textAlignVertical: 'top',
    fontSize: 16,
  },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  removeTopicButton: {
    padding: 8,
    marginLeft: 12,
  },
  addTopicButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: isDarkMode ? '#334155' : '#F1F5F9',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: isDarkMode ? '#475569' : '#E2E8F0',
    borderStyle: 'dashed',
    marginBottom: 16,
  },
  addTopicText: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '600',
  },
  imageSection: {
    borderRadius: 12,
    padding: 16,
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
    backgroundColor: isDarkMode ? '#334155' : '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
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
  imagePreview: {
    width: '100%',
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageOverlayText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 8,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: isIOS ? 40 : 20,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    marginTop: 8,
    color: '#3B82F6',
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  modalOptionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: isDarkMode ? '#334155' : '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  modalOptionTextContainer: {
    flex: 1,
  },
  modalOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  modalOptionSubtitle: {
    fontSize: 14,
  },
  modalCancel: {
    marginTop: 20,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: isDarkMode ? '#334155' : '#F1F5F9',
  },
  modalCancelText: {
    fontSize: 16,
    fontWeight: '600',
  },
  previewModalContainer: {
    flex: 1,
    backgroundColor: 'black',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullscreenImage: {
    width: '100%',
    height: '100%',
  },
  previewCloseButton: {
    position: 'absolute',
    top: isIOS ? 60 : 40,
    right: 20,
    zIndex: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default DailyTrainingTalk;