import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { ChevronDown, Clock, House, MapPin, Phone } from 'lucide-react-native';
import {
  Badge, Button, Card, EmptyState, Field, Grade, Notice, OptionsDialog, Pagination, PaginationSummary, Screen, Select,
  colunasGrade,
} from '../components/ui';
import { useTrilha } from '../navigation/trilha';
import { useSession } from '../context/SessionContext';
import type { RootTabs } from '../navigation/AppNavigator';
import { consultaPublicaService } from '../services/consultaPublica';
import { asApiError } from '../services/http';
import { colors, radius, shadow } from '../theme';
import { Ondas } from '../components/decoracao';
import type { Page } from '../types/api';
import type { PontoPublicoDetalheResponse, PontoPublicoResponse } from '../types/consultaPublica';
import type { MaterialResponse, UnidadeMaterial } from '../types/material';

type Filtros = {
  nome: string;
  municipio: string;
  bairro: string;
  material: Pick<MaterialResponse, 'id' | 'nome'> | null;
};

const filtrosVazios: Filtros = { nome: '', municipio: '', bairro: '', material: null };
const unidades: Record<UnidadeMaterial, string> = { KG: 'kg', LITRO: 'L', UNIDADE: 'un.' };

export default function ConsultaPublicaScreen() {
  const { contexto } = useSession();
  const navigation = useNavigation<BottomTabNavigationProp<RootTabs>>();
  const { width } = useWindowDimensions();
  const [draft, setDraft] = useState(filtrosVazios);
  const [filtros, setFiltros] = useState(filtrosVazios);
  const [pagina, setPagina] = useState(0);
  const [tamanho, setTamanho] = useState(20);
  const [lista, setLista] = useState<Page<PontoPublicoResponse> | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const route = useRoute<RouteProp<RootTabs, 'ConsultaPublica'>>();
  const pontoId = route.params?.pontoId ?? null;
  const [nomePonto, setNomePonto] = useState('');
  const [maisOpcoes, setMaisOpcoes] = useState(false);
  const [selecionandoMaterial, setSelecionandoMaterial] = useState(false);

  useEffect(() => {
    const consulta = new AbortController();
    setCarregando(true);
    setErro('');

    consultaPublicaService.buscarPontos({
      nome: filtros.nome.trim() || undefined,
      municipio: filtros.municipio.trim() || undefined,
      bairro: filtros.bairro.trim() || undefined,
      materialId: filtros.material?.id,
      page: pagina,
      size: tamanho,
    }, consulta.signal)
      .then((resultado) => {
        if (consulta.signal.aborted) return;
        const ultimaPagina = Math.max(0, resultado.totalPages - 1);
        if (pagina > ultimaPagina) {
          setPagina(ultimaPagina);
          return;
        }
        setLista(resultado);
        setCarregando(false);
      })
      .catch((falha: unknown) => {
        if (consulta.signal.aborted) return;
        setLista(null);
        setErro(asApiError(falha).message);
        setCarregando(false);
      });

    return () => consulta.abort();
  }, [filtros, pagina, tamanho, tentativa]);

  function buscar(novosFiltros: Filtros) {
    setCarregando(true);
    setFiltros({ ...novosFiltros });
    setPagina(0);
  }

  // Ao sair da tela, a escolha de material fecha: voltar à consulta sempre mostra a busca.
  useFocusEffect(useCallback(() => () => setSelecionandoMaterial(false), []));

  const abrirPonto = (id: number) => navigation.navigate('ConsultaPublica', { pontoId: id });
  const voltarABusca = () => navigation.navigate('ConsultaPublica', { pontoId: undefined });

  useTrilha(pontoId !== null
    ? [{ rotulo: 'Consultar pontos de coleta', abrir: voltarABusca }, { rotulo: nomePonto || `Ponto nº ${pontoId}` }]
    : selecionandoMaterial
      ? [{ rotulo: 'Consultar pontos de coleta', abrir: () => setSelecionandoMaterial(false) }, { rotulo: 'Escolher material' }]
      : [{ rotulo: 'Consultar pontos de coleta' }]);

  const amplo = width >= 900;
  const paginacao = lista ? {
    page: lista.number, size: lista.size, totalPages: lista.totalPages, totalElements: lista.totalElements,
    loading: carregando, onPageChange: setPagina, onSizeChange: (valor: number) => { setTamanho(valor); setPagina(0); },
  } : null;

  function buscarRascunho() {
    setSelecionandoMaterial(false);
    buscar(draft);
  }

  function limparFiltros() {
    setSelecionandoMaterial(false);
    setDraft(filtrosVazios);
    buscar(filtrosVazios);
  }

  const filtrosForm = (
    <Card>
      <View style={amplo ? styles.linhaFiltros : styles.campos}>
        <View style={amplo ? styles.coluna : undefined}>
          <Field label="Nome do ponto" placeholder="Ex.: Ecoponto Centro" value={draft.nome} maxLength={120}
            onChangeText={(nome) => setDraft((atual) => ({ ...atual, nome }))} />
        </View>
        <View style={amplo ? styles.coluna : undefined}>
          <Field label="Município" placeholder="Ex.: Aracaju" value={draft.municipio} maxLength={80}
            onChangeText={(municipio) => setDraft((atual) => ({ ...atual, municipio }))} />
        </View>
        <View style={amplo ? styles.coluna : undefined}>
          <Field label="Bairro" placeholder="Ex.: Centro" value={draft.bairro} maxLength={80}
            onChangeText={(bairro) => setDraft((atual) => ({ ...atual, bairro }))} />
        </View>
        {amplo ? (
          <View style={[styles.campoMaterial, styles.coluna]}>
            <Text style={styles.rotuloCampo}>Material aceito</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Escolher material"
              aria-expanded={selecionandoMaterial} onPress={() => setSelecionandoMaterial((aberto) => !aberto)}
              style={[styles.seletor, selecionandoMaterial && styles.seletorAberto]}>
              <Text style={[styles.seletorTexto, !draft.material && styles.seletorVazio]} numberOfLines={1}>
                {draft.material?.nome ?? 'Todos os materiais'}
              </Text>
              <ChevronDown size={18} color={colors.muted} />
            </Pressable>
          </View>
        ) : draft.material ? (
          <Text style={styles.texto}>Material aceito · <Text style={styles.materialEscolhido}>{draft.material.nome}</Text></Text>
        ) : null}
        <View style={[styles.botoesFiltro, amplo && styles.botoesFiltroAmplo]}>
          <View style={!amplo && styles.botaoMetade}><Button label="Buscar" onPress={buscarRascunho} /></View>
          <View style={!amplo && styles.botaoMetade}>
            {amplo
              ? <Button label="Limpar filtros" variant="ghost" onPress={limparFiltros} />
              : <Button label="Mais opções" variant="secondary" onPress={() => setMaisOpcoes(true)} />}
          </View>
        </View>
      </View>
    </Card>
  );

  let conteudo;
  if (pontoId !== null) {
    conteudo = (
      <DetalhePublico key={pontoId} id={pontoId} onClose={voltarABusca} onCarregado={setNomePonto}
        onSolicitar={contexto?.tipo === 'MORADOR'
          ? (id) => navigation.navigate('NovaSolicitacao', { pontoId: id })
          : undefined} />
    );
  } else if (selecionandoMaterial) {
    conteudo = (
      <FiltroMaterial selecionado={draft.material?.id ?? 0}
        onClose={() => setSelecionandoMaterial(false)}
        onSelect={(material) => {
          setDraft((atual) => ({ ...atual, material }));
          setSelecionandoMaterial(false);
        }} />
    );
  } else {
    conteudo = (
      <>
        {paginacao ? <PaginationSummary {...paginacao} /> : null}
        {carregando ? (
          <Card><ActivityIndicator color={colors.primary} accessibilityLabel="Buscando pontos de coleta" /></Card>
        ) : erro ? (
          <Notice tone="error" message={erro} onRetry={() => setTentativa((atual) => atual + 1)} />
        ) : lista?.content.length ? (
          <Grade itens={lista.content} colunas={colunasGrade(width)} chave={(ponto) => ponto.id}
            render={(ponto) => <CartaoPonto ponto={ponto} onOpen={() => abrirPonto(ponto.id)} />} />
        ) : (
          <Card><EmptyState title="Nenhum ponto encontrado" description="Altere os filtros ou limpe a busca." /></Card>
        )}
        {paginacao ? <Pagination {...paginacao} /> : null}
      </>
    );
  }

  return (
    <Screen title="Consultar pontos de coleta" subtitle="Encontre onde entregar seus recicláveis e o que cada ponto aceita.">
      {pontoId === null ? filtrosForm : null}
      <OptionsDialog visible={maisOpcoes} title="Mais opções" onClose={() => setMaisOpcoes(false)} options={[
        { label: 'Escolher material', description: draft.material ? `Agora: ${draft.material.nome}` : 'Mostrar só os pontos que aceitam um material.',
          onPress: () => setSelecionandoMaterial(true) },
        { label: 'Limpar filtros', description: 'Volta a mostrar todos os pontos.', onPress: limparFiltros },
      ]} />
      {conteudo}
    </Screen>
  );
}

interface FiltroMaterialProps {
  selecionado: number;
  onClose: () => void;
  onSelect: (material: Filtros['material']) => void;
}

function FiltroMaterial({ selecionado, onClose, onSelect }: FiltroMaterialProps) {
  const [materiais, setMateriais] = useState<Page<MaterialResponse> | null>(null);
  const [pagina, setPagina] = useState(0);
  const [tentativa, setTentativa] = useState(0);
  const [erro, setErro] = useState('');

  useEffect(() => {
    const consulta = new AbortController();
    setMateriais(null);
    setErro('');

    consultaPublicaService.listarMateriais({ page: pagina, size: 10 }, consulta.signal)
      .then((resultado) => {
        if (!consulta.signal.aborted) setMateriais(resultado);
      })
      .catch((falha: unknown) => {
        if (!consulta.signal.aborted) setErro(asApiError(falha).message);
      });

    return () => consulta.abort();
  }, [pagina, tentativa]);

  return (
    <Card>
      <View style={styles.cabecalhoSecao}>
        <Text accessibilityRole="header" style={styles.secaoTitulo}>Escolher material</Text>
        <Text style={styles.texto}>Mostre só os pontos que aceitam um material.</Text>
      </View>
      {erro ? <Notice tone="error" message={erro} onRetry={() => setTentativa((atual) => atual + 1)} />
        : materiais ? (
          materiais.content.length ? (
            <Select label="Material aceito" value={selecionado}
              options={materiais.content.map((material) => ({
                label: `${material.nome} (${unidades[material.unidade]})`,
                value: material.id,
              }))}
              onChange={(id) => {
                const material = materiais.content.find((item) => item.id === id);
                if (material) onSelect({ id: material.id, nome: material.nome });
              }} />
          ) : <EmptyState title="Nenhum material disponível" />
        ) : <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando materiais públicos" />}
      <View style={styles.rodapeMaterial}>
        <View style={styles.acoes}>
          {materiais && materiais.totalPages > 1 ? <>
            <Button label="Materiais anteriores" variant="secondary" disabled={materiais.number === 0}
              onPress={() => setPagina(materiais.number - 1)} />
            <Button label="Mais materiais" variant="secondary" disabled={materiais.number + 1 >= materiais.totalPages}
              onPress={() => setPagina(materiais.number + 1)} />
          </> : null}
        </View>
        <View style={styles.acoes}>
          <Button label="Voltar à busca" variant="ghost" onPress={onClose} />
          <Button label="Todos os materiais" onPress={() => onSelect(null)} />
        </View>
      </View>
    </Card>
  );
}

interface DetalheProps {
  id: number;
  onClose: () => void;
  onCarregado: (nome: string) => void;
  onSolicitar?: (pontoId: number) => void;
}

function CartaoPonto({ ponto, onOpen }: { ponto: PontoPublicoResponse; onOpen: () => void }) {
  return (
    <View style={styles.cartao}>
      <View style={styles.cartaoTopo}>
        <View style={styles.icone}><MapPin size={20} color={colors.primary} /></View>
        <View style={styles.cartaoTitulo}>
          <Text accessibilityRole="header" style={styles.titulo}>{ponto.nome}</Text>
          <Text style={styles.texto}>{ponto.bairro} · {ponto.municipio}/{ponto.uf}</Text>
        </View>
      </View>
      <View style={styles.cartaoDados}>
        <View style={styles.dado}>
          <Clock size={16} color={colors.muted} />
          <Text style={styles.texto}>{ponto.horarios || 'Horários não informados'}</Text>
        </View>
        <Badge label={ponto.recolhimentoDomiciliar ? 'Recolhimento domiciliar' : 'Só entrega no ponto'}
          tone={ponto.recolhimentoDomiciliar ? 'success' : 'neutral'} />
      </View>
      <Button label="Ver detalhes" accessibilityLabel={`Ver detalhes de ${ponto.nome}`}
        variant="secondary" onPress={onOpen} />
    </View>
  );
}

function BlocoInformacao({ icone: Icone, rotulo, valor }: { icone: LucideIcon; rotulo: string; valor: string }) {
  return (
    <View style={styles.bloco}>
      <View style={styles.icone}><Icone size={20} color={colors.primary} /></View>
      <View style={styles.cartaoTitulo}>
        <Text style={styles.blocoRotulo}>{rotulo}</Text>
        <Text style={styles.blocoValor}>{valor}</Text>
      </View>
    </View>
  );
}

function DetalhePublico({ id, onClose, onCarregado, onSolicitar }: DetalheProps) {
  const [detalhe, setDetalhe] = useState<PontoPublicoDetalheResponse | null>(null);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const consulta = new AbortController();
    setErro('');

    consultaPublicaService.detalharPonto(id, consulta.signal)
      .then((resultado) => {
        if (consulta.signal.aborted) return;
        setDetalhe(resultado);
        onCarregado(resultado.ponto.nome);
      })
      .catch((falha: unknown) => {
        if (!consulta.signal.aborted) setErro(asApiError(falha).message);
      });

    return () => consulta.abort();
  }, [id, tentativa, onCarregado]);

  const ponto = detalhe?.ponto;
  const { width } = useWindowDimensions();

  if (erro) return <Notice tone="error" message={erro} onRetry={() => setTentativa((atual) => atual + 1)} />;
  if (!ponto || !detalhe) {
    return <Card><ActivityIndicator color={colors.primary} accessibilityLabel="Consultando ponto de coleta" /></Card>;
  }

  return (
    <View style={styles.detalhe}>
      <View style={styles.acoes}>
        <Button label="Voltar à busca" variant="secondary" onPress={onClose} />
        {ponto.recolhimentoDomiciliar && onSolicitar ? (
          <Button label="Solicitar recolhimento" onPress={() => onSolicitar(ponto.id)} />
        ) : null}
      </View>

      <View style={styles.destaque}>
        <Ondas />
        <Text style={styles.destaqueEtiqueta}>PONTO DE COLETA</Text>
        <Text accessibilityRole="header" style={styles.destaqueTitulo}>{ponto.nome}</Text>
        <Text style={styles.destaqueTexto}>
          {ponto.logradouro}, {ponto.semNumero ? 's/n' : ponto.numero}{ponto.complemento ? ` · ${ponto.complemento}` : ''}
        </Text>
        <Text style={styles.destaqueTexto}>{ponto.bairro} · {ponto.municipio}/{ponto.uf} · CEP {ponto.cep}</Text>
        {width >= 600 ? (
          <View aria-hidden style={styles.destaqueIcone}><MapPin size={44} color="#ffffff" strokeWidth={1.6} /></View>
        ) : null}
      </View>

      <Grade colunas={width < 600 ? 1 : 3} chave={(item) => item.rotulo} itens={[
        { icone: Phone, rotulo: 'Contato', valor: ponto.contato || 'Não informado' },
        { icone: Clock, rotulo: 'Horários', valor: ponto.horarios || 'Não informados' },
        { icone: House, rotulo: 'Recolhimento domiciliar', valor: ponto.recolhimentoDomiciliar ? 'Sim' : 'Não' },
      ]} render={(item) => <BlocoInformacao {...item} />} />

      <Text accessibilityRole="header" style={styles.secao}>Materiais aceitos</Text>
      {detalhe.materiais.length ? (
        <Grade itens={detalhe.materiais} colunas={colunasGrade(width)} chave={(material) => material.materialId}
          render={(material) => (
            <View style={styles.material}>
              <Text style={styles.titulo}>{material.nomeMaterial} ({unidades[material.unidade]})</Text>
              {material.orientacaoPreparo ? <Text style={styles.texto}>{material.orientacaoPreparo}</Text> : null}
              {material.observacoes ? <Text style={styles.texto}>{material.observacoes}</Text> : null}
              {material.limitePorSolicitacao !== null ? (
                <Text style={styles.limite}>
                  Limite por solicitação · {String(material.limitePorSolicitacao).replace('.', ',')} {unidades[material.unidade]}
                </Text>
              ) : null}
            </View>
          )} />
      ) : <Card><EmptyState title="Nenhum material ativo informado" /></Card>}
    </View>
  );
}

const styles = StyleSheet.create({
  titulo: { color: colors.text, fontSize: 16, fontWeight: '700' },
  texto: { color: colors.muted, fontSize: 14, lineHeight: 21, flexShrink: 1 },
  campos: { gap: 12 },
  coluna: { flex: 1, minWidth: 0 },
  linhaFiltros: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  campoMaterial: { gap: 8 },
  rotuloCampo: { color: colors.text, fontSize: 14, fontWeight: '700' },
  seletor: {
    minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    paddingHorizontal: 14, borderWidth: 1, borderColor: '#cfd6dc', borderRadius: radius.control,
    backgroundColor: colors.surface,
  },
  seletorAberto: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  seletorTexto: { flex: 1, color: colors.text, fontSize: 16 },
  seletorVazio: { color: colors.muted },
  materialEscolhido: { color: colors.forest, fontWeight: '800' },
  botoesFiltro: { flexDirection: 'row', gap: 8, marginTop: 4 },
  botoesFiltroAmplo: { marginTop: 0 },
  botaoMetade: { flex: 1 },
  cabecalhoSecao: { gap: 4 },
  secaoTitulo: { color: colors.text, fontSize: 20, fontWeight: '800' },
  rodapeMaterial: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  cartao: {
    flex: 1, gap: 14, padding: 20, backgroundColor: colors.surface, borderRadius: radius.card,
    borderWidth: 1, borderColor: colors.border, ...shadow,
  },
  cartaoTopo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cartaoTitulo: { flex: 1, minWidth: 0, gap: 2 },
  cartaoDados: { flexGrow: 1, gap: 10, alignItems: 'flex-start' },
  dado: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icone: {
    width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primarySoft,
    alignItems: 'center', justifyContent: 'center',
  },
  detalhe: { gap: 20 },
  destaque: { backgroundColor: colors.deep, borderRadius: 28, padding: 28, gap: 6, overflow: 'hidden', ...shadow },
  destaqueIcone: {
    position: 'absolute', right: 32, top: '50%', marginTop: -44, width: 88, height: 88, borderRadius: 44,
    backgroundColor: 'rgba(255, 255, 255, 0.12)', alignItems: 'center', justifyContent: 'center',
  },
  destaqueEtiqueta: { color: '#e3f5ea', fontSize: 11, fontWeight: '700', letterSpacing: 1.4 },
  destaqueTitulo: { color: '#ffffff', fontSize: 28, fontWeight: '800', letterSpacing: -0.6 },
  destaqueTexto: { color: '#ffffff', fontSize: 15, lineHeight: 22 },
  bloco: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, backgroundColor: colors.surface,
    borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, ...shadow,
  },
  blocoRotulo: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  blocoValor: { color: colors.text, fontSize: 15, fontWeight: '700' },
  secao: { color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 4 },
  material: {
    flex: 1, gap: 6, padding: 18, backgroundColor: colors.primarySoft, borderRadius: radius.card,
    borderWidth: 1, borderColor: colors.accent,
  },
  limite: { color: colors.forest, fontSize: 14, fontWeight: '700', marginTop: 4 },
});
