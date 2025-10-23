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
  Alert,
  ActivityIndicator,
} from 'react-native';
import { supabase } from '../lib/supabase';
import bcrypt from 'react-native-bcrypt';

const ForgotPasswordScreen = ({ navigation }) => {
  const [inputValue, setInputValue] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false); // New state for password saving
  const [currentStep, setCurrentStep] = useState(1); // 1: Input, 2: OTP, 3: New Password
  const [userData, setUserData] = useState(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const otpInputs = useRef([]);

  // Improved function to determine if input is Employee ID or Phone Number
  const isEmployeeId = () => {
    // Employee ID can be alphanumeric, but let's be more flexible
    // Check if it contains any letters or is not purely numeric
    return /[a-zA-Z]/.test(inputValue) || inputValue.length !== 10;
  };

  const isPhoneNumber = () => {
    // Phone number should be exactly 10 digits and only numbers
    return /^\d{10}$/.test(inputValue);
  };

  const handleSendOtp = async () => {
    if (!inputValue) {
      Alert.alert('Error', 'Please enter your Employee ID or Phone Number');
      return;
    }

    setLoading(true);
    try {
      let user;
      let phone;

      console.log('Input value:', inputValue);
      console.log('Is Employee ID:', isEmployeeId());
      console.log('Is Phone Number:', isPhoneNumber());

      if (isEmployeeId()) {
        // Find user by Employee ID
        console.log('Searching for Employee ID:', inputValue.trim());
        const { data, error } = await supabase
          .from('registered')
          .select('*')
          .eq('emp_id', inputValue.trim())
          .single();

        console.log('Employee ID query result:', data);
        console.log('Employee ID query error:', error);

        if (error) {
          console.error('Employee ID query error:', error);
          if (error.code === 'PGRST116') {
            Alert.alert('Error', 'Employee ID not found');
          } else {
            Alert.alert('Error', 'Failed to find employee ID');
          }
          return;
        }

        if (!data) {
          Alert.alert('Error', 'Employee ID not found');
          return;
        }

        user = data;
        phone = user.phone;
        console.log('Found user by Employee ID:', user.name, 'Phone:', phone);
      } else if (isPhoneNumber()) {
        // Find user by Phone Number
        console.log('Searching for Phone Number:', inputValue.trim());
        const { data, error } = await supabase
          .from('registered')
          .select('*')
          .eq('phone', inputValue.trim())
          .single();

        console.log('Phone query result:', data);
        console.log('Phone query error:', error);

        if (error) {
          console.error('Phone query error:', error);
          if (error.code === 'PGRST116') {
            Alert.alert('Error', 'Phone number not registered');
          } else {
            Alert.alert('Error', 'Failed to find phone number');
          }
          return;
        }

        if (!data) {
          Alert.alert('Error', 'Phone number not registered');
          return;
        }

        user = data;
        phone = inputValue;
        console.log('Found user by Phone:', user.name, 'Employee ID:', user.emp_id);
      } else {
        Alert.alert('Error', 'Please enter a valid Employee ID or 10-digit Phone Number');
        return;
      }

      setUserData(user);
      setPhoneNumber(phone);

      // Send OTP using Supabase
      const formattedPhone = `+91${phone}`;
      console.log('Sending OTP to:', formattedPhone);

      const { data: otpData, error: otpError } = await supabase.auth.signInWithOtp({
        phone: formattedPhone,
        options: {
          channel: 'sms'
        }
      });

      if (otpError) {
        console.error('OTP send error:', otpError);
        Alert.alert('Error', `Failed to send OTP: ${otpError.message}`);
        return;
      }

      setCurrentStep(2);
      Alert.alert('OTP Sent', `Verification code sent to +91${phone}`);

    } catch (error) {
      console.error('Send OTP error:', error);
      Alert.alert('Error', 'Failed to send OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (value, index) => {
    if (value.length <= 1) {
      const newOtp = [...otp];
      newOtp[index] = value;
      setOtp(newOtp);

      if (value && index < 5) {
        otpInputs.current[index + 1].focus();
      }
    }
  };

  const handleOtpKeyPress = (e, index) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      otpInputs.current[index - 1].focus();
    }
  };

  const verifyOtp = async () => {
    const enteredOtp = otp.join('');
    if (enteredOtp.length !== 6) {
      Alert.alert('Error', 'Please enter complete 6-digit OTP');
      return;
    }

    setLoading(true);
    try {
      const formattedPhone = `+91${phoneNumber}`;
      
      console.log('Verifying OTP for:', formattedPhone);
      
      const { data, error } = await supabase.auth.verifyOtp({
        phone: formattedPhone,
        token: enteredOtp,
        type: 'sms',
      });

      if (error) {
        console.error('OTP verification error:', error);
        Alert.alert('Error', `Invalid OTP: ${error.message}`);
        return;
      }

      if (data.session) {
        setCurrentStep(3);
        Alert.alert('Success', 'Phone number verified successfully!');
      }
    } catch (error) {
      console.error('Error verifying OTP:', error);
      Alert.alert('Error', 'Failed to verify OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword || !confirmPassword) {
      Alert.alert('Error', 'Please enter both new password and confirmation');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    if (newPassword.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long');
      return;
    }

    setSavingPassword(true); // Start saving animation
    try {
      console.log('Starting password reset for user:', userData.emp_id);
      
      // Hash the new password
      const salt = bcrypt.genSaltSync(12);
      const hashedPassword = bcrypt.hashSync(newPassword, salt);
      
      console.log('Password hashed successfully');

      // Update password in database
      const { error } = await supabase
        .from('registered')
        .update({
          password: hashedPassword,
          is_temporary_password: false,
        //   updated_at: new Date().toISOString()
        })
        .eq('emp_id', userData.emp_id);

      if (error) {
        console.error('Password update error:', error);
        Alert.alert('Error', 'Failed to reset password. Please try again.');
        return;
      }

      console.log('Password updated successfully in database');

      Alert.alert(
        'Success',
        'Password reset successfully! You can now login with your new password.',
        [
          {
            text: 'OK',
            onPress: () => {
              navigation.navigate('AuthScreen');
            }
          }
        ]
      );

    } catch (error) {
      console.error('Reset password error:', error);
      Alert.alert('Error', 'Failed to reset password. Please try again.');
    } finally {
      setSavingPassword(false); // Stop saving animation
    }
  };

  const goBack = () => {
    if (currentStep === 1) {
      navigation.goBack();
    } else {
      setCurrentStep(currentStep - 1);
      setOtp(['', '', '', '', '', '']);
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  // Step 1: Input Employee ID or Phone Number
  const renderInputStep = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Reset Your Password</Text>
      <Text style={styles.stepSubtitle}>
        Enter your Employee ID or registered Phone Number to receive a verification code
      </Text>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Employee ID or Phone Number</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter Employee ID or Phone Number"
          placeholderTextColor="#9CA3AF"
          value={inputValue}
          onChangeText={setInputValue}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!loading}
        />
      </View>

      <TouchableOpacity
        style={[
          styles.primaryButton,
          (!inputValue || loading) && styles.primaryButtonDisabled
        ]}
        onPress={handleSendOtp}
        disabled={!inputValue || loading}
      >
        {loading ? (
          <View style={styles.buttonLoadingContainer}>
            <ActivityIndicator color="#FFFFFF" size="small" />
            <Text style={styles.buttonLoadingText}>Checking...</Text>
          </View>
        ) : (
          <Text style={styles.primaryButtonText}>Send Verification Code</Text>
        )}
      </TouchableOpacity>
    </View>
  );

  // Step 2: OTP Verification
  const renderOtpStep = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Verify Your Identity</Text>
      <Text style={styles.stepSubtitle}>
        Enter the 6-digit code sent to +91{phoneNumber}
      </Text>

      <View style={styles.otpContainer}>
        <View style={styles.otpInputsContainer}>
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <TextInput
              key={index}
              ref={ref => otpInputs.current[index] = ref}
              style={styles.otpInput}
              value={otp[index]}
              onChangeText={(value) => handleOtpChange(value, index)}
              onKeyPress={(e) => handleOtpKeyPress(e, index)}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
            />
          ))}
        </View>
      </View>

      <TouchableOpacity
        style={[
          styles.primaryButton,
          (otp.join('').length !== 6 || loading) && styles.primaryButtonDisabled
        ]}
        onPress={verifyOtp}
        disabled={otp.join('').length !== 6 || loading}
      >
        {loading ? (
          <View style={styles.buttonLoadingContainer}>
            <ActivityIndicator color="#FFFFFF" size="small" />
            <Text style={styles.buttonLoadingText}>Verifying...</Text>
          </View>
        ) : (
          <Text style={styles.primaryButtonText}>Verify Code</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.resendButton}
        onPress={handleSendOtp}
        disabled={loading}
      >
        <Text style={styles.resendButtonText}>Resend Code</Text>
      </TouchableOpacity>
    </View>
  );

  // Step 3: Set New Password
  const renderPasswordStep = () => (
    <View style={styles.stepContainer}>
      <Text style={styles.stepTitle}>Set New Password</Text>
      <Text style={styles.stepSubtitle}>
        Create a new secure password for your account
      </Text>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>New Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Enter new password"
            placeholderTextColor="#9CA3AF"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            editable={!savingPassword}
          />
          <TouchableOpacity
            style={styles.eyeButton}
            onPress={() => setShowPassword(!showPassword)}
            disabled={savingPassword}
          >
            <Text style={styles.eyeIcon}>
              {showPassword ? '👁️' : '👁️‍🗨️'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.inputContainer}>
        <Text style={styles.label}>Confirm Password</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Confirm new password"
            placeholderTextColor="#9CA3AF"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showConfirmPassword}
            autoCapitalize="none"
            editable={!savingPassword}
          />
          <TouchableOpacity
            style={styles.eyeButton}
            onPress={() => setShowConfirmPassword(!showConfirmPassword)}
            disabled={savingPassword}
          >
            <Text style={styles.eyeIcon}>
              {showConfirmPassword ? '👁️' : '👁️‍🗨️'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity
        style={[
          styles.primaryButton,
          (!newPassword || !confirmPassword || savingPassword) && styles.primaryButtonDisabled
        ]}
        onPress={handleResetPassword}
        disabled={!newPassword || !confirmPassword || savingPassword}
      >
        {savingPassword ? (
          <View style={styles.buttonLoadingContainer}>
            <ActivityIndicator color="#FFFFFF" size="small" />
            <Text style={styles.buttonLoadingText}>Saving Password...</Text>
          </View>
        ) : (
          <Text style={styles.primaryButtonText}>Reset Password</Text>
        )}
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}
      >
        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity 
              style={styles.backButton}
              onPress={goBack}
              disabled={loading || savingPassword}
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

          {/* Progress Steps */}
          <View style={styles.progressContainer}>
            <View style={styles.progressStep}>
              <View style={[styles.progressCircle, currentStep >= 1 && styles.progressCircleActive]}>
                <Text style={[styles.progressText, currentStep >= 1 && styles.progressTextActive]}>
                  1
                </Text>
              </View>
              <Text style={styles.progressLabel}>Identify</Text>
            </View>
            
            <View style={[styles.progressLine, currentStep >= 2 && styles.progressLineActive]} />
            
            <View style={styles.progressStep}>
              <View style={[styles.progressCircle, currentStep >= 2 && styles.progressCircleActive]}>
                <Text style={[styles.progressText, currentStep >= 2 && styles.progressTextActive]}>
                  2
                </Text>
              </View>
              <Text style={styles.progressLabel}>Verify</Text>
            </View>
            
            <View style={[styles.progressLine, currentStep >= 3 && styles.progressLineActive]} />
            
            <View style={styles.progressStep}>
              <View style={[styles.progressCircle, currentStep >= 3 && styles.progressCircleActive]}>
                <Text style={[styles.progressText, currentStep >= 3 && styles.progressTextActive]}>
                  3
                </Text>
              </View>
              <Text style={styles.progressLabel}>Reset</Text>
            </View>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            {currentStep === 1 && renderInputStep()}
            {currentStep === 2 && renderOtpStep()}
            {currentStep === 3 && renderPasswordStep()}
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
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 32,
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
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  progressStep: {
    alignItems: 'center',
  },
  progressCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressCircleActive: {
    backgroundColor: '#3B82F6',
  },
  progressText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '600',
  },
  progressTextActive: {
    color: '#FFFFFF',
  },
  progressLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 8,
  },
  progressLineActive: {
    backgroundColor: '#3B82F6',
  },
  progressLabel: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '500',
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
  },
  stepContainer: {
    // Container for each step
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
    marginBottom: 8,
  },
  stepSubtitle: {
    fontSize: 15,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 20,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
    letterSpacing: -0.2,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: '#1E293B',
    fontSize: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    fontWeight: '500',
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
    fontSize: 16,
    fontWeight: '500',
  },
  eyeButton: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  eyeIcon: {
    fontSize: 18,
  },
  otpContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  otpInputsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  otpInput: {
    width: 45,
    height: 50,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    textAlign: 'center',
    color: '#1E293B',
    fontSize: 18,
    fontWeight: '600',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  primaryButton: {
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
  },
  primaryButtonDisabled: {
    backgroundColor: '#93C5FD',
    shadowOpacity: 0,
  },
  primaryButtonText: {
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
  resendButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  resendButtonText: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '600',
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

export default ForgotPasswordScreen;