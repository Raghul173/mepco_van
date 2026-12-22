import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from './src/context/AppContext';
import { BlurOverlayProvider } from './src/context/BlurOverlayContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { RootNavigator } from './src/navigation/RootNavigator';

function MainApp() {
  const { isDark } = useTheme();
  return (
    <BlurOverlayProvider>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <RootNavigator />
    </BlurOverlayProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppProvider>
          <MainApp />
        </AppProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
