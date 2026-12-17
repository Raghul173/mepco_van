import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ClipboardList,
  CreditCard,
  History,
  Home,
  IndianRupee,
  LayoutDashboard,
  MoreHorizontal,
  User,
  Users,
} from 'lucide-react-native';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { AdminDashboardScreen } from '../screens/admin/AdminDashboardScreen';
import { AdminMoreScreen } from '../screens/admin/AdminMoreScreen';
import { AdminPaymentsScreen } from '../screens/admin/AdminPaymentsScreen';
import { AdminRequestsScreen } from '../screens/admin/AdminRequestsScreen';
import { AdminStudentsScreen } from '../screens/admin/AdminStudentsScreen';
import { PickupStopsScreen } from '../screens/admin/PickupStopsScreen';
import { ReportsScreen } from '../screens/admin/ReportsScreen';
import { VanSettingsScreen } from '../screens/admin/VanSettingsScreen';
import { AuthScreen } from '../screens/auth/AuthScreen';
import { NotificationsScreen } from '../screens/shared/NotificationsScreen';
import { StudentHistoryScreen } from '../screens/student/StudentHistoryScreen';
import { StudentHomeScreen } from '../screens/student/StudentHomeScreen';
import { StudentPaymentsScreen } from '../screens/student/StudentPaymentsScreen';
import { StudentProfileScreen } from '../screens/student/StudentProfileScreen';

const AdminTab = createBottomTabNavigator();
const AdminMoreStack = createNativeStackNavigator();
const StudentTab = createBottomTabNavigator();
const StudentProfileStack = createNativeStackNavigator();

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
      <AdminMoreStack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Admin Notifications' }}
      />
    </AdminMoreStack.Navigator>
  );
}

function AdminTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(8, insets.bottom);
  return (
    <AdminTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 54 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <AdminTab.Screen
        name="Dashboard"
        component={AdminDashboardScreen}
        options={{
          tabBarIcon: ({ color, size }) => <LayoutDashboard size={size} color={color} />,
        }}
      />
      <AdminTab.Screen
        name="Students"
        component={AdminStudentsScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Users size={size} color={color} />,
        }}
      />
      <AdminTab.Screen
        name="Requests"
        component={AdminRequestsScreen}
        options={{
          tabBarIcon: ({ color, size }) => <ClipboardList size={size} color={color} />,
        }}
      />
      <AdminTab.Screen
        name="Payments"
        component={AdminPaymentsScreen}
        options={{
          tabBarIcon: ({ color, size }) => <IndianRupee size={size} color={color} />,
        }}
      />
      <AdminTab.Screen
        name="More"
        component={AdminMoreNavigator}
        options={{
          tabBarIcon: ({ color, size }) => <MoreHorizontal size={size} color={color} />,
        }}
      />
    </AdminTab.Navigator>
  );
}

function StudentProfileNavigator() {
  const { colors } = useTheme();
  return (
    <StudentProfileStack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#FFFFFF',
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <StudentProfileStack.Screen
        name="StudentProfileHome"
        component={StudentProfileScreen}
        options={{ headerShown: false }}
      />
      <StudentProfileStack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Notifications' }}
      />
    </StudentProfileStack.Navigator>
  );
}

function StudentTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(8, insets.bottom);
  return (
    <StudentTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.secondary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          height: 54 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <StudentTab.Screen
        name="Home"
        component={StudentHomeScreen}
        options={{
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <StudentTab.Screen
        name="Payments"
        component={StudentPaymentsScreen}
        options={{
          tabBarIcon: ({ color, size }) => <CreditCard size={size} color={color} />,
        }}
      />
      <StudentTab.Screen
        name="History"
        component={StudentHistoryScreen}
        options={{
          tabBarIcon: ({ color, size }) => <History size={size} color={color} />,
        }}
      />
      <StudentTab.Screen
        name="Profile"
        component={StudentProfileNavigator}
        options={{
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
    </StudentTab.Navigator>
  );
}

export function RootNavigator() {
  const { user } = useApp();
  return (
    <NavigationContainer>
      {!user ? <AuthScreen /> : user.role === 'admin' ? <AdminTabs /> : <StudentTabs />}
    </NavigationContainer>
  );
}
