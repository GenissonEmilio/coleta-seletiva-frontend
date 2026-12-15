import type { LucideIcon } from 'lucide-react-native';
import { ArrowRight, FileText, GlassWater, Milk, Wrench } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme';
import { transicao } from './ui';

/**
 * Ondas orgânicas atrás dos painéis escuros (referência "Renew, Reuse, Recycle").
 * Puramente decorativas: ficam fora da árvore de acessibilidade e não recebem toques.
 */
export function Ondas({ cor = 'rgba(255, 255, 255, 0.07)' }: { cor?: string }) {
  return (
    <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 800 400" preserveAspectRatio="none">
        <Path fill={cor} d="M0 260 C 140 200 220 330 380 280 C 540 230 600 120 800 170 L 800 400 L 0 400 Z" />
        <Path fill={cor} d="M0 330 C 180 290 300 380 470 340 C 620 305 690 250 800 280 L 800 400 L 0 400 Z" />
        <Path fill={cor} d="M520 0 C 560 70 650 90 700 60 C 750 30 780 40 800 60 L 800 0 Z" />
      </Svg>
    </View>
  );
}

/** Linhas de relevo (curvas de nível) ao fundo de painéis claros, como na referência 05. */
export function LinhasRelevo({ cor }: { cor: string }) {
  const linhas = [0, 1, 2, 3, 4, 5, 6];
  return (
    <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox="0 0 800 400" preserveAspectRatio="none">
        {linhas.map((n) => (
          <Path key={n} fill="none" stroke={cor} strokeWidth={1.5}
            d={`M${-40 + n * 30} 420 C ${120 + n * 40} ${300 - n * 25} ${260 + n * 30} ${380 - n * 30} ${420 + n * 20} ${220 - n * 22} S ${700 + n * 10} ${60 - n * 8} ${840} ${40 + n * 26}`} />
        ))}
      </Svg>
    </View>
  );
}

/** Curva que recorta a borda de baixo de um painel, como os cortes das referências. */
export function RecorteCurvo({ cor }: { cor: string }) {
  return (
    <View pointerEvents="none" aria-hidden style={styles.recorte}>
      <Svg width="100%" height="100%" viewBox="0 0 800 60" preserveAspectRatio="none">
        <Path fill={cor} d="M0 60 L0 30 C 200 70 420 0 800 36 L 800 60 Z" />
      </Svg>
    </View>
  );
}

type Peca = { rotulo: string; icone: LucideIcon; fundo: string; texto: string; giro: number };

// Cores do padrão brasileiro de coleta seletiva (Resolução CONAMA nº 275/2001).
const pecas: Peca[] = [
  { rotulo: 'Papel', icone: FileText, fundo: '#1f5fae', texto: '#ffffff', giro: -5 },
  { rotulo: 'Plástico', icone: Milk, fundo: '#c53030', texto: '#ffffff', giro: 4 },
  { rotulo: 'Vidro', icone: GlassWater, fundo: '#2b8452', texto: '#ffffff', giro: 3 },
  { rotulo: 'Metal', icone: Wrench, fundo: '#f2c230', texto: '#1c1c1c', giro: -4 },
];

function PecaMosaico({ peca, compacto }: { peca: Peca; compacto?: boolean }) {
  const { rotulo, icone: Icone, fundo, texto, giro } = peca;
  const { estilo, eventos } = useEndireitar(giro);
  const tamanho = compacto ? 60 : 132;
  return (
    <Pressable {...eventos} accessible={false}>
      <Animated.View style={[styles.peca, { width: tamanho, height: tamanho, backgroundColor: fundo }, estilo]}>
        <Icone size={compacto ? 20 : 40} color={texto} strokeWidth={1.8} />
        <Text style={[styles.pecaRotulo, { color: texto, fontSize: compacto ? 10 : 15 }]}>{rotulo}</Text>
      </Animated.View>
    </Pressable>
  );
}

/** Mosaico de peças inclinadas com as cores da coleta seletiva, no lugar das fotos das referências. */
export function MosaicoMateriais({ compacto }: { compacto?: boolean }) {
  return (
    <View aria-hidden style={[styles.mosaico, compacto ? styles.mosaicoCompacto : styles.mosaicoAmplo]}>
      {pecas.map((peca) => <PecaMosaico key={peca.rotulo} peca={peca} compacto={compacto} />)}
    </View>
  );
}

/** Desloca suavemente na horizontal enquanto `ativo` (seta que avança ao passar o mouse). */
export function useAvanco(ativo: boolean, distancia = 5) {
  const deslocamento = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(deslocamento, {
      toValue: ativo ? distancia : 0, duration: 180, useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [ativo, distancia, deslocamento]);
  return { transform: [{ translateX: deslocamento }] };
}

/**
 * Peça inclinada que, ao receber o mouse, balança e fica reta; ao sair, volta à inclinação.
 * Devolve o estilo animado e os eventos de mouse para o Pressable.
 */
export function useEndireitar(inclinacao: number) {
  const [sobre, setSobre] = useState(false);
  const giro = useRef(new Animated.Value(inclinacao)).current;
  useEffect(() => {
    const nativo = Platform.OS !== 'web';
    if (sobre) {
      Animated.spring(giro, { toValue: 0, friction: 3, tension: 120, useNativeDriver: nativo }).start();
    } else {
      Animated.timing(giro, { toValue: inclinacao, duration: 220, useNativeDriver: nativo }).start();
    }
  }, [sobre, inclinacao, giro]);
  const rotate = giro.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] });
  return {
    estilo: { transform: [{ rotate }] },
    eventos: { onHoverIn: () => setSobre(true), onHoverOut: () => setSobre(false) },
  };
}

/** Botão em pílula clara com seta em círculo; ao passar o mouse a seta avança e o círculo fica verde. */
export function BotaoSeta({ label, onPress }: { label: string; onPress: () => void }) {
  const { width } = useWindowDimensions();
  const [sobre, setSobre] = useState(false);
  const avanco = useAvanco(sobre);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      onHoverIn={() => setSobre(true)} onHoverOut={() => setSobre(false)}
      style={({ pressed }) => [styles.botao, width < 340 && styles.botaoEstreito, transicao, sobre && styles.botaoSobre, pressed && styles.pressionado]}>
      <Text style={[styles.botaoTexto, width < 340 && styles.botaoTextoEstreito]}>{label}</Text>
      <View style={[styles.botaoSeta, transicao, sobre && styles.botaoSetaSobre]}>
        <Animated.View style={avanco}><ArrowRight size={18} color="#ffffff" /></Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  recorte: { position: 'absolute', left: 0, right: 0, bottom: -1, height: 40 },
  mosaico: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  mosaicoAmplo: { width: 300, gap: 18 },
  mosaicoCompacto: { gap: 10, flexWrap: 'nowrap' },
  peca: {
    borderRadius: 16, alignItems: 'center', justifyContent: 'center', gap: 4,
    boxShadow: '0 10px 24px rgba(0, 0, 0, 0.25)', borderWidth: 3, borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  pecaRotulo: { fontWeight: '800', letterSpacing: 0.3 },
  botao: {
    alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52,
    paddingLeft: 22, paddingRight: 6, borderRadius: 999, backgroundColor: '#ffffff',
  },
  botaoTexto: { flexShrink: 1, color: colors.text, fontSize: 16, fontWeight: '700' },
  botaoEstreito: { gap: 8, paddingLeft: 16 },
  botaoTextoEstreito: { fontSize: 14 },
  botaoSeta: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: colors.nav,
    alignItems: 'center', justifyContent: 'center',
  },
  botaoSobre: { boxShadow: '0 8px 20px rgba(0, 0, 0, 0.25)' },
  botaoSetaSobre: { backgroundColor: colors.primary },
  pressionado: { opacity: 0.85 },
});
