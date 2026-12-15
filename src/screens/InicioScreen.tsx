import { Animated, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { LucideIcon } from 'lucide-react-native';
import { Droplets, Layers, MapPin } from 'lucide-react-native';
import type { RootTabs } from '../navigation/AppNavigator';
import { Button, Notice, Screen } from '../components/ui';
import { BotaoSeta, LinhasRelevo, MosaicoMateriais, Ondas, RecorteCurvo, useEndireitar } from '../components/decoracao';
import { useSession } from '../context/SessionContext';
import { colors, shadow } from '../theme';

type Destino = 'ConsultaPublica' | 'Conta' | 'Solicitacoes';

export default function InicioScreen() {
  const { contexto, enderecoSelecionado } = useSession();
  const navigation = useNavigation<BottomTabNavigationProp<RootTabs>>();
  const { width } = useWindowDimensions();

  // Os botões abrem sempre o começo de cada área (a busca, a lista), nunca um detalhe deixado aberto.
  function abrir(destino: Destino) {
    if (destino === 'ConsultaPublica') navigation.navigate('ConsultaPublica', { pontoId: undefined });
    else if (destino === 'Solicitacoes') navigation.navigate('Solicitacoes', { id: undefined });
    else navigation.navigate(destino);
  }

  // Sem conta, o convite é entrar. Com conta, o botão leva às solicitações, que não ficam no menu.
  const acaoConta = contexto
    ? { label: 'Consultar solicitações', onPress: () => abrir('Solicitacoes') }
    : { label: 'Entrar ou criar conta', onPress: () => abrir('Conta') };

  return <Screen title={contexto ? `Olá, ${contexto.nome.split(' ')[0]}.` : 'Pequenas escolhas. Novos destinos.'}
    subtitle="Coleta seletiva para cuidar do que vem depois.">
    <View style={[styles.destaque, { padding: width < 600 ? 24 : 40 }]}>
      <Ondas />
      <View style={[styles.destaqueConteudo, width >= 900 && styles.destaqueLinha]}>
        <View style={styles.destaqueTexto}>
          <Text style={styles.etiquetaClara}>CUIDAR TAMBÉM É SEPARAR</Text>
          <Text style={[styles.destaqueTitulo, { fontSize: width < 600 ? 32 : 48, lineHeight: width < 600 ? 38 : 54 }]}>
            Dê um <Text style={styles.destaqueRealce}>novo destino</Text>{'\n'}aos recicláveis.
          </Text>
          <Text style={styles.destaqueCorpo}>Pessoas, materiais e cuidado com a cidade. Tudo começa com a organização da coleta.</Text>
          <BotaoSeta label="Encontrar um ponto" onPress={() => abrir('ConsultaPublica')} />
        </View>
        <MosaicoMateriais compacto={width < 900} />
      </View>
    </View>

    <ComoParticipar largura={width} acao={acaoConta} />

    <View style={styles.faixa}>
      <Ondas cor="rgba(255, 255, 255, 0.08)" />
      <Text style={styles.etiquetaClara}>CUIDADO EM CADA ETAPA</Text>
      <Text style={styles.faixaTitulo}>Uma cidade mais circular.</Text>
      <Text style={styles.faixaTexto}>Organizar a coleta ajuda a dar continuidade ao ciclo dos materiais e valoriza o trabalho de quem recolhe.</Text>
      <RecorteCurvo cor={colors.background} />
    </View>
    {enderecoSelecionado ? <Notice tone="success" message={`Endereço escolhido: ${enderecoSelecionado.resumo}`} /> : null}
  </Screen>;
}

type PassoParticipar = { numero: string; titulo: string; texto: string; icone: LucideIcon; giro: number };

const passos: PassoParticipar[] = [
  { numero: '01', titulo: 'Separe', texto: 'Cada material conta. Separe os recicláveis por tipo.', icone: Layers, giro: -2 },
  { numero: '02', titulo: 'Limpe e seque', texto: 'Mantenha-os limpos e secos e siga as orientações de preparo de cada material.', icone: Droplets, giro: 1.5 },
  { numero: '03', titulo: 'Entregue', texto: 'Leve a um ponto de coleta ou peça o recolhimento, quando o ponto oferecer.', icone: MapPin, giro: -1 },
];

/** Cartão de passo levemente inclinado; ao passar o mouse, fica reto (mesmo efeito das peças). */
function CartaoPasso({ passo, deslocamento, amplo }: { passo: PassoParticipar; deslocamento: number; amplo: boolean }) {
  // Em telas estreitas a inclinação cai pela metade, para o cartão não parecer torto.
  const { estilo, eventos } = useEndireitar(amplo ? passo.giro : passo.giro / 2);
  const Icone = passo.icone;
  return (
    <Pressable {...eventos} accessible={false} style={{ marginLeft: deslocamento }}>
      <Animated.View style={[styles.passo, estilo]}>
        <View style={styles.passoIcone}><Icone size={22} color={colors.navAccent} strokeWidth={2} /></View>
        <View style={styles.passoTexto}>
          <Text style={styles.etiqueta}>PASSO {passo.numero}</Text>
          <Text style={styles.passoTitulo}>{passo.titulo}</Text>
          <Text style={styles.corpo}>{passo.texto}</Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/**
 * "Como participar" no estilo da referência 05: painel areia com linhas de relevo e os passos
 * em cartões escalonados e inclinados. No celular, os cartões ficam empilhados sem deslocamento.
 */
function ComoParticipar({ largura, acao }: { largura: number; acao: { label: string; onPress: () => void } }) {
  const amplo = largura >= 1100;
  return (
    <View style={[styles.participar, { padding: largura < 600 ? 24 : 40 }]}>
      <LinhasRelevo cor={colors.sandLine} />
      <View style={[styles.participarConteudo, amplo && styles.participarLinha]}>
        <View style={[styles.participarTexto, amplo && styles.participarTextoAmplo]}>
          <Text style={styles.etiqueta}>COMO PARTICIPAR</Text>
          <Text style={[styles.participarTitulo, { fontSize: largura < 600 ? 28 : 36, lineHeight: largura < 600 ? 34 : 42 }]}
            accessibilityRole="header">
            Três passos para o material <Text style={styles.participarRealce}>voltar ao ciclo.</Text>
          </Text>
          <Text style={styles.corpo}>Separar em casa é o que permite que papel, plástico, vidro e metal virem matéria-prima de novo.</Text>
          <View style={styles.participarAcao}><Button label={acao.label} onPress={acao.onPress} /></View>
        </View>
        <View style={styles.participarPassos}>
          {passos.map((passo, indice) => (
            <CartaoPasso key={passo.numero} passo={passo} amplo={amplo} deslocamento={amplo ? indice * 48 : 0} />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  destaque: { backgroundColor: colors.deep, borderRadius: 28, overflow: 'hidden', ...shadow },
  destaqueConteudo: { gap: 28 },
  destaqueLinha: { flexDirection: 'row', alignItems: 'center' },
  destaqueTexto: { flex: 1, minWidth: 0, gap: 16 },
  etiquetaClara: { color: '#cfe9d9', fontSize: 11, letterSpacing: 1.6, fontWeight: '700' },
  destaqueTitulo: { color: '#ffffff', fontWeight: '800', letterSpacing: -1.2 },
  destaqueRealce: { color: colors.navAccent, fontStyle: 'italic' },
  destaqueCorpo: { color: '#e6efe9', fontSize: 16, lineHeight: 25, maxWidth: 520 },
  participar: { backgroundColor: colors.sand, borderRadius: 28, overflow: 'hidden', marginTop: 8 },
  participarConteudo: { gap: 28 },
  participarLinha: { flexDirection: 'row', alignItems: 'center', gap: 48 },
  participarTexto: { gap: 12 },
  participarTextoAmplo: { flex: 0.8 },
  participarTitulo: { color: colors.text, fontWeight: '800', letterSpacing: -0.8 },
  participarRealce: { color: colors.primary, fontStyle: 'italic' },
  participarAcao: { alignSelf: 'flex-start', marginTop: 4 },
  participarPassos: { flex: 1, gap: 16 },
  etiqueta: { color: colors.forest, fontSize: 11, fontWeight: '700', letterSpacing: 1.4 },
  passo: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 16, maxWidth: 560, padding: 20,
    backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.sandLine,
    boxShadow: '0 8px 20px rgba(34, 57, 45, 0.08)',
  },
  passoIcone: {
    width: 52, height: 52, borderRadius: 26, backgroundColor: colors.deep,
    alignItems: 'center', justifyContent: 'center',
  },
  passoTexto: { flex: 1, minWidth: 0, gap: 4 },
  passoTitulo: { color: colors.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.3 },
  corpo: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  faixa: {
    backgroundColor: colors.forest, borderRadius: 28, overflow: 'hidden', alignItems: 'center',
    paddingHorizontal: 24, paddingTop: 40, paddingBottom: 64, gap: 10,
  },
  faixaTitulo: { color: '#ffffff', fontSize: 30, fontWeight: '800', letterSpacing: -0.6, textAlign: 'center' },
  faixaTexto: { color: '#e6efe9', fontSize: 16, lineHeight: 24, textAlign: 'center', maxWidth: 560 },
});
