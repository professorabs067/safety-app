import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { supabase, getDeviceId, logoutUserFromDevice } from '../lib/supabase';
import bcrypt from 'react-native-bcrypt';

const { width, height } = Dimensions.get('window');

const AuthScreen = ({ navigation }) => {
  const [employeeId, setEmployeeId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Optimized login status update - runs in background
  const updateLoginStatus = async (empId, isLoggedIn) => {
    try {
      const deviceId = await getDeviceId();
      
      if (isLoggedIn) {
        // Fast batch operations
        await Promise.all([
          supabase
            .from('registered')
            .update({ 
              is_logged_in: false,
              device_id: null,
              last_logout: new Date().toISOString()
            })
            .eq('device_id', deviceId),
          supabase
            .from('registered')
            .update({ 
              is_logged_in: true,
              device_id: deviceId,
              last_login: new Date().toISOString()
            })
            .eq('emp_id', empId)
        ]);
      }
      return true;
    } catch (error) {
      console.error('Login status update error:', error);
      return false;
    }
  };

  // Fast temporary password check
  const compareTemporaryPassword = (storedPassword, inputPassword) => {
    return storedPassword === inputPassword;
  };

  // Optimized bcrypt check with early returns
  const verifyPermanentPassword = (storedPassword, inputPassword) => {
    try {
      // Quick check for empty inputs
      if (!storedPassword || !inputPassword) return false;
      
      // Check if it's a bcrypt hash
      const isBcryptHash = storedPassword.startsWith('$2a$') || 
                          storedPassword.startsWith('$2b$') ||
                          storedPassword.startsWith('$2y$');
      
      if (isBcryptHash) {
        // Use bcrypt.compareSync - this is the secure but slow part
        return bcrypt.compareSync(inputPassword, storedPassword);
      } else {
        // Fast direct comparison for plain text
        return storedPassword === inputPassword;
      }
    } catch (error) {
      console.error('Password verification error:', error);
      return false;
    }
  };

  const handleLogin = async () => {
    if (!employeeId || !password) {
      Alert.alert('Error', 'Please enter both Employee ID and Password');
      return;
    }

    setLoading(true);
    
    try {
      console.log('🚀 Starting login process for:', employeeId);

      // Show immediate feedback
      Alert.alert('Signing In', 'Please wait while we verify your credentials...', [], { cancelable: false });

      // Step 1: Fast user lookup (this is quick)
      const { data: user, error } = await supabase
        .from('registered')
        .select('*')
        .eq('emp_id', employeeId.trim())
        .single();

      if (error || !user) {
        Alert.alert('Login Failed', 'Employee ID not found');
        setLoading(false);
        return;
      }

      console.log('✅ User found, starting password verification...');

      let isPasswordValid = false;
      
      // Step 2: Password verification (this might be slow for bcrypt)
      if (user.is_temporary_password) {
        // Fast temporary password check
        isPasswordValid = compareTemporaryPassword(user.password, password);
      } else {
        // This is where bcrypt happens - show progress
        console.log('🔄 Verifying encrypted password...');
        
        // Use setTimeout to keep UI responsive during bcrypt
        isPasswordValid = await new Promise((resolve) => {
          setTimeout(() => {
            const result = verifyPermanentPassword(user.password, password);
            resolve(result);
          }, 10);
        });
      }

      if (!isPasswordValid) {
        Alert.alert('Login Failed', 'Invalid password. Please try again.');
        setLoading(false);
        return;
      }

      console.log('✅ Login successful!');

      // Step 3: Handle successful login (fast operations)
      if (user.is_temporary_password) {
        Alert.alert(
          'Welcome!',
          `Welcome ${user.name}! Please set your permanent password to continue.`,
          [
            {
              text: 'Set Password',
              onPress: () => {
                navigation.navigate('ChangePasswordScreen', { 
                  userData: user,
                  isFirstLogin: true
                });
              }
            }
          ]
        );
      } else {
        // Start login status update in background (don't wait for it)
        updateLoginStatus(user.emp_id, true);
        
        Alert.alert('Success', `Welcome back, ${user.name}!`, [
          {
            text: 'Continue',
            onPress: () => {
              const userData = { 
                ...user, 
                is_logged_in: true,
                auth_id: user.auth_id 
              };
              
              // Fast navigation
              if (!user.detailscreen_submit) {
                navigation.navigate('DetailsScreen', { userData });
              } else {
                navigation.navigate('HomeScreen', { userData });
              }
            }
          }
        ]);
      }

    } catch (error) {
      console.error('Login process error:', error);
      Alert.alert('Error', 'An unexpected error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Alternative: Pre-warm bcrypt for faster subsequent checks
  const preWarmBcrypt = () => {
    // This runs in background to warm up the bcrypt library
    setTimeout(() => {
      try {
        bcrypt.compareSync('prewarm', '$2a$10$prewarmhashforperformance');
      } catch (e) {
        // Ignore errors, this is just for warming up
      }
    }, 1000);
  };

  // Call this on component mount to pre-warm
  React.useEffect(() => {
    preWarmBcrypt();
  }, []);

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
            <View style={styles.logoCircle}>
              <Text style={styles.logoIcon}>⚡</Text>
            </View>
            <Text style={styles.appName}>SafetyPro</Text>
            <Text style={styles.subtitle}>Construction Safety Portal</Text>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            <View style={styles.formHeader}>
              <Text style={styles.formTitle}>Welcome back</Text>
              <Text style={styles.formSubtitle}>Sign in to your account</Text>
            </View>

            {/* Input Fields */}
            <View style={styles.inputGroup}>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Employee ID</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your Employee ID"
                  placeholderTextColor="#9CA3AF"
                  value={employeeId}
                  onChangeText={setEmployeeId}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!loading}
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.label}>Password</Text>
                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Enter your password"
                    placeholderTextColor="#9CA3AF"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    editable={!loading}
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
            </View>

            {/* Remember Me & Forgot Password */}
            <View style={styles.utilityRow}>
              <TouchableOpacity 
                style={styles.rememberMe}
                onPress={() => setRememberMe(!rememberMe)}
                disabled={loading}
              >
                <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                  {rememberMe && <Text style={styles.checkmark}>✓</Text>}
                </View>
                <Text style={styles.rememberText}>Remember me</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                onPress={() => navigation.navigate('ForgotPasswordScreen')}
                disabled={loading}
              >
                <Text style={styles.forgotText}>Forgot password?</Text>
              </TouchableOpacity>
            </View>

            {/* Login Button */}
            <TouchableOpacity
              style={[
                styles.loginButton,
                (!employeeId || !password || loading) && styles.loginButtonDisabled
              ]}
              onPress={handleLogin}
              disabled={!employeeId || !password || loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.loginButtonText}>Sign In</Text>
              )}
            </TouchableOpacity>

            {/* Sign Up Link */}
            <View style={styles.signupContainer}>
              <Text style={styles.signupText}>New to SafetyPro? </Text>
              <TouchableOpacity 
                onPress={() => navigation.navigate('RegistrationScreen')}
                disabled={loading}
              >
                <Text style={styles.signupLink}>Create account</Text>
              </TouchableOpacity>
            </View>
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

// ... (styles remain exactly the same as previous version)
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
    paddingHorizontal: 24,
    paddingVertical: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 48,
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 8,
  },
  logoIcon: {
    fontSize: 28,
    color: '#FFFFFF',
  },
  appName: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1E293B',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '400',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 32,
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
    marginBottom: 32,
  },
  formTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 8,
  },
  formSubtitle: {
    fontSize: 15,
    color: '#64748B',
    fontWeight: '400',
  },
  inputGroup: {
    marginBottom: 24,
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
  utilityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  rememberMe: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    marginRight: 8,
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
  rememberText: {
    color: '#374151',
    fontSize: 14,
    fontWeight: '500',
  },
  forgotText: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '600',
  },
  loginButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 24,
  },
  loginButtonDisabled: {
    backgroundColor: '#93C5FD',
    shadowOpacity: 0,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  signupContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  signupText: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '400',
  },
  signupLink: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '600',
  },
  footer: {
    marginTop: 40,
    alignItems: 'center',
  },
  footerText: {
    color: '#94A3B8',
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '400',
  },
});

export default AuthScreen;