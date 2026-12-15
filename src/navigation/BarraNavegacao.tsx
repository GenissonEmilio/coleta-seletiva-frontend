import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import type { LucideIcon } from 'lucide-react-native';
import { ChevronLeft, Recycle, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

type Props = BottomTabBarProps & {
  lateral: boolean;
  ocultas: ReadonlySet<string>;
  rotulos: Record<string, string>;
  icones: Record<string, LucideIcon>;
  /** Celular: a gaveta do menu hambúrguer, aberta pelo botão do cabeçalho. */
  menuAberto: boolean;
  fecharMenu: () => void;
};

/** Marca do app: usada no topo da barra lateral e no cabeçalho do celular. Recolhida, só o símbolo. */
export function Marca({ soSimbolo, opacidadeTexto }: { soSimbolo?: boolean; opacidadeTexto?: Animated.AnimatedInterpolation<number> }) {
  return (
    <View style={styles.marca} accessibilityRole="header" accessibilityLabel="Coleta seletiva">
      <View style={styles.marcaIcone}><Recycle size={20} color={colors.navAccent} strokeWidth={2.2} /></View>
      {soSimbolo ? null : (
        <Animated.View style={[styles.marcaTexto, opacidadeTexto && { opacity: opacidadeTexto }]}>
          <Text numberOfLines={1} style={styles.marcaNome}>coleta</Text>
          <Text numberOfLines={1} style={styles.marcaComplemento}>seletiva</Text>
        </Animated.View>
      )}
    </View>
  );
}

// A escolha de recolher o menu é lembrada entre visitas no navegador.
const chaveRecolhido = 'coleta:menu-recolhido';

function lerRecolhido() {
  if (Platform.OS !== 'web') return false;
  try { return globalThis.localStorage?.getItem(chaveRecolhido) === '1'; } catch { return false; }
}

function guardarRecolhido(valor: boolean) {
  if (Platform.OS !== 'web') return;
  try { globalThis.localStorage?.setItem(chaveRecolhido, valor ? '1' : '0'); } catch { /* sem armazenamento: só não lembra */ }
}

/** Botão redondo encaixado na borda da barra lateral: recolhe (só ícones) ou expande de novo. */
function BotaoRecolher({ recolhido, alternar, progresso }: {
  recolhido: boolean; alternar: () => void; progresso: Animated.Value;
}) {
  const [sobre, setSobre] = useState(false);
  // A seta gira junto com a barra: aponta para dentro quando aberta e para fora quando recolhida.
  const rotate = progresso.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '0deg'] });
  return (
    <Pressable onPress={alternar} onHoverIn={() => setSobre(true)} onHoverOut={() => setSobre(false)}
      accessibilityRole="button" aria-expanded={!recolhido}
      accessibilityLabel={recolhido ? 'Expandir menu lateral' : 'Recolher menu lateral'}
      style={({ pressed }) => [styles.recolher, sobre && styles.recolherSobre, pressed && styles.pressionado]}>
      <Animated.View style={{ transform: [{ rotate }] }}>
        <ChevronLeft size={16} color={sobre ? colors.nav : colors.navAccent} strokeWidth={2.6} />
      </Animated.View>
    </Pressable>
  );
}

/**
 * Gaveta do menu hambúrguer no celular: desliza da esquerda sobre um véu escuro.
 * Fecha pelo X, tocando fora, pelo botão Voltar do Android ou ao escolher um destino.
 */
function Gaveta({ aberta, fechar, itens, rodape }: {
  aberta: boolean; fechar: () => void; itens: ReactNode; rodape: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const largura = Math.min(300, Math.round(width * 0.84));
  const progresso = useRef(new Animated.Value(0)).current;
  // Continua montada durante a animação de saída e some só no fim.
  const [montada, setMontada] = useState(aberta);

  useEffect(() => {
    if (aberta) setMontada(true);
    const animacao = Animated.timing(progresso, {
      toValue: aberta ? 1 : 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web',
    });
    animacao.start(({ finished }) => { if (finished && !aberta) setMontada(false); });
    return () => animacao.stop();
  }, [aberta, progresso]);

  if (!montada) return null;
  const translateX = progresso.interpolate({ inputRange: [0, 1], outputRange: [-largura, 0] });

  return (
    <Modal visible transparent animationType="none" onRequestClose={fechar} statusBarTranslucent>
      <View style={styles.gavetaFundo}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.veu, { opacity: progresso }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={fechar} accessibilityRole="button" accessibilityLabel="Fechar menu" />
        </Animated.View>
        <Animated.View accessibilityViewIsModal aria-label="Menu" style={[styles.gaveta, {
          width: largura, paddingTop: insets.top + 14, paddingBottom: Math.max(insets.bottom, 16), transform: [{ translateX }],
        }]}>
          <View style={styles.gavetaTopo}>
            <Marca />
            <Pressable onPress={fechar} accessibilityRole="button" accessibilityLabel="Fechar menu"
              style={({ pressed }) => [styles.gavetaFechar, pressed && styles.pressionado]}>
              <X size={22} color={colors.navText} />
            </Pressable>
          </View>
          <View accessibilityRole="tablist" style={styles.lista}>{itens}</View>
          <View style={styles.espaco} />
          <View style={styles.rodape}>{rodape}</View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const larguraAberta = 248;
const larguraRecolhida = 82;

/**
 * Navegação no estilo da referência: barra lateral escura em altura total no desktop
 * e, no celular, a mesma lista numa gaveta (menu hambúrguer). Rotas ocultas continuam
 * acessíveis pelos botões das telas.
 */
export default function BarraNavegacao({
  state, descriptors, navigation, lateral, ocultas, rotulos, icones, menuAberto, fecharMenu,
}: Props) {
  const { height } = useWindowDimensions();
  const [recolhido, setRecolhido] = useState(lerRecolhido);
  // Os nomes continuam na tela durante a animação de recolher e somem só no fim.
  const [rotulosVisiveis, setRotulosVisiveis] = useState(!recolhido);
  const progresso = useRef(new Animated.Value(recolhido ? 0 : 1)).current;
  useEffect(() => {
    if (!recolhido) setRotulosVisiveis(true);
    const animacao = Animated.timing(progresso, {
      toValue: recolhido ? 0 : 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: false,
    });
    animacao.start(({ finished }) => { if (finished && recolhido) setRotulosVisiveis(false); });
    return () => animacao.stop();
  }, [recolhido, progresso]);
  const alternar = () => setRecolhido((atual) => { guardarRecolhido(!atual); return !atual; });
  const soIcones = lateral && !rotulosVisiveis;
  const largura = progresso.interpolate({ inputRange: [0, 1], outputRange: [larguraRecolhida, larguraAberta] });
  const opacidadeRotulo = progresso.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0, 1] });
  const visiveis = state.routes.filter((rota) => !ocultas.has(rota.name));
  const principais = visiveis.filter((rota) => rota.name !== 'Conta');
  const rodape = visiveis.filter((rota) => rota.name === 'Conta');

  const [sobreItem, setSobreItem] = useState<string | null>(null);

  function item(rota: (typeof state.routes)[number]) {
    const ativo = state.routes[state.index]?.key === rota.key;
    const rotulo = descriptors[rota.key]?.options.title ?? rotulos[rota.name] ?? rota.name;
    const Icone = icones[rota.name];
    const cor = ativo ? colors.navAccent : colors.navMuted;
    const abrir = () => {
      if (!lateral) fecharMenu();
      const evento = navigation.emit({ type: 'tabPress', target: rota.key, canPreventDefault: true });
      if (evento.defaultPrevented) return;
      // O menu sempre abre a tela na lista: zera o que estava aberto (ponto ou solicitação) e,
      // se a tela já está ativa, só age quando há um detalhe aberto para fechar.
      const parametros = rota.params ?? {};
      const detalheAberto = Object.values(parametros).some((valor) => valor !== undefined);
      const limpos = Object.fromEntries(Object.keys(parametros).map((chave) => [chave, undefined]));
      if (!ativo || detalheAberto) navigation.navigate(rota.name, limpos);
    };

    return (
      <Pressable key={rota.key} onPress={abrir} accessibilityRole="tab" aria-selected={ativo}
        onHoverIn={() => setSobreItem(rota.key)} onHoverOut={() => setSobreItem((atual) => atual === rota.key ? null : atual)}
        accessibilityLabel={`Navegar para ${rotulos[rota.name] ?? rotulo}`}
        style={({ pressed }) => [
          lateral ? styles.itemLateral : styles.itemGaveta,
          ativo && styles.itemLateralAtivo,
          pressed && styles.pressionado,
        ]}>
        {ativo ? <View style={styles.marcador} /> : null}
        {Icone ? <Icone size={22} color={cor} strokeWidth={ativo ? 2.4 : 2} /> : null}
        {soIcones ? null : (
          <Animated.View style={[styles.rotuloCaixa, lateral && { opacity: opacidadeRotulo }]}>
            <Text numberOfLines={1} style={[
              styles.rotuloLateral, { color: ativo ? colors.navAccent : colors.navText }, ativo && styles.rotuloAtivo,
            ]}>{rotulo}</Text>
          </Animated.View>
        )}
        {soIcones && sobreItem === rota.key ? (
          <View pointerEvents="none" aria-hidden style={styles.balao}>
            <Text numberOfLines={1} style={styles.balaoTexto}>{rotulo}</Text>
          </View>
        ) : null}
      </Pressable>
    );
  }

  if (lateral) {
    return (
      <Animated.View accessibilityRole="tablist" style={[styles.lateral, { width: largura, minHeight: height }]}>
        <View style={styles.lateralTopo}>
          <Marca soSimbolo={soIcones} opacidadeTexto={opacidadeRotulo} />
        </View>
        <View style={styles.lista}>{principais.map(item)}</View>
        <View style={styles.espaco} />
        {rodape.length ? <View style={styles.rodape}>{rodape.map(item)}</View> : null}
        <BotaoRecolher recolhido={recolhido} alternar={alternar} progresso={progresso} />
      </Animated.View>
    );
  }

  return <Gaveta aberta={menuAberto} fechar={fecharMenu} itens={principais.map(item)} rodape={rodape.map(item)} />;
}

const styles = StyleSheet.create({
  marca: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  marcaTexto: { flexShrink: 1, minWidth: 0, overflow: 'hidden' },
  marcaIcone: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: colors.navAccent,
    alignItems: 'center', justifyContent: 'center',
  },
  marcaNome: { color: colors.navText, fontSize: 20, fontWeight: '800', letterSpacing: -0.5, lineHeight: 22 },
  marcaComplemento: { color: colors.navMuted, fontSize: 13, fontWeight: '600', letterSpacing: 0.4, lineHeight: 16 },
  // zIndex: o balão do menu recolhido e o botão da borda passam por cima do conteúdo da tela.
  lateral: { backgroundColor: colors.nav, paddingBottom: 24, zIndex: 2 },
  // O símbolo da marca e os ícones ficam na mesma coluna (centro a 41 px), aberta ou recolhida,
  // para nada pular durante a animação; a largura recolhida (82 px) é o dobro desse centro.
  lateralTopo: { height: 96, justifyContent: 'center', paddingLeft: 21, paddingRight: 16, marginBottom: 12, overflow: 'hidden' },
  recolher: {
    position: 'absolute', top: 34, right: -14, width: 28, height: 28, borderRadius: 14,
    backgroundColor: colors.nav, borderWidth: 2, borderColor: colors.navAccent,
    alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
  },
  recolherSobre: { backgroundColor: colors.navAccent },
  lista: { gap: 2 },
  espaco: { flex: 1 },
  rodape: { borderTopWidth: 1, borderTopColor: colors.navActive, paddingTop: 12 },
  itemLateral: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 30, paddingRight: 16 },
  rotuloCaixa: { flexShrink: 1, minWidth: 0, overflow: 'hidden' },
  // Nome do item ao passar o mouse com o menu recolhido.
  balao: {
    position: 'absolute', left: 76, zIndex: 10, backgroundColor: colors.nav, borderRadius: 8,
    paddingHorizontal: 12, paddingVertical: 7, boxShadow: '0 4px 14px rgba(0, 0, 0, 0.25)',
  },
  balaoTexto: { color: colors.navText, fontSize: 14, fontWeight: '700' },
  itemLateralAtivo: { backgroundColor: colors.navActive },
  marcador: { position: 'absolute', left: 0, top: 10, bottom: 10, width: 4, borderTopRightRadius: 4,
    borderBottomRightRadius: 4, backgroundColor: colors.navAccent },
  rotuloLateral: { fontSize: 16, fontWeight: '600' },
  rotuloAtivo: { fontWeight: '800' },
  gavetaFundo: { flex: 1 },
  veu: { backgroundColor: 'rgba(10, 14, 12, 0.55)' },
  gaveta: {
    position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: colors.nav,
    borderTopRightRadius: 20, borderBottomRightRadius: 20, boxShadow: '6px 0 24px rgba(0, 0, 0, 0.3)',
  },
  gavetaTopo: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingLeft: 21, paddingRight: 12, marginBottom: 20,
  },
  gavetaFechar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  itemGaveta: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 30, paddingRight: 16 },
  pressionado: { opacity: 0.75 },
});
