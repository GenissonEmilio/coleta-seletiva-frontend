import { Fragment } from 'react';
import type { NavigationProp } from '@react-navigation/native';
import { ChevronRight, CircleUser, House, Menu } from 'lucide-react-native';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../context/SessionContext';
import { colors } from '../theme';
import { useEndireitar } from '../components/decoracao';
import { Marca } from './BarraNavegacao';
import type { RootTabs } from './AppNavigator';
import { usePassosDaRota } from './trilha';
import type { Passo } from './trilha';

type Props = {
  rota: keyof RootTabs;
  rotulo: string;
  navigation: NavigationProp<RootTabs>;
  desktop: boolean;
  /** Celular: abre a gaveta do menu hambúrguer. */
  abrirMenu: () => void;
};

const perfis = { ADMINISTRADOR: 'Administrador', MORADOR: 'Morador', OPERADOR: 'Operador' } as const;

function iniciais(nome: string) {
  return nome.split(/\s+/).filter(Boolean).slice(0, 2).map((parte) => parte[0]?.toUpperCase()).join('');
}

/** Atalho para a conta no canto direito do cabeçalho, como o avatar da referência. */
function AtalhoConta({ navigation, compacto }: { navigation: NavigationProp<RootTabs>; compacto: boolean }) {
  const { contexto } = useSession();
  return (
    <Pressable onPress={() => navigation.navigate('Conta')} style={styles.atalho} hitSlop={compacto ? 4 : 0}
      accessibilityRole="button" accessibilityLabel={contexto ? `Abrir a conta de ${contexto.nome}` : 'Acessar a área da conta'}>
      {contexto && !compacto ? (
        <View style={styles.atalhoTexto}>
          <Text style={styles.atalhoNome} numberOfLines={1}>{contexto.nome}</Text>
          <Text style={styles.atalhoPerfil}>{perfis[contexto.tipo]}</Text>
        </View>
      ) : null}
      <View style={[styles.avatar, compacto && styles.avatarEscuro]}>
        {contexto
          ? <Text style={[styles.avatarTexto, compacto && styles.avatarTextoEscuro]}>{iniciais(contexto.nome)}</Text>
          : <CircleUser size={20} color={compacto ? colors.navAccent : colors.forest} />}
      </View>
    </Pressable>
  );
}

/** Peça inclinada com a casa, no estilo do mosaico; ao passar o mouse, balança e fica reta. Volta ao Início. */
function PecaInicio({ abrir }: { abrir?: () => void }) {
  const { estilo, eventos } = useEndireitar(-6);
  return (
    <Pressable {...eventos} onPress={abrir} disabled={!abrir}
      accessibilityRole={abrir ? 'link' : undefined} accessibilityLabel={abrir ? 'Voltar para Início' : undefined}
      aria-hidden={abrir ? undefined : true} style={({ pressed }) => pressed && styles.pressionado}>
      <Animated.View style={[styles.peca, estilo]}>
        <House size={19} color="#ffffff" strokeWidth={2.2} />
      </Animated.View>
    </Pressable>
  );
}

/** Caminho de pão: cada passo anterior volta um nível; o último é a posição atual. */
function CaminhoDePao({ passos }: { passos: Passo[] }) {
  const [inicio, ...resto] = passos;
  return (
    <View accessibilityRole="navigation" aria-label="Caminho de navegação" style={styles.trilha}>
      <PecaInicio abrir={inicio?.abrir} />
      {resto.length === 0 ? (
        <Text style={styles.lema} aria-current="page" numberOfLines={1}>
          Pequenas escolhas, <Text style={styles.realce}>novos destinos.</Text>
        </Text>
      ) : resto.map((passo, indice) => {
        const atual = indice === resto.length - 1;
        return (
          <Fragment key={`${indice}-${passo.rotulo}`}>
            <ChevronRight size={18} color={colors.muted} strokeWidth={2.4} />
            {passo.abrir && !atual ? (
              <Pressable onPress={passo.abrir} accessibilityRole="link" accessibilityLabel={`Voltar para ${passo.rotulo}`}
                style={({ pressed }) => [styles.passo, pressed && styles.passoAtivo]}>
                <Text style={styles.passoLink} numberOfLines={1}>{passo.rotulo}</Text>
              </Pressable>
            ) : (
              <View style={styles.passo} aria-current={atual ? 'page' : undefined}>
                <Text style={styles.passoAtual} numberOfLines={1}>{passo.rotulo}</Text>
              </View>
            )}
          </Fragment>
        );
      })}
    </View>
  );
}

/**
 * Cabeçalho fixo de todas as telas. No desktop, caminho de pão e acesso à conta; no celular,
 * menu hambúrguer e marca na faixa escura e, logo abaixo, só o nome da tela atual (menos na Início).
 */
export default function Cabecalho({ rota, rotulo, navigation, desktop, abrirMenu }: Props) {
  const insets = useSafeAreaInsets();
  const publicados = usePassosDaRota(rota);
  const passos: Passo[] = rota === 'Inicio'
    ? [{ rotulo: 'Início' }]
    : [{ rotulo: 'Início', abrir: () => navigation.navigate('Inicio') }, ...(publicados ?? [{ rotulo }])];

  if (desktop) {
    return (
      <View style={styles.desktop}>
        <CaminhoDePao passos={passos} />
        <AtalhoConta navigation={navigation} compacto={false} />
      </View>
    );
  }

  return (
    <View>
      <View style={[styles.celular, { paddingTop: insets.top + 10 }]}>
        <View style={styles.inicioCelular}>
          <Pressable onPress={abrirMenu} accessibilityRole="button" accessibilityLabel="Abrir menu"
            style={({ pressed }) => [styles.hamburguer, pressed && styles.pressionado]}>
            <Menu size={24} color={colors.navAccent} strokeWidth={2.4} />
          </Pressable>
          <Marca />
        </View>
        <AtalhoConta navigation={navigation} compacto />
      </View>
      {/* A Início já abre com o próprio título; a faixa só repetiria o nome. */}
      {rota === 'Inicio' ? null : (
        <View style={styles.faixaTitulo}>
          <Text accessibilityRole="header" testID="titulo-da-tela" style={styles.tituloCelular} numberOfLines={1}>
            {passos[passos.length - 1]?.rotulo}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  desktop: {
    height: 80, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16,
    paddingHorizontal: 40, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  celular: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 10, backgroundColor: colors.nav,
  },
  inicioCelular: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hamburguer: {
    width: 44, height: 44, marginLeft: -6, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
  },
  // No celular não há espaço para o caminho inteiro: mostra só onde a pessoa está.
  faixaTitulo: {
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.surface,
    borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  tituloCelular: { color: colors.text, fontSize: 16, fontWeight: '800' },
  trilha: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, minWidth: 0 },
  peca: {
    width: 38, height: 38, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#ffffff',
    boxShadow: '0 4px 10px rgba(31, 107, 67, 0.3)', marginRight: 6,
  },
  pressionado: { opacity: 0.8 },
  lema: { color: colors.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  realce: { color: colors.primary, fontStyle: 'italic' },
  passo: { justifyContent: 'center', minHeight: 36, paddingHorizontal: 6, borderRadius: 8, flexShrink: 1, minWidth: 0 },
  passoAtivo: { backgroundColor: colors.primarySoft },
  passoLink: { color: colors.primary, fontSize: 17, fontWeight: '800', fontStyle: 'italic' },
  passoAtual: { color: colors.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  atalho: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  atalhoTexto: { alignItems: 'flex-end', maxWidth: 220 },
  atalhoNome: { color: colors.text, fontSize: 15, fontWeight: '700' },
  atalhoPerfil: { color: colors.muted, fontSize: 13 },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primarySoft, borderWidth: 1,
    borderColor: colors.accent, alignItems: 'center', justifyContent: 'center',
  },
  avatarEscuro: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.navActive, borderColor: colors.navActive },
  avatarTexto: { color: colors.forest, fontSize: 15, fontWeight: '800' },
  avatarTextoEscuro: { color: colors.navAccent, fontSize: 13 },
});
