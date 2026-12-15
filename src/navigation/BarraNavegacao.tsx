import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import type { LucideIcon } from 'lucide-react-native';
import { ChevronLeft, Recycle } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';

type Props = BottomTabBarProps & {
  lateral: boolean;
  ocultas: ReadonlySet<string>;
  rotulos: Record<string, string>;
  icones: Record<string, LucideIcon>;
  tamanhoRotulo: number;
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

const larguraAberta = 248;
const larguraRecolhida = 82;

/**
 * Navegação no estilo da referência: barra lateral escura em altura total no desktop
 * e barra inferior escura no celular. Rotas ocultas continuam acessíveis pelos botões das telas.
 */
export default function BarraNavegacao({
  state, descriptors, navigation, lateral, ocultas, rotulos, icones, tamanhoRotulo,
}: Props) {
  const insets = useSafeAreaInsets();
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
  const principais = lateral ? visiveis.filter((rota) => rota.name !== 'Conta') : visiveis;
  const rodape = lateral ? visiveis.filter((rota) => rota.name === 'Conta') : [];

  const [sobreItem, setSobreItem] = useState<string | null>(null);

  function item(rota: (typeof state.routes)[number]) {
    const ativo = state.routes[state.index]?.key === rota.key;
    const rotulo = descriptors[rota.key]?.options.title ?? rotulos[rota.name] ?? rota.name;
    const Icone = icones[rota.name];
    const cor = ativo ? colors.navAccent : lateral ? colors.navMuted : colors.navMuted;
    const abrir = () => {
      const evento = navigation.emit({ type: 'tabPress', target: rota.key, canPreventDefault: true });
      if (!ativo && !evento.defaultPrevented) navigation.navigate(rota.name, rota.params);
    };

    return (
      <Pressable key={rota.key} onPress={abrir} accessibilityRole="tab" aria-selected={ativo}
        onHoverIn={() => setSobreItem(rota.key)} onHoverOut={() => setSobreItem((atual) => atual === rota.key ? null : atual)}
        accessibilityLabel={`Navegar para ${rotulos[rota.name] ?? rotulo}`}
        style={({ pressed }) => [
          lateral ? styles.itemLateral : styles.itemInferior,
          lateral && ativo && styles.itemLateralAtivo,
          pressed && styles.pressionado,
        ]}>
        {lateral && ativo ? <View style={styles.marcador} /> : null}
        <View style={!lateral && ativo ? styles.iconeAtivoInferior : undefined}>
          {Icone ? <Icone size={lateral ? 22 : 21} color={cor} strokeWidth={ativo ? 2.4 : 2} /> : null}
        </View>
        {soIcones ? null : (
          <Animated.View style={lateral ? [styles.rotuloCaixa, { opacity: opacidadeRotulo }] : undefined}>
            <Text numberOfLines={1} style={[
              lateral ? styles.rotuloLateral : [styles.rotuloInferior, { fontSize: tamanhoRotulo }],
              { color: ativo ? colors.navAccent : lateral ? colors.navText : colors.navMuted },
              ativo && styles.rotuloAtivo,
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

  return (
    <View accessibilityRole="tablist" style={[styles.inferior, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {principais.map(item)}
    </View>
  );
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
  inferior: { flexDirection: 'row', backgroundColor: colors.nav, paddingTop: 8, paddingHorizontal: 4 },
  itemInferior: { flex: 1, minWidth: 0, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4 },
  iconeAtivoInferior: { backgroundColor: colors.navActive, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 3 },
  rotuloInferior: { fontWeight: '600', textAlign: 'center' },
  pressionado: { opacity: 0.75 },
});
