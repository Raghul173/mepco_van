import React from 'react';
import { StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  IndianRupee,
  LayoutDashboard,
  MoreHorizontal,
  Users,
} from 'lucide-react-native';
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
import { NotificationsScreen } from '../screens/shared/NotificationsScreen';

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
      <AdminMoreStack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: 'Admin Notifications' }}
      />
    </AdminMoreStack.Navigator>
  );
}

function DockIcon({
  focused,
  children,
}: {
  focused: boolean;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.dockPill,
        focused && { backgroundColor: colors.primary },
      ]}
    >
      {children}
    </View>
  );
}

function AdminTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(12, insets.bottom + 6);

  return (
    <AdminTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          position: 'absolute',
          left: 20,
          right: 20,
          bottom: bottomOffset,
          height: 64,
          borderRadius: 32,
          backgroundColor: colors.card,
          borderTopWidth: 1,
          borderWidth: 1,
          borderColor: colors.border,
          paddingTop: 6,
          paddingBottom: 6,
          shadowColor: '#0EA5E9',
          shadowOpacity: 0.16,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700', marginTop: 2 },
      }}
    >
      <AdminTab.Screen
        name="Dashboard"
        component={AdminDashboardScreen}
        options={{
          tabBarIcon: ({ focused, color }) => (
            <DockIcon focused={focused}>
              <LayoutDashboard size={19} color={focused ? colors.white : color} />
            </DockIcon>
          ),
        }}
      />
      <AdminTab.Screen
        name="Students"
        component={AdminStudentsScreen}
        options={{
          tabBarIcon: ({ focused, color }) => (
            <DockIcon focused={focused}>
              <Users size={19} color={focused ? colors.white : color} />
            </DockIcon>
          ),
        }}
      />
      <AdminTab.Screen
        name="Payments"
        component={AdminPaymentsScreen}
        options={{
          tabBarIcon: ({ focused, color }) => (
            <DockIcon focused={focused}>
              <IndianRupee size={19} color={focused ? colors.white : color} />
            </DockIcon>
          ),
        }}
      />
      <AdminTab.Screen
        name="More"
        component={AdminMoreNavigator}
        options={{
          tabBarIcon: ({ focused, color }) => (
            <DockIcon focused={focused}>
              <MoreHorizontal size={19} color={focused ? colors.white : color} />
            </DockIcon>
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

const styles = StyleSheet.create({
  dockPill: {
    width: 44,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
