import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from './src/context/SessionContext';
import AppNavigator from './src/navigation/AppNavigator';

export default function App() {
  return <SafeAreaProvider>
    <StatusBar style="dark" />
    <SessionProvider><AppNavigator /></SessionProvider>
  </SafeAreaProvider>;
}
