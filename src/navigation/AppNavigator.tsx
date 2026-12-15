import { useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import type { LucideIcon } from 'lucide-react-native';
import {
  ChartColumn, CircleUser, ClipboardList, HardHat, House, MapPin, Plus, Recycle, Search, Users,
} from 'lucide-react-native';
import BarraNavegacao from './BarraNavegacao';
import Cabecalho from './Cabecalho';
import { TrilhaProvider } from './trilha';
import { useSession } from '../context/SessionContext';
import InicioScreen from '../screens/InicioScreen';
import ConsultaPublicaScreen from '../screens/ConsultaPublicaScreen';
import SolicitacoesScreen from '../screens/SolicitacoesScreen';
import NovaSolicitacaoScreen from '../screens/NovaSolicitacaoScreen';
import ContaScreen from '../screens/ContaScreen';
import IndicadoresScreen from '../screens/IndicadoresScreen';
import MateriaisScreen from '../screens/MateriaisScreen';
import MoradoresScreen from '../screens/MoradoresScreen';
import OperadoresScreen from '../screens/OperadoresScreen';
import PontosScreen from '../screens/PontosScreen';
import { colors } from '../theme';

export type RootTabs = {
  Inicio: undefined;
  ConsultaPublica: { pontoId?: number } | undefined;
  NovaSolicitacao: { pontoId: number };
  Solicitacoes: { id?: number } | undefined;
  Indicadores: undefined;
  Materiais: undefined;
  Pontos: undefined;
  Operadores: undefined;
  Moradores: undefined;
  Conta: undefined;
};

const Tabs = createBottomTabNavigator<RootTabs>();

const labels = {
  Inicio: 'Início',
  ConsultaPublica: 'Consultar pontos de coleta',
  NovaSolicitacao: 'Nova solicitação',
  Solicitacoes: 'Solicitações',
  Indicadores: 'Indicadores',
  Materiais: 'Materiais',
  Pontos: 'Pontos',
  Operadores: 'Operadores',
  Moradores: 'Moradores',
  Conta: 'Conta',
};

const icons: Record<keyof RootTabs, LucideIcon> = {
  Inicio: House,
  ConsultaPublica: Search,
  NovaSolicitacao: Plus,
  Solicitacoes: ClipboardList,
  Indicadores: ChartColumn,
  Materiais: Recycle,
  Pontos: MapPin,
  Operadores: HardHat,
  Moradores: Users,
  Conta: CircleUser,
};

// Toda tela nova entra no menu (gaveta no celular, barra lateral no desktop). Só ficam de fora as que
// exigem dados de outra tela: a nova solicitação precisa de um ponto já escolhido.
const ocultas: ReadonlySet<string> = new Set<keyof RootTabs>(['NovaSolicitacao']);


export default function AppNavigator() {
  const { contexto, sessionKey } = useSession();
  const { width } = useWindowDimensions();
  const desktop = width >= 900;
  const [menuAberto, setMenuAberto] = useState(false);
  // Ao alargar a janela até o desktop, a gaveta dá lugar à barra lateral.
  useEffect(() => { if (desktop) setMenuAberto(false); }, [desktop]);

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
            ConsultaPublica: { path: 'consulta/:pontoId?', parse: { pontoId: Number } },
            NovaSolicitacao: { path: 'solicitar/:pontoId', parse: { pontoId: Number } },
            Solicitacoes: { path: 'solicitacoes/:id?', parse: { id: Number } },
            Indicadores: 'indicadores',
            Materiais: 'materiais',
            Pontos: 'pontos',
            Operadores: 'operadores',
            Moradores: 'moradores',
            Conta: 'conta',
          },
        },
      }}
    >
      <TrilhaProvider>
      <Tabs.Navigator
        backBehavior="history"
        tabBar={(props) => (
          <BarraNavegacao {...props} lateral={desktop} ocultas={ocultas} rotulos={labels} icones={icons}
            menuAberto={menuAberto} fecharMenu={() => setMenuAberto(false)} />
        )}
        screenOptions={({ route, navigation }) => ({
          title: labels[route.name],
          tabBarPosition: desktop ? 'left' : 'bottom',
          header: () => (
            <Cabecalho rota={route.name} rotulo={labels[route.name]} navigation={navigation} desktop={desktop}
              abrirMenu={() => setMenuAberto(true)} />
          ),
          sceneStyle: { backgroundColor: colors.background },
        })}
      >
        <Tabs.Screen name="Inicio" component={InicioScreen} />
        <Tabs.Screen name="ConsultaPublica" component={ConsultaPublicaScreen} options={{ title: 'Consultar pontos' }} />

        {contexto ? (
          <Tabs.Screen
            name="Solicitacoes"
            component={SolicitacoesScreen}
            options={{ title: contexto.tipo === 'MORADOR' ? 'Minhas solicitações' : 'Solicitações' }}
          />
        ) : null}

        {contexto?.tipo === 'MORADOR' ? (
          <Tabs.Screen name="NovaSolicitacao" component={NovaSolicitacaoScreen} />
        ) : null}

        {contexto?.tipo === 'ADMINISTRADOR' ? (
          <Tabs.Screen name="Indicadores" component={IndicadoresScreen} />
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
      </TrilhaProvider>
    </NavigationContainer>
  );
}
