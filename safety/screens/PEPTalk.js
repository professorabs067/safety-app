import React, { useState } from 'react';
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
import DateTimePicker from '@react-native-community/datetimepicker';
import Icon from 'react-native-vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');
const isIOS = Platform.OS === 'ios';

const PEPTalk = ({ navigation, route }) => {
  const { userData, isDarkMode = true } = route.params || {};

  const [formData, setFormData] = useState({
    date: new Date(),
    location: '',
    contractorName: '',
    personsAttended: '',
    duration: '',
    image: null,
    topics: [''],
  });

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showImageModal, setShowImageModal] = useState(false);
  const [showImagePreview, setShowImagePreview] = useState(false);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  const commonPEPTopics = [
    'Positive Mindset',
    'Team Motivation',
    'Goal Setting',
    'Performance Improvement',
    'Workplace Ethics',
    'Communication Skills',
    'Leadership Development',
    'Stress Management',
    'Work-Life Balance',
    'Professional Growth',
    'Accountability',
    'Time Management'
  ];

  const validateForm = () => {
    const newErrors = {};
    if (!formData.location.trim()) newErrors.location = 'Location is required';
    if (!formData.contractorName.trim()) newErrors.contractorName = 'Contractor name is required';
    if (!formData.personsAttended.trim() || isNaN(formData.personsAttended) || parseInt(formData.personsAttended) <= 0) 
      newErrors.personsAttended = 'Valid number of persons is required';
    if (!formData.duration.trim() || isNaN(formData.duration) || parseInt(formData.duration) <= 0) 
      newErrors.duration = 'Valid duration is required';
    
    // Validate that at least one topic is provided
    const hasTopics = formData.topics.some(topic => topic.trim() !== '');
    if (!hasTopics) newErrors.topics = 'At least one topic is required';
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleDateChange = (event, selectedDate) => {
    setShowDatePicker(false);
    if (selectedDate) setFormData({ ...formData, date: selectedDate });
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

  const handleTopicToggle = (topic) => {
    // Add common topic to the topics list if not already present
    if (!formData.topics.includes(topic)) {
      setFormData(prev => ({
        ...prev,
        topics: [...prev.topics, topic]
      }));
    }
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
      topics: [''],
    });
    setErrors({});
  };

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

      const formData = new FormData();
      formData.append('file', {
        uri: imageUri,
        type: 'image/jpeg',
        name: fileName,
      });

      console.log('Uploading with FormData...');

      const { data, error } = await supabase.storage
        .from('pep-talks')
        .upload(fileName, formData, {
          contentType: 'image/jpeg',
          cacheControl: '3600',
          upsert: false,
        });

      if (error) {
        console.error('Supabase upload error:', error);
        
        if (error.message?.includes('row-level security policy')) {
          throw new Error('Storage bucket RLS policy is blocking uploads. Please check Supabase storage policies.');
        }
        
        if (error.message?.includes('Bucket not found')) {
          throw new Error('Storage bucket "pep-talks" not found. Please create it in Supabase dashboard.');
        }
        
        throw error;
      }

      console.log('Upload successful:', data);

      const { data: urlData } = supabase.storage
        .from('pep-talks')
        .getPublicUrl(fileName);

      console.log('Public URL:', urlData.publicUrl);
      return urlData.publicUrl;

    } catch (error) {
      console.error('Upload failed:', error);
      
      if (error.message?.includes('RLS policy')) {
        throw new Error('Storage bucket RLS policy is blocking uploads. Please check Supabase storage policies.');
      }
      
      if (error.message?.includes('Bucket not found')) {
        throw new Error('Storage bucket "pep-talks" not found. Please create it in Supabase dashboard.');
      }
      
      throw new Error(`Image upload failed: ${error.message}`);
    }
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      Alert.alert('Validation Error', 'Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);

    try {
      let imageUrl = null;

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

      const pepTalkData = {
        user_id: userData?.id,
        emp_id: userData?.emp_id,
        user_name: userData?.name,
        date: formData.date.toISOString().split('T')[0],
        location: formData.location,
        contractor_name: formData.contractorName,
        persons_attended: parseInt(formData.personsAttended),
        duration_minutes: parseInt(formData.duration),
        topics: formData.topics.filter(topic => topic.trim() !== ''),
        image_url: imageUrl,
        created_at: new Date().toISOString(),
        module_type: 'PEP Talk',
        is_resolved: false,
         is_verified: false,
        is_sent: false,
        is_submit: true,
        // status: 'submitted',
        // severity_level: 'Medium',
        // supervisor_name: userData?.name || 'Not specified',
      };

      console.log('Submitting PEP Talk:', pepTalkData);

      const { data, error } = await supabase
        .from('pep_talks')
        .insert([pepTalkData])
        .select();

      if (error) {
        console.error('Error submitting PEP Talk:', error);
        Alert.alert('Error', `Failed to submit PEP Talk: ${error.message}`);
        return;
      }

      Alert.alert(
        'Success',
        `PEP Talk submitted successfully!${imageUrl ? ' Image uploaded.' : ' Report submitted without image.'}`,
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

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />

      <KeyboardAvoidingView 
        style={{ flex: 1 }}
        behavior={isIOS ? 'padding' : 'height'}
        keyboardVerticalOffset={isIOS ? 90 : 0}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={handleCancel}>
            <Icon name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <Text style={styles.screenTitle}>PEP Talk</Text>
            <Text style={styles.screenSubtitle}>Positive Engagement & Performance</Text>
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
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Session Details</Text>
            
            {/* Date Field */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Date</Text>
              <TouchableOpacity 
                style={styles.datePicker} 
                onPress={() => setShowDatePicker(true)}
              >
                <Icon name="calendar-outline" size={20} color="#10B981" />
                <Text style={styles.dateText}>{formatDate(formData.date)}</Text>
                <Icon name="chevron-down" size={16} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Location Field */}
            <View style={styles.formGroup}>
              <View style={styles.locationHeader}>
                <Text style={styles.label}>Location *</Text>
                <TouchableOpacity 
                  style={styles.locationButton}
                  onPress={getCurrentLocation}
                  disabled={isGettingLocation}
                >
                  <Icon 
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
                  errors.location && styles.inputError
                ]}
                placeholder="Enter session location"
                placeholderTextColor="#94A3B8"
                value={formData.location}
                onChangeText={(text) => handleInputChange('location', text)}
              />
              {errors.location && <Text style={styles.errorText}>{errors.location}</Text>}
            </View>

            {/* Contractor Name */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Name of Contractor *</Text>
              <TextInput
                style={[
                  styles.textInput,
                  errors.contractorName && styles.inputError
                ]}
                placeholder="Enter contractor company name"
                placeholderTextColor="#94A3B8"
                value={formData.contractorName}
                onChangeText={(text) => handleInputChange('contractorName', text)}
              />
              {errors.contractorName && <Text style={styles.errorText}>{errors.contractorName}</Text>}
            </View>

            {/* Persons Attended and Duration */}
            <View style={styles.row}>
              <View style={[styles.formGroup, styles.halfWidth]}>
                <Text style={styles.label}>Persons Attended *</Text>
                <TextInput
                  style={[
                    styles.textInput,
                    errors.personsAttended && styles.inputError
                  ]}
                  placeholder="Number"
                  placeholderTextColor="#94A3B8"
                  value={formData.personsAttended}
                  onChangeText={(text) => handleInputChange('personsAttended', text)}
                  keyboardType="numeric"
                />
                {errors.personsAttended && <Text style={styles.errorText}>{errors.personsAttended}</Text>}
              </View>

              <View style={[styles.formGroup, styles.halfWidth]}>
                <Text style={styles.label}>Duration (Minutes) *</Text>
                <TextInput
                  style={[
                    styles.textInput,
                    errors.duration && styles.inputError
                  ]}
                  placeholder="Minutes"
                  placeholderTextColor="#94A3B8"
                  value={formData.duration}
                  onChangeText={(text) => handleInputChange('duration', text)}
                  keyboardType="numeric"
                />
                {errors.duration && <Text style={styles.errorText}>{errors.duration}</Text>}
              </View>
            </View>
          </View>

          {/* PEP Topics Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Discussion Topics</Text>
            <Text style={styles.sectionSubtitle}>
              Select common topics or add your own for the PEP Talk session
            </Text>
            
            {/* Common Topics Grid */}
            <Text style={styles.subSectionTitle}>Common PEP Topics</Text>
            <View style={styles.topicsGrid}>
              {commonPEPTopics.map((topic) => (
                <TouchableOpacity
                  key={topic}
                  style={styles.commonTopicItem}
                  onPress={() => handleTopicToggle(topic)}
                >
                  <Text style={styles.commonTopicText}>{topic}</Text>
                  <Icon name="add-circle" size={20} color="#10B981" />
                </TouchableOpacity>
              ))}
            </View>

            {/* Custom Topics Input */}
            <Text style={styles.subSectionTitle}>Custom Topics</Text>
            <Text style={styles.sectionSubtitle}>Add specific topics discussed in the session</Text>
            
            {formData.topics.map((topic, index) => (
              <View key={index} style={styles.topicRow}>
                <TextInput
                  style={[
                    styles.textInput, 
                    styles.flex1,
                    errors.topics && styles.inputError
                  ]}
                  placeholder={`Topic ${index + 1} *`}
                  placeholderTextColor="#94A3B8"
                  value={topic}
                  onChangeText={(text) => updateTopic(index, text)}
                />
                {formData.topics.length > 1 && (
                  <TouchableOpacity 
                    style={styles.removeTopicButton}
                    onPress={() => removeTopic(index)}
                  >
                    <Icon name="close-circle" size={24} color="#EF4444" />
                  </TouchableOpacity>
                )}
              </View>
            ))}
            
            <TouchableOpacity style={styles.addTopicButton} onPress={addTopic}>
              <Icon name="add-circle-outline" size={20} color="#10B981" />
              <Text style={styles.addTopicText}>Add Another Topic</Text>
            </TouchableOpacity>
            
            {errors.topics && <Text style={styles.errorText}>{errors.topics}</Text>}

            {/* Selected Topics Summary */}
            {formData.topics.filter(topic => topic.trim() !== '').length > 0 && (
              <View style={styles.topicsSummary}>
                <Text style={styles.topicsSummaryTitle}>Topics to be Discussed:</Text>
                {formData.topics.filter(topic => topic.trim() !== '').map((topic, index) => (
                  <Text key={index} style={styles.topicsSummaryItem}>• {topic}</Text>
                ))}
              </View>
            )}
          </View>

          {/* Media Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Session Evidence</Text>
            
            <View style={styles.formGroup}>
              <Text style={styles.label}>PEP Talk Image</Text>
              <View style={styles.imageSection}>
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
                        <Icon name="expand" size={20} color="white" />
                        <Text style={styles.imageOverlayText}>Tap to preview full image</Text>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.removeImageBtn} onPress={removeImage}>
                      <Icon name="trash-outline" size={20} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity 
                    style={styles.imageButton} 
                    onPress={() => setShowImageModal(true)}
                  >
                    <View style={styles.imageButtonIcon}>
                      <Icon name="people" size={32} color="#10B981" />
                    </View>
                    <Text style={styles.imageButtonText}>Add PEP Talk Photo</Text>
                    <Text style={styles.imageButtonSubtext}>Capture session evidence</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>

          <View style={styles.bottomSpacer} />
        </ScrollView>

        {/* Action Buttons */}
        <View style={styles.actionBar}>
          <TouchableOpacity 
            style={[styles.actionButton, styles.cancelButton]} 
            onPress={handleCancel}
            disabled={isSubmitting}
          >
            <Icon name="close" size={20} color="#64748B" />
            <Text style={styles.cancelButtonText}>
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
              <Icon name="checkmark" size={20} color="white" />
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
          display={isIOS ? "spinner" : "default"}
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
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              Select Image Source
            </Text>
            <Text style={styles.modalSubtitle}>
              Choose how you want to add an image
            </Text>
            
            {/* Camera Options */}
            <Text style={styles.modalSectionTitle}>
              Take Photo
            </Text>
            
            <TouchableOpacity 
              style={styles.modalOption} 
              onPress={() => handleImagePick('Camera', false)}
            >
              <View style={styles.modalOptionIcon}>
                <Icon name="camera" size={28} color="#10B981" />
              </View>
              <View style={styles.modalOptionTextContainer}>
                <Text style={styles.modalOptionTitle}>
                  Take Full Photo
                </Text>
                <Text style={styles.modalOptionSubtitle}>
                  Capture image without cropping
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.modalOption} 
              onPress={() => handleImagePick('Camera', true)}
            >
              <View style={styles.modalOptionIcon}>
                <Icon name="crop" size={28} color="#10B981" />
              </View>
              <View style={styles.modalOptionTextContainer}>
                <Text style={styles.modalOptionTitle}>
                  Take & Crop Photo
                </Text>
                <Text style={styles.modalOptionSubtitle}>
                  Capture image with cropping tool
                </Text>
              </View>
            </TouchableOpacity>

            {/* Gallery Options */}
            <Text style={[styles.modalSectionTitle, { marginTop: 16 }]}>
              Choose from Gallery
            </Text>
            
            <TouchableOpacity 
              style={styles.modalOption} 
              onPress={() => handleImagePick('Gallery', false)}
            >
              <View style={styles.modalOptionIcon}>
                <Icon name="images" size={28} color="#10B981" />
              </View>
              <View style={styles.modalOptionTextContainer}>
                <Text style={styles.modalOptionTitle}>
                  Choose Full Image
                </Text>
                <Text style={styles.modalOptionSubtitle}>
                  Select image without cropping
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.modalOption} 
              onPress={() => handleImagePick('Gallery', true)}
            >
              <View style={styles.modalOptionIcon}>
                <Icon name="crop" size={28} color="#10B981" />
              </View>
              <View style={styles.modalOptionTextContainer}>
                <Text style={styles.modalOptionTitle}>
                  Choose & Crop Image
                </Text>
                <Text style={styles.modalOptionSubtitle}>
                  Select image with cropping tool
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.modalCancel} 
              onPress={() => setShowImageModal(false)}
            >
              <Text style={styles.modalCancelText}>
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
            <Icon name="close" size={30} color="white" />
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingHorizontal: 20,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E293B',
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
    color: '#FFFFFF',
    marginBottom: 4,
    textAlign: 'center',
  },
  screenSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#94A3B8',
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
    backgroundColor: '#1E293B',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#10B981',
    marginBottom: 16,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    marginBottom: 16,
  },
  subSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 12,
    marginTop: 8,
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
    color: '#FFFFFF',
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
    backgroundColor: '#334155',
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
    borderColor: '#475569',
    backgroundColor: '#334155',
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 16,
    color: '#FFFFFF',
    marginLeft: 12,
    flex: 1,
  },
  textInput: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#475569',
    backgroundColor: '#334155',
    padding: 16,
    fontSize: 16,
    color: '#FFFFFF',
  },
  topicsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  commonTopicItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#064e3b',
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#10B981',
  },
  commonTopicText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#FFFFFF',
    flex: 1,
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
    backgroundColor: '#064e3b',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#10B981',
    borderStyle: 'dashed',
    marginBottom: 16,
  },
  addTopicText: {
    marginLeft: 8,
    fontSize: 16,
    fontWeight: '600',
    color: '#10B981',
  },
  topicsSummary: {
    backgroundColor: '#064e3b',
    padding: 16,
    borderRadius: 12,
    marginTop: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#10B981',
  },
  topicsSummaryTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  topicsSummaryItem: {
    fontSize: 14,
    color: '#E5E7EB',
    marginBottom: 4,
  },
  imageSection: {
    borderRadius: 12,
    padding: 16,
    backgroundColor: '#334155',
    borderWidth: 1,
    borderColor: '#475569',
  },
  imageButton: {
    alignItems: 'center',
    padding: 32,
    borderWidth: 2,
    borderColor: '#475569',
    borderRadius: 12,
    borderStyle: 'dashed',
  },
  imageButtonIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#1E293B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  imageButtonText: {
    marginTop: 8,
    fontWeight: '600',
    fontSize: 16,
    color: '#FFFFFF',
  },
  imageButtonSubtext: {
    marginTop: 4,
    fontSize: 14,
    color: '#94A3B8',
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
    backgroundColor: '#1E293B',
    borderTopWidth: 1,
    borderTopColor: '#334155',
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
    backgroundColor: '#334155',
    borderWidth: 1,
    borderColor: '#475569',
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
    color: '#94A3B8',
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
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    maxHeight: '80%',
    backgroundColor: '#1E293B',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: 24,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#10B981',
    marginBottom: 12,
    marginTop: 8,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 12,
    backgroundColor: '#334155',
  },
  modalOptionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1E293B',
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
    color: '#FFFFFF',
    marginBottom: 2,
  },
  modalOptionSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
  },
  modalCancel: {
    marginTop: 20,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#334155',
  },
  modalCancelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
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
});

export default PEPTalk;