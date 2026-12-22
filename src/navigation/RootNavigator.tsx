import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  IndianRupee,
  LayoutDashboard,
  Settings,
  Users,
} from 'lucide-react-native';
import { NotchedTabBar } from '../components/NotchedTabBar';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { AdminDashboardScreen } from '../screens/admin/AdminDashboardScreen';
import { AdminMoreScreen } from '../screens/admin/AdminMoreScreen';
import { AdminPaymentsScreen } from '../screens/admin/AdminPaymentsScreen';
import { AdminStudentsScreen } from '../screens/admin/AdminStudentsScreen';
import { PickupStopsScreen } from '../screens/admin/PickupStopsScreen';
import { ReportsScreen } from '../screens/admin/ReportsScreen';
import { VanSettingsScreen } from '../screens/admin/VanSettingsScreen';
import { AuthScreen } from '../screens/auth/AuthScreen';

const AdminTab = createBottomTabNavigator();
const AdminMoreStack = createNativeStackNavigator();

function AdminMoreNavigator() {
  const { colors } = useTheme();
  return (
    <AdminMoreStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <AdminMoreStack.Screen
        name="AdminMoreHome"
        component={AdminMoreScreen}
        options={{ headerShown: false }}
      />
      <AdminMoreStack.Screen
        name="PickupStops"
        component={PickupStopsScreen}
        options={{ title: 'Pickup Stop Management' }}
      />
      <AdminMoreStack.Screen
        name="Reports"
        component={ReportsScreen}
        options={{ title: 'Reports' }}
      />
      <AdminMoreStack.Screen
        name="VanSettings"
        component={VanSettingsScreen}
        options={{ title: 'Owner Settings' }}
      />
    </AdminMoreStack.Navigator>
  );
}

function AdminTabs() {
  return (
    <AdminTab.Navigator
      tabBar={(props) => <NotchedTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <AdminTab.Screen
        name="Dashboard"
        component={AdminDashboardScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <LayoutDashboard size={size ?? 21} color={color} />
          ),
        }}
      />
      <AdminTab.Screen
        name="Students"
        component={AdminStudentsScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Users size={size ?? 21} color={color} />
          ),
        }}
      />
      <AdminTab.Screen
        name="Payments"
        component={AdminPaymentsScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <IndianRupee size={size ?? 21} color={color} />
          ),
        }}
      />
      <AdminTab.Screen
        name="Settings"
        component={AdminMoreNavigator}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Settings size={size ?? 21} color={color} />
          ),
        }}
      />
    </AdminTab.Navigator>
  );
}

export function RootNavigator() {
  const { user } = useApp();
  return (
    <NavigationContainer>
      {user?.role === 'admin' ? <AdminTabs /> : <AuthScreen />}
    </NavigationContainer>
  );
}
