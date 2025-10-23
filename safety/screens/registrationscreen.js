import React, { useState, useRef, useEffect } from 'react';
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
  Modal,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { supabase, getDeviceId } from '../lib/supabase';

const RegistrationScreen = ({ navigation }) => {
  const { width, height } = useWindowDimensions();
  const [formData, setFormData] = useState({
    name: '',
    contactDetails: '',
    emailId: '',
  });
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showOtpSection, setShowOtpSection] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [session, setSession] = useState(null);
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [deviceInfo, setDeviceInfo] = useState({
    deviceId: '',
    deviceName: '',
  });
  const [isGettingDeviceInfo, setIsGettingDeviceInfo] = useState(false);
  const otpInputs = useRef([]);

  // Get device information on component mount (for backend, not displayed)
  useEffect(() => {
    getDeviceInfo();
  }, []);

  const getDeviceInfo = async () => {
    try {
      setIsGettingDeviceInfo(true);
      console.log('Fetching device information...');
      
      // Use the centralized device ID function
      const deviceId = await getDeviceId();
      const deviceName = `${Platform.OS} Device`;
      
      console.log('Device ID:', deviceId);
      console.log('Device Name:', deviceName);
      
      setDeviceInfo({
        deviceId: deviceId,
        deviceName: deviceName,
      });
      
    } catch (error) {
      console.error('Error getting device info:', error);
      // Fallback device info
      const deviceId = await getDeviceId();
      setDeviceInfo({
        deviceId: deviceId,
        deviceName: 'Mobile Device',
      });
    } finally {
      setIsGettingDeviceInfo(false);
    }
  };

  const handleInputChange = (field, value) => {
    if (field === 'contactDetails') {
      const numbersOnly = value.replace(/[^0-9]/g, '');
      if (numbersOnly.length <= 10) {
        setFormData(prev => ({
          ...prev,
          [field]: numbersOnly
        }));
      }
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value
      }));
    }
  };

  const handleVerifyPhone = async () => {
    if (!formData.contactDetails || formData.contactDetails.length !== 10) {
      Alert.alert('Error', 'Please enter a valid 10-digit phone number');
      return;
    }

    setLoading(true);
    try {
      const phone = `+91${formData.contactDetails}`;
      
      console.log('Sending OTP to:', phone);
      
      // Send OTP using Supabase Auth
      const { data, error } = await supabase.auth.signInWithOtp({
        phone: phone,
        options: {
          channel: 'sms'
        }
      });

      if (error) {
        console.error('OTP send error:', error);
        if (error.message.includes('Phone number')) {
          Alert.alert('Error', 'Invalid phone number format');
        } else {
          Alert.alert('Error', `Failed to send OTP: ${error.message}`);
        }
        return;
      }

      setShowOtpSection(true);
      Alert.alert('OTP Sent', `Verification code sent to ${phone}`);
    } catch (error) {
      console.error('Error sending OTP:', error);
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
      const phone = `+91${formData.contactDetails}`;
      
      console.log('Verifying OTP for:', phone);
      
      // Verify OTP with Supabase
      const { data, error } = await supabase.auth.verifyOtp({
        phone: phone,
        token: enteredOtp,
        type: 'sms',
      });

      if (error) {
        console.error('OTP verification error:', error);
        Alert.alert('Error', `Invalid OTP: ${error.message}`);
        return;
      }

      if (data.session) {
        setSession(data.session);
        setPhoneVerified(true);
        setShowOtpSection(false);
        Alert.alert('Success', 'Phone number verified successfully!');
      }
    } catch (error) {
      console.error('Error verifying OTP:', error);
      Alert.alert('Error', 'Failed to verify OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Function to generate an 8-digit numeric temporary password
  const generateTemporaryPassword = () => {
    let tempPassword = '';
    for (let i = 0; i < 8; i++) {
      tempPassword += Math.floor(Math.random() * 10); // Generate random digit 0-9
    }
    return tempPassword;
  };

  const handleRegistration = async () => {
    if (!formData.name || !formData.contactDetails || !formData.emailId) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (!phoneVerified || !session) {
      Alert.alert('Error', 'Please verify your phone number first');
      return;
    }

    if (!agreedToTerms) {
      Alert.alert('Error', 'Please agree to Terms & Conditions');
      return;
    }

    setLoading(true);
    try {
      // ✅ Use the device info we already have (not displayed to user)
      if (!deviceInfo.deviceId) {
        await getDeviceInfo(); // Refresh if needed
      }

      console.log('Registering with device info:', deviceInfo);

      // Generate temporary password
      const tempPassword = generateTemporaryPassword();
      setTemporaryPassword(tempPassword);

      // ✅ Insert user data into Supabase with device info
      const { data, error } = await supabase
        .from('registered')
        .insert([
          {
            auth_id: session.user.id,
            name: formData.name.trim(),
            phone: formData.contactDetails,
            email: formData.emailId.toLowerCase().trim(),
            password: tempPassword,
            is_temporary_password: true,
            detailscreen_submit: false,
            is_logged_in: false, // Don't auto-login after registration
            device_id: deviceInfo.deviceId,
            device_name: deviceInfo.deviceName,
            created_at: new Date().toISOString(),
          }
        ])
        .select();

      if (error) {
        console.error('Database insert error:', error);
        
        if (error.code === '23505') { // Unique violation
          if (error.message.includes('phone')) {
            Alert.alert('Error', 'Phone number already registered');
          } else if (error.message.includes('email')) {
            Alert.alert('Error', 'Email already registered');
          } else {
            Alert.alert('Error', 'User already exists');
          }
        } else {
          Alert.alert('Error', `Registration failed: ${error.message}`);
        }
        return;
      }

      console.log('User created successfully with device info:', data);

      // Get the created record with generated emp_id
      const { data: userData, error: fetchError } = await supabase
        .from('registered')
        .select('emp_id, name, phone, device_id, device_name')
        .eq('auth_id', session.user.id)
        .single();

      if (fetchError) {
        console.error('Fetch error:', fetchError);
        Alert.alert('Error', 'Registration completed but failed to retrieve employee ID');
        return;
      }

      // After successful registration - DON'T auto-login
      Alert.alert(
        'Registration Successful!',
        `Welcome ${userData.name}!\n\nYour account has been created successfully.\n\n📋 Login Credentials:\nEmployee ID: ${userData.emp_id}\nTemporary Password: ${tempPassword}\n\n🔐 Please login with these credentials to continue.`,
        [
          {
            text: 'OK',
            onPress: async () => {
              // Important: Sign out from Supabase Auth session
              await supabase.auth.signOut();
              navigation.navigate('AuthScreen');
            }
          }
        ]
      );

    } catch (error) {
      console.error('Registration error:', error);
      Alert.alert('Error', 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const TermsAndConditionsModal = () => (
    <Modal
      visible={showTermsModal}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setShowTermsModal(false)}
    >
      <View style={styles.modalContainer}>
        <View style={[
          styles.modalContent,
          { maxWidth: width > 768 ? 600 : '90%' }
        ]}>
          <Text style={styles.modalTitle}>Terms & Conditions</Text>
          <ScrollView style={styles.termsContent}>
            <Text style={styles.termsText}>
              1. ACCEPTANCE OF TERMS{"\n\n"}
              By registering for MEIL Safety Pro, you agree to be bound by these Terms and Conditions.{"\n\n"}

              2. DEVICE REGISTRATION{"\n\n"}
              - Your device information will be recorded for security purposes{"\n"}
              - Each device is uniquely identified for account protection{"\n"}
              - Account access is tied to registered devices for enhanced security{"\n\n"}

              3. USER RESPONSIBILITIES{"\n\n"}
              - You must provide accurate and complete registration information{"\n"}
              - You are responsible for maintaining confidentiality of your account{"\n"}
              - You agree to use the app for legitimate safety management purposes only{"\n\n"}

              4. SAFETY COMPLIANCE{"\n\n"}
              - All safety protocols and procedures must be followed as per company policy{"\n"}
              - Immediate reporting of safety incidents is mandatory{"\n"}
              - Regular safety checks and audits must be documented through the app{"\n\n"}

              5. DATA PRIVACY{"\n\n"}
              - Personal and safety data will be stored securely{"\n"}
              - Device information is collected for security and authentication{"\n"}
              - Data may be used for safety analysis and improvement purposes{"\n\n"}

              6. INTELLECTUAL PROPERTY{"\n\n"}
              All app content, features, and functionality are owned by MEIL and are protected by international copyright laws.{"\n\n"}

              7. TERMINATION{"\n\n"}
              We may terminate or suspend access to the app immediately for violation of safety protocols or these terms.{"\n\n"}

              8. LIMITATION OF LIABILITY{"\n\n"}
              MEIL shall not be liable for any indirect, incidental, special, consequential or punitive damages.{"\n\n"}

              9. GOVERNING LAW{"\n\n"}
              These terms shall be governed by the laws of India.{"\n\n"}

              By checking the agreement box, you acknowledge that you have read, understood, and agree to be bound by these Terms and Conditions.
            </Text>
          </ScrollView>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => setShowTermsModal(false)}
          >
            <Text style={styles.closeButtonText}>I Understand</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  // Responsive calculations
  const isSmallScreen = width < 375;
  const isLargeScreen = width > 768;
  
  const responsivePadding = isSmallScreen ? 16 : isLargeScreen ? 32 : 24;
  const responsiveFontSize = (baseSize) => 
    isSmallScreen ? baseSize - 2 : isLargeScreen ? baseSize + 2 : baseSize;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}
      >
        <ScrollView 
          contentContainerStyle={[
            styles.scrollContent,
            { 
              paddingHorizontal: responsivePadding,
              paddingVertical: isSmallScreen ? 16 : 20,
              minHeight: height
            }
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={[
            styles.header,
            { marginBottom: isSmallScreen ? 24 : 32 }
          ]}>
            <View style={styles.headerTop}>
              <TouchableOpacity 
                style={styles.backButton}
                onPress={() => navigation.goBack()}
              >
                <Text style={styles.backButtonText}>←</Text>
              </TouchableOpacity>
              <View style={styles.logoContainer}>
                <View style={[
                  styles.logoCircle,
                  { 
                    width: isSmallScreen ? 40 : 48,
                    height: isSmallScreen ? 40 : 48 
                  }
                ]}>
                  <Text style={[
                    styles.logoIcon,
                    { fontSize: isSmallScreen ? 16 : 20 }
                  ]}>⚡</Text>
                </View>
                <Text style={[
                  styles.appName,
                  { fontSize: responsiveFontSize(18) }
                ]}>SafetyPro</Text>
              </View>
              <View style={[
                styles.placeholder,
                { width: isSmallScreen ? 32 : 40 }
              ]} />
            </View>
            <Text style={[
              styles.tagline,
              { fontSize: responsiveFontSize(16) }
            ]}>Employee Registration</Text>
          </View>

          <View style={[
            styles.formCard,
            { 
              padding: responsivePadding,
              marginBottom: isSmallScreen ? 16 : 20
            }
          ]}>
            <View style={[
              styles.formHeader,
              { marginBottom: isSmallScreen ? 24 : 32 }
            ]}>
              <Text style={[
                styles.formTitle,
                { fontSize: responsiveFontSize(24) }
              ]}>Create Account</Text>
              <Text style={[
                styles.formSubtitle,
                { fontSize: responsiveFontSize(15) }
              ]}>Join Safety Management System</Text>
            </View>
            
            <View style={styles.inputContainer}>
              <Text style={[
                styles.label,
                { fontSize: responsiveFontSize(14) }
              ]}>Full Name</Text>
              <TextInput
                style={[
                  styles.input,
                  { 
                    fontSize: responsiveFontSize(16),
                    paddingVertical: isSmallScreen ? 14 : 16
                  }
                ]}
                placeholder="Enter your full name"
                placeholderTextColor="#9CA3AF"
                value={formData.name}
                onChangeText={(value) => handleInputChange('name', value)}
                autoCapitalize="words"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={[
                styles.label,
                { fontSize: responsiveFontSize(14) }
              ]}>Phone Number</Text>
              <View style={styles.phoneContainer}>
                <View style={[
                  styles.countryCode,
                  { paddingVertical: isSmallScreen ? 14 : 16 }
                ]}>
                  <Text style={[
                    styles.countryCodeText,
                    { fontSize: responsiveFontSize(16) }
                  ]}>+91</Text>
                </View>
                <View style={styles.phoneInputWrapper}>
                  <TextInput
                    style={[
                      styles.phoneInput,
                      { 
                        fontSize: responsiveFontSize(16),
                        paddingVertical: isSmallScreen ? 14 : 16
                      }
                    ]}
                    placeholder="Enter 10-digit phone number"
                    placeholderTextColor="#9CA3AF"
                    value={formData.contactDetails}
                    onChangeText={(value) => handleInputChange('contactDetails', value)}
                    keyboardType="phone-pad"
                    maxLength={10}
                    editable={!phoneVerified}
                  />
                  {phoneVerified ? (
                    <View style={styles.verifiedBadge}>
                      <Text style={[
                        styles.verifiedText,
                        { fontSize: responsiveFontSize(12) }
                      ]}>✓ Verified</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={[
                        styles.verifyButton,
                        (formData.contactDetails.length !== 10 || loading) && styles.verifyButtonDisabled
                      ]}
                      onPress={handleVerifyPhone}
                      disabled={formData.contactDetails.length !== 10 || loading}
                    >
                      {loading ? (
                        <ActivityIndicator color="#FFFFFF" size="small" />
                      ) : (
                        <Text style={[
                          styles.verifyButtonText,
                          { fontSize: responsiveFontSize(12) }
                        ]}>Verify</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            </View>

            {showOtpSection && (
              <View style={[
                styles.otpContainer,
                { 
                  padding: isSmallScreen ? 16 : 20,
                  marginBottom: isSmallScreen ? 16 : 20
                }
              ]}>
                <Text style={[
                  styles.otpLabel,
                  { fontSize: responsiveFontSize(14) }
                ]}>Enter Verification Code</Text>
                <Text style={[
                  styles.otpSubtitle,
                  { fontSize: responsiveFontSize(12) }
                ]}>Sent to +91{formData.contactDetails}</Text>
                <View style={[
                  styles.otpInputsContainer,
                  { marginBottom: isSmallScreen ? 16 : 20 }
                ]}>
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <TextInput
                      key={index}
                      ref={ref => otpInputs.current[index] = ref}
                      style={[
                        styles.otpInput,
                        { 
                          width: isSmallScreen ? 40 : 45,
                          height: isSmallScreen ? 45 : 50,
                          fontSize: responsiveFontSize(18)
                        }
                      ]}
                      value={otp[index]}
                      onChangeText={(value) => handleOtpChange(value, index)}
                      onKeyPress={(e) => handleOtpKeyPress(e, index)}
                      keyboardType="number-pad"
                      maxLength={1}
                      selectTextOnFocus
                    />
                  ))}
                </View>
                <TouchableOpacity
                  style={[
                    styles.verifyOtpButton,
                    (otp.join('').length !== 6 || loading) && styles.verifyOtpButtonDisabled
                  ]}
                  onPress={verifyOtp}
                  disabled={otp.join('').length !== 6 || loading}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <Text style={[
                      styles.verifyOtpButtonText,
                      { fontSize: responsiveFontSize(16) }
                    ]}>Verify OTP</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.inputContainer}>
              <Text style={[
                styles.label,
                { fontSize: responsiveFontSize(14) }
              ]}>Email ID</Text>
              <TextInput
                style={[
                  styles.input,
                  { 
                    fontSize: responsiveFontSize(16),
                    paddingVertical: isSmallScreen ? 14 : 16
                  }
                ]}
                placeholder="Enter your email address"
                placeholderTextColor="#9CA3AF"
                value={formData.emailId}
                onChangeText={(value) => handleInputChange('emailId', value)}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {/* Device Information Section REMOVED */}

            <View style={[
              styles.termsContainer,
              { marginBottom: isSmallScreen ? 20 : 24 }
            ]}>
              <TouchableOpacity 
                style={styles.checkboxContainer}
                onPress={() => setAgreedToTerms(!agreedToTerms)}
              >
                <View style={[
                  styles.checkbox,
                  agreedToTerms && styles.checkboxChecked,
                  { 
                    width: isSmallScreen ? 18 : 20,
                    height: isSmallScreen ? 18 : 20
                  }
                ]}>
                  {agreedToTerms && <Text style={styles.checkmark}>✓</Text>}
                </View>
                <Text style={[
                  styles.termsText,
                  { fontSize: responsiveFontSize(14) }
                ]}>
                  I agree to the{' '}
                  <Text 
                    style={styles.termsLink}
                    onPress={() => setShowTermsModal(true)}
                  >
                    Terms & Conditions
                  </Text>{' '}
                  and{' '}
                  <Text 
                    style={styles.termsLink}
                    onPress={() => setShowTermsModal(true)}
                  >
                    Privacy Policy
                  </Text>
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.registerButton,
                (!formData.name || !formData.contactDetails || !formData.emailId || !phoneVerified || !agreedToTerms || isGettingDeviceInfo) && 
                styles.registerButtonDisabled
              ]}
              onPress={handleRegistration}
              disabled={!formData.name || !formData.contactDetails || !formData.emailId || !phoneVerified || !agreedToTerms || loading || isGettingDeviceInfo}
            >
              {loading ? (
                <View style={styles.buttonLoadingContainer}>
                  <ActivityIndicator color="#FFFFFF" size="small" />
                  <Text style={[
                    styles.buttonLoadingText,
                    { fontSize: responsiveFontSize(16) }
                  ]}>Registering...</Text>
                </View>
              ) : isGettingDeviceInfo ? (
                <View style={styles.buttonLoadingContainer}>
                  <ActivityIndicator color="#FFFFFF" size="small" />
                  <Text style={[
                    styles.buttonLoadingText,
                    { fontSize: responsiveFontSize(16) }
                  ]}>Preparing...</Text>
                </View>
              ) : (
                <Text style={[
                  styles.registerButtonText,
                  { fontSize: responsiveFontSize(16) }
                ]}>Complete Registration</Text>
              )}
            </TouchableOpacity>

            <View style={styles.loginRedirect}>
              <Text style={[
                styles.loginText,
                { fontSize: responsiveFontSize(14) }
              ]}>Already have an account? </Text>
              <TouchableOpacity onPress={() => navigation.goBack()}>
                <Text style={[
                  styles.loginLink,
                  { fontSize: responsiveFontSize(14) }
                ]}>Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={[
            styles.footer,
            { marginTop: isSmallScreen ? 24 : 32 }
          ]}>
            <Text style={[
              styles.footerText,
              { fontSize: responsiveFontSize(12) }
            ]}>
              © 2025 MEIL Construction • Building Safety
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      
      <TermsAndConditionsModal />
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
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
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
    color: '#FFFFFF',
  },
  appName: {
    fontWeight: '700',
    color: '#1E293B',
    letterSpacing: -0.5,
  },
  placeholder: {
    // Width set dynamically
  },
  tagline: {
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '400',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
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
  formHeader: {
    // MarginBottom set dynamically
  },
  formTitle: {
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
    marginBottom: 8,
  },
  formSubtitle: {
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '400',
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
    letterSpacing: -0.2,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 16,
    color: '#1E293B',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    fontWeight: '500',
  },
  phoneContainer: {
    flexDirection: 'row',
  },
  countryCode: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 16,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRightWidth: 0,
    justifyContent: 'center',
  },
  countryCodeText: {
    color: '#374151',
    fontWeight: '500',
  },
  phoneInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderLeftWidth: 0,
    paddingRight: 12,
  },
  phoneInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    color: '#1E293B',
    fontWeight: '500',
  },
  verifyButton: {
    backgroundColor: '#10B981',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  verifyButtonDisabled: {
    backgroundColor: '#A7F3D0',
    opacity: 0.6,
  },
  verifyButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  verifiedBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  verifiedText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  otpContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  otpLabel: {
    fontWeight: '600',
    color: '#374151',
    textAlign: 'center',
  },
  otpSubtitle: {
    color: '#64748B',
    textAlign: 'center',
  },
  otpInputsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  otpInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    textAlign: 'center',
    color: '#1E293B',
    fontWeight: '600',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  verifyOtpButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  verifyOtpButtonDisabled: {
    backgroundColor: '#93C5FD',
  },
  verifyOtpButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  termsContainer: {
    // MarginBottom set dynamically
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  checkbox: {
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxChecked: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  termsText: {
    color: '#374151',
    flex: 1,
    lineHeight: 20,
  },
  termsLink: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  registerButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 20,
  },
  registerButtonDisabled: {
    backgroundColor: '#93C5FD',
    shadowOpacity: 0,
  },
  registerButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  buttonLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLoadingText: {
    color: '#FFFFFF',
    fontWeight: '600',
    marginLeft: 8,
  },
  loginRedirect: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginText: {
    color: '#64748B',
  },
  loginLink: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
  },
  footerText: {
    color: '#94A3B8',
    textAlign: 'center',
    fontWeight: '400',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    maxHeight: '80%',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
    marginBottom: 16,
  },
  termsContent: {
    maxHeight: 400,
  },
  termsText: {
    color: '#374151',
    fontSize: 14,
    lineHeight: 20,
  },
  closeButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  closeButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default RegistrationScreen;