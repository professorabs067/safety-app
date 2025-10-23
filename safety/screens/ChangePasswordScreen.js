import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
  Dimensions,
} from 'react-native';
import { supabase } from '../lib/supabase';
import bcrypt from 'react-native-bcrypt';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const ChangePasswordScreen = ({ navigation, route }) => {
  const { userData, isFirstLogin } = route.params;
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Refs for TextInputs to maintain focus
  const currentPasswordRef = useRef(null);
  const newPasswordRef = useRef(null);
  const confirmPasswordRef = useRef(null);
  const scrollViewRef = useRef(null);

  const handleChangePassword = async () => {
    // Show loading instantly
    setLoading(true);
    
    if (!newPassword || !confirmPassword) {
      Alert.alert('Error', 'Please fill in all password fields');
      setLoading(false);
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long');
      setLoading(false);
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'New passwords do not match');
      setLoading(false);
      return;
    }

    try {
      // For first-time login, we don't need to verify current password
      if (!isFirstLogin) {
        console.log('Verifying current password...');
        
        // Check if current password is temporary (plain text) or permanent (hashed)
        if (userData.is_temporary_password) {
          // Temporary password - compare plain text
          if (userData.password !== currentPassword) {
            Alert.alert('Error', 'Current password is incorrect');
            setLoading(false);
            return;
          }
        } else {
          // Permanent password - verify with bcrypt
          const isCurrentPasswordValid = bcrypt.compareSync(currentPassword, userData.password);
          if (!isCurrentPasswordValid) {
            Alert.alert('Error', 'Current password is incorrect');
            setLoading(false);
            return;
          }
        }
      }

      // Hash the new password using bcrypt (always hash permanent passwords)
      console.log('Hashing new permanent password with bcrypt...');
      const salt = bcrypt.genSaltSync(12);
      const hashedNewPassword = bcrypt.hashSync(newPassword, salt);

      // Update password in database - store hashed password and remove temporary flag
      const { error } = await supabase
        .from('registered')
        .update({ 
          password: hashedNewPassword,
          is_temporary_password: false, // Remove temporary password flag
          last_login: new Date().toISOString()
        })
        .eq('emp_id', userData.emp_id);

      if (error) {
        console.error('Password update error:', error);
        Alert.alert('Error', 'Failed to update password. Please try again.');
        setLoading(false);
        return;
      }

      console.log('Password updated successfully - now stored as hashed permanent password');

      Alert.alert(
        'Success', 
        isFirstLogin 
          ? 'Password set successfully! You can now use your new password to login.'
          : 'Password changed successfully!',
        [
          {
            text: 'OK',
            onPress: () => {
              if (isFirstLogin) {
                // Navigate to login screen for first-time users
                // They need to login again with their new hashed password
                navigation.reset({
                  index: 0,
                  routes: [{ name: 'AuthScreen' }],
                });
              } else {
                // Navigate to details screen for existing users
                navigation.navigate('DetailsScreen', { 
                  userData: { 
                    ...userData, 
                    password: hashedNewPassword,
                    is_temporary_password: false 
                  } 
                });
              }
            }
          }
        ]
      );

    } catch (error) {
      console.error('Password change error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Fixed PasswordInput component with proper keyboard handling
  const PasswordInput = ({ 
    label, 
    value, 
    onChangeText, 
    showPassword, 
    setShowPassword, 
    placeholder, 
    inputRef,
    returnKeyType = 'next',
    onSubmitEditing = null,
    editable = true
  }) => (
    <View style={styles.inputContainer}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.passwordContainer}>
        <TextInput
          ref={inputRef}
          style={styles.passwordInput}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          editable={editable && !loading}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          blurOnSubmit={returnKeyType === 'done'} // Only blur when done
          keyboardType="default"
          autoComplete="password"
          textContentType="password"
          // Fixed keyboard behavior props
          enablesReturnKeyAutomatically={true}
          importantForAutofill="yes"
          // Prevent keyboard dismissal on tap outside
          keyboardShouldPersistTaps="handled"
        />
        <TouchableOpacity
          style={styles.eyeButton}
          onPress={() => setShowPassword(!showPassword)}
          disabled={loading}
        >
          <Text style={styles.eyeIcon}>
            {showPassword ? '👁️' : '👁️‍🗨️'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // Handle focus between fields
  const focusNextField = (nextRef) => {
    nextRef.current?.focus();
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView 
          ref={scrollViewRef}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled" // This is crucial
          keyboardDismissMode="on-drag"
          bounces={false}
          style={styles.scrollView}
        >
          {/* Header - Moved slightly down */}
          <View style={styles.header}>
            <View style={styles.headerTop}>
              <TouchableOpacity 
                style={styles.backButton}
                onPress={() => {
                  if (isFirstLogin) {
                    // For first-time login, prevent going back to login since password isn't set yet
                    Alert.alert(
                      'Complete Setup',
                      'You need to set a password before you can login. Please complete the password setup.',
                      [{ text: 'OK' }]
                    );
                  } else {
                    navigation.goBack();
                  }
                }}
                disabled={loading}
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
            <Text style={styles.tagline}>
              {isFirstLogin ? 'Set Your Password' : 'Change Password'}
            </Text>
            <Text style={styles.welcomeText}>Welcome, {userData.name}</Text>
            <Text style={styles.employeeId}>Employee ID: {userData.emp_id}</Text>
            {isFirstLogin && (
              <Text style={styles.infoText}>
                🔐 Please set a secure password for your account
              </Text>
            )}
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            <View style={styles.formHeader}>
              <Text style={styles.formTitle}>
                {isFirstLogin ? 'Create Secure Password' : 'Update Your Password'}
              </Text>
              <Text style={styles.formSubtitle}>
                {isFirstLogin 
                  ? 'Choose a strong password to secure your account'
                  : 'Enter your current password and set a new one'
                }
              </Text>
            </View>

            {/* Current Password (only for non-first login) */}
            {!isFirstLogin && (
              <PasswordInput
                label="Current Password"
                value={currentPassword}
                onChangeText={setCurrentPassword}
                showPassword={showCurrentPassword}
                setShowPassword={setShowCurrentPassword}
                placeholder="Enter your current password"
                inputRef={currentPasswordRef}
                returnKeyType="next"
                onSubmitEditing={() => focusNextField(newPasswordRef)}
              />
            )}

            {/* New Password */}
            <PasswordInput
              label="New Password"
              value={newPassword}
              onChangeText={setNewPassword}
              showPassword={showNewPassword}
              setShowPassword={setShowNewPassword}
              placeholder="Enter new password (min. 6 characters)"
              inputRef={newPasswordRef}
              returnKeyType="next"
              onSubmitEditing={() => focusNextField(confirmPasswordRef)}
            />

            {/* Confirm Password */}
            <PasswordInput
              label="Confirm New Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              showPassword={showConfirmPassword}
              setShowPassword={setShowConfirmPassword}
              placeholder="Confirm your new password"
              inputRef={confirmPasswordRef}
              returnKeyType="done"
              onSubmitEditing={handleChangePassword}
            />

            {/* Password Requirements */}
            <View style={styles.requirementsContainer}>
              <Text style={styles.requirementsTitle}>Password Requirements:</Text>
              <Text style={styles.requirement}>• At least 6 characters long</Text>
              <Text style={styles.requirement}>• Use a combination of letters and numbers</Text>
              <Text style={styles.requirement}>• Avoid common words and patterns</Text>
              <Text style={styles.requirement}>• Consider using special characters for extra security</Text>
            </View>

            {/* Change Password Button with improved loading state */}
            <TouchableOpacity
              style={[
                styles.changeButton,
                (!newPassword || !confirmPassword || (!isFirstLogin && !currentPassword) || loading) && 
                styles.changeButtonDisabled
              ]}
              onPress={handleChangePassword}
              disabled={!newPassword || !confirmPassword || (!isFirstLogin && !currentPassword) || loading}
            >
              <View style={styles.buttonContent}>
                {loading && <ActivityIndicator color="#FFFFFF" size="small" style={styles.buttonSpinner} />}
                <Text style={[
                  styles.changeButtonText,
                  loading && styles.buttonTextWithSpinner
                ]}>
                  {loading 
                    ? (isFirstLogin ? 'Setting Password...' : 'Changing Password...')
                    : (isFirstLogin ? 'Set Password & Continue' : 'Change Password')
                  }
                </Text>
              </View>
            </TouchableOpacity>

            {/* Cancel Button - Only show for non-first login */}
            {!isFirstLogin && (
              <TouchableOpacity
                style={[styles.cancelButton, loading && styles.cancelButtonDisabled]}
                onPress={() => navigation.goBack()}
                disabled={loading}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Footer */}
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: SCREEN_HEIGHT * 0.02, // Responsive padding
    minHeight: SCREEN_HEIGHT, // Ensure it takes full height
  },
  header: {
    alignItems: 'center',
    marginBottom: SCREEN_HEIGHT * 0.03, // Responsive margin
    marginTop: SCREEN_HEIGHT * 0.02, // Added top margin to push content down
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
    minWidth: 40,
  },
  backButtonText: {
    color: '#3B82F6',
    fontSize: 24,
    fontWeight: 'bold',
  },
  logoContainer: {
    alignItems: 'center',
    flex: 1,
  },
  logoCircle: {
    width: SCREEN_HEIGHT * 0.06, // Responsive sizing
    height: SCREEN_HEIGHT * 0.06,
    borderRadius: SCREEN_HEIGHT * 0.03,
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
    fontSize: SCREEN_HEIGHT * 0.025, // Responsive font size
    color: '#FFFFFF',
  },
  appName: {
    fontSize: SCREEN_HEIGHT * 0.022,
    fontWeight: '700',
    color: '#1E293B',
    letterSpacing: -0.5,
  },
  placeholder: {
    width: 40,
  },
  tagline: {
    fontSize: SCREEN_HEIGHT * 0.025,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
    marginBottom: 8,
  },
  welcomeText: {
    fontSize: SCREEN_HEIGHT * 0.02,
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '500',
    marginBottom: 4,
  },
  employeeId: {
    fontSize: SCREEN_HEIGHT * 0.016,
    color: '#94A3B8',
    textAlign: 'center',
    fontWeight: '400',
    marginBottom: 8,
  },
  infoText: {
    fontSize: SCREEN_HEIGHT * 0.016,
    color: '#3B82F6',
    textAlign: 'center',
    fontWeight: '500',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 8,
  },
  formCard: {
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
  formHeader: {
    marginBottom: 32,
  },
  formTitle: {
    fontSize: SCREEN_HEIGHT * 0.025,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
    marginBottom: 8,
  },
  formSubtitle: {
    fontSize: SCREEN_HEIGHT * 0.018,
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '400',
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: SCREEN_HEIGHT * 0.018,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
    letterSpacing: -0.2,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: '#1E293B',
    fontSize: SCREEN_HEIGHT * 0.018,
    fontWeight: '500',
    // Improved text input styling
    includeFontPadding: false,
    textAlignVertical: 'center',
    minHeight: SCREEN_HEIGHT * 0.06, // Ensure consistent height
  },
  eyeButton: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  eyeIcon: {
    fontSize: SCREEN_HEIGHT * 0.02,
  },
  requirementsContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  requirementsTitle: {
    fontSize: SCREEN_HEIGHT * 0.016,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  requirement: {
    fontSize: SCREEN_HEIGHT * 0.015,
    color: '#64748B',
    marginBottom: 4,
    lineHeight: 20,
  },
  changeButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 16,
    minHeight: SCREEN_HEIGHT * 0.07, // Ensure consistent height during loading
  },
  changeButtonDisabled: {
    backgroundColor: '#93C5FD',
    shadowOpacity: 0,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSpinner: {
    marginRight: 8,
  },
  changeButtonText: {
    color: '#FFFFFF',
    fontSize: SCREEN_HEIGHT * 0.018,
    fontWeight: '600',
  },
  buttonTextWithSpinner: {
    marginLeft: 8,
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    minHeight: SCREEN_HEIGHT * 0.07,
  },
  cancelButtonDisabled: {
    opacity: 0.5,
  },
  cancelButtonText: {
    color: '#374151',
    fontSize: SCREEN_HEIGHT * 0.018,
    fontWeight: '600',
  },
  footer: {
    marginTop: 'auto', // Push to bottom
    alignItems: 'center',
    paddingVertical: 10,
  },
  footerText: {
    color: '#94A3B8',
    fontSize: SCREEN_HEIGHT * 0.014,
    textAlign: 'center',
    fontWeight: '400',
  },
});

export default ChangePasswordScreen;