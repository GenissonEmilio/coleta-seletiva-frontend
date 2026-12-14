import React from 'react';
import { Text, useWindowDimensions } from 'react-native';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../context/SessionContext';
import InicioScreen from '../screens/InicioScreen';
import ConsultaPublicaScreen from '../screens/ConsultaPublicaScreen';
import SolicitacoesScreen from '../screens/SolicitacoesScreen';
import NovaSolicitacaoScreen from '../screens/NovaSolicitacaoScreen';
import ContaScreen from '../screens/ContaScreen';
import MateriaisScreen from '../screens/MateriaisScreen';
import MoradoresScreen from '../screens/MoradoresScreen';
import OperadoresScreen from '../screens/OperadoresScreen';
import PontosScreen from '../screens/PontosScreen';
import { colors } from '../theme';

export type RootTabs = {
  Inicio: undefined;
  ConsultaPublica: undefined;
  NovaSolicitacao: { pontoId: number };
  Solicitacoes: { id?: number } | undefined;
  Materiais: undefined;
  Pontos: undefined;
  Operadores: undefined;
  Moradores: undefined;
  Conta: undefined;
};

const Tabs = createBottomTabNavigator<RootTabs>();

const labels = {
  Inicio: 'Início',
  ConsultaPublica: 'Consulta pública',
  NovaSolicitacao: 'Nova solicitação',
  Solicitacoes: 'Solicitações',
  Materiais: 'Materiais',
  Pontos: 'Pontos',
  Operadores: 'Operadores',
  Moradores: 'Moradores',
  Conta: 'Conta',
};

const icons = {
  Inicio: '⌂',
  ConsultaPublica: '⌕',
  NovaSolicitacao: '+',
  Solicitacoes: '☷',
  Materiais: '♻',
  Pontos: '⌖',
  Operadores: '♙',
  Moradores: '♧',
  Conta: '◉',
};

export default function AppNavigator() {
  const { contexto, sessionKey } = useSession();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const desktop = width >= 900;

  return (
    <NavigationContainer
      key={sessionKey}
      theme={{
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          primary: colors.primary,
          background: colors.background,
          card: colors.surface,
          text: colors.text,
          border: colors.border,
        },
      }}
      linking={{
        prefixes: ['coleta-seletiva://'],
        config: {
          screens: {
            Inicio: '',
            ConsultaPublica: 'consulta',
            NovaSolicitacao: { path: 'solicitar/:pontoId', parse: { pontoId: Number } },
            Solicitacoes: { path: 'solicitacoes/:id?', parse: { id: Number } },
            Materiais: 'materiais',
            Pontos: 'pontos',
            Operadores: 'operadores',
            Moradores: 'moradores',
            Conta: 'conta',
          },
        },
      }}
    >
      <Tabs.Navigator
        screenOptions={({ route }) => ({
          title: labels[route.name],
          headerTitle: () => (
            <Text style={{ color: colors.primary, fontSize: 23, fontWeight: '800', letterSpacing: -1 }}>
              coleta<Text style={{ color: colors.muted }}>.</Text>
            </Text>
          ),
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.surface },
          tabBarPosition: desktop ? 'left' : 'bottom',
          tabBarLabelPosition: desktop ? 'beside-icon' : 'below-icon',
          tabBarActiveTintColor: colors.primary,
          tabBarAccessibilityLabel: `Navegar para ${labels[route.name]}`,
          tabBarInactiveTintColor: colors.muted,
          tabBarActiveBackgroundColor: colors.primarySoft,
          tabBarStyle: desktop
            ? { width: 220, minWidth: 220, borderRightWidth: 1, padding: 12 }
            : {
                height: 76 + insets.bottom,
                paddingTop: 6,
                paddingBottom: Math.max(insets.bottom, 8),
              },
          tabBarItemStyle: { borderRadius: 10, marginVertical: 3 },
          tabBarLabelStyle: { fontSize: width < 390 ? (contexto?.tipo === 'ADMINISTRADOR' ? 9 : 10) : 12, fontWeight: '600' },
          tabBarIcon: ({ color }) => (
            <Text style={{ color, fontSize: 23 }}>{icons[route.name]}</Text>
          ),
          sceneStyle: { backgroundColor: colors.background },
        })}
      >
        <Tabs.Screen name="Inicio" component={InicioScreen} />
        <Tabs.Screen name="ConsultaPublica" component={ConsultaPublicaScreen}
          options={{ tabBarItemStyle: { display: 'none' }, tabBarButton: () => null }} />

        {contexto ? (
          <Tabs.Screen name="Solicitacoes" component={SolicitacoesScreen}
            options={{ tabBarItemStyle: { display: 'none' }, tabBarButton: () => null }} />
        ) : null}

        {contexto?.tipo === 'MORADOR' ? (
          <Tabs.Screen name="NovaSolicitacao" component={NovaSolicitacaoScreen}
            options={{ tabBarItemStyle: { display: 'none' }, tabBarButton: () => null }} />
        ) : null}

        {contexto?.tipo === 'ADMINISTRADOR' ? (
          <Tabs.Screen name="Materiais" component={MateriaisScreen} />
        ) : null}

        {contexto?.tipo === 'ADMINISTRADOR' ? (
          <Tabs.Screen name="Pontos" component={PontosScreen} />
        ) : null}

        {contexto?.tipo === 'ADMINISTRADOR' ? (
          <Tabs.Screen name="Operadores" component={OperadoresScreen} />
        ) : null}

        {contexto?.tipo === 'ADMINISTRADOR' || contexto?.tipo === 'MORADOR' ? (
          <Tabs.Screen
            name="Moradores"
            component={MoradoresScreen}
            options={{ title: contexto.tipo === 'MORADOR' ? 'Meus dados' : 'Moradores' }}
          />
        ) : null}

        <Tabs.Screen name="Conta" component={ContaScreen} />
      </Tabs.Navigator>
    </NavigationContainer>
  );
}