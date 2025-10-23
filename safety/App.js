import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AuthScreen from './screens/authscreen';
import RegistrationScreen from './screens/registrationscreen';
import DetailsScreen from './screens/detailsscreen';
import HomeScreen from './screens/homescreen';
import ChangePasswordScreen from './screens/ChangePasswordScreen';
import Splash from './screens/Splash';
import ForgotPasswordScreen from './screens/ForgetPasswordScreen';
import ReportsPage from './screens/ReportsPage';
import SafetyObservationScreen from './screens/SafetyObservationScreen';
import DailyTrainingTalk from './screens/DailyTrainingTalk'; // Add this import
import InductionTrainingScreen from './screens/InductionTrainingScreen';
import SpecialTechnicalTraining from './screens/SpecialTechnicalTraining';
import SafetyAdvisorTraining from './screens/SafetyAdvisorTraining';
import PEPTalk from './screens/PEPTalk';
import StopWorkOrderScreen from './screens/StopWorkOrderScreen';
import FirstAidCase from './screens/FirstAidCase';
import NearMissReport from './screens/NearMissReport';
import NotificationsScreen from './screens/NotificationsScreen';
import ResolvedReports from './screens/ResolvedReports';
import DangerousOccurrence from './screens/DangerousOccurrence';
import SICMeeting from './screens/SICMeeting';
import GoodPracticeScreen from './screens/GoodPracticeScreen';
import UserProfilePage from './screens/UserProfilePage';
// import NotificationsScreen from './screens/NotificationsScreen';

const Stack = createStackNavigator();

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Stack.Navigator 
          initialRouteName="Splash"
          screenOptions={{
            headerShown: false,
            cardStyle: { backgroundColor: '#F8FAFC' },
            gestureEnabled: true,
            animationEnabled: true,
            cardShadowEnabled: true,
          }}
        >
          <Stack.Screen 
            name="Splash" 
            component={Splash}
            options={{ gestureEnabled: false }}
          />
          <Stack.Screen 
            name="AuthScreen" 
            component={AuthScreen}
            options={{ gestureEnabled: false }}
          />
          <Stack.Screen 
            name="RegistrationScreen" 
            component={RegistrationScreen}
          />
          <Stack.Screen 
            name="DetailsScreen" 
            component={DetailsScreen}
            options={{ gestureEnabled: false }}
          />
          <Stack.Screen 
            name="HomeScreen" 
            component={HomeScreen}
            options={{ gestureEnabled: false }}
          />
          <Stack.Screen 
            name="ChangePasswordScreen" 
            component={ChangePasswordScreen}
            options={{ gestureEnabled: false }}
          />
          <Stack.Screen 
            name="ForgotPasswordScreen" 
            component={ForgotPasswordScreen}
          />
          <Stack.Screen 
            name="SafetyObservationScreen" 
            component={SafetyObservationScreen}
          />
          <Stack.Screen 
            name="ReportsPage" 
            component={ReportsPage}
            options={{ headerShown: false }}
          />
          {/* Add DailyTrainingTalk Screen */}
          <Stack.Screen 
            name="DailyTrainingTalk" 
            component={DailyTrainingTalk}
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="InductionTrainingScreen" 
            component={InductionTrainingScreen}
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="SpecialTechnicalTraining" 
            component={SpecialTechnicalTraining}
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="SafetyAdvisorTraining" 
            component={SafetyAdvisorTraining}
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="PEPTalk" 
            component={PEPTalk}
            options={{ headerShown: false }}
          />
           <Stack.Screen 
            name="StopWorkOrderScreen" 
            component={StopWorkOrderScreen}
            options={{ headerShown: false }}
          />
           <Stack.Screen 
            name="FirstAidCase" 
            component={FirstAidCase}
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="NearMissReport" 
            component={NearMissReport}
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="NotificationsScreen" 
            component={NotificationsScreen}
            options={{ headerShown: false }}
          />
                  <Stack.Screen 
          name="ResolvedReports" 
          component={ResolvedReports}
          options={{ headerShown: false }}
        />
          <Stack.Screen 
          name="DangerousOccurrence" 
          component={DangerousOccurrence}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="SICMeeting" 
          component={SICMeeting}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="GoodPracticeScreen" 
          component={GoodPracticeScreen}
          options={{ headerShown: false }}
        />
        <Stack.Screen 
          name="UserProfilePage" 
          component={UserProfilePage}
          options={{ headerShown: false }}
        />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}