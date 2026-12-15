import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from './src/context/SessionContext';
import AppNavigator from './src/navigation/AppNavigator';
import './src/fonte';
import './src/favicon';

export default function App() {
  return <SafeAreaProvider>
    <StatusBar style="light" />
    <SessionProvider><AppNavigator /></SessionProvider>
  </SafeAreaProvider>;
}
