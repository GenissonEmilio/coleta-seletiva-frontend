import { useEffect, useRef, useState } from 'react';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import {
  Badge, Button, Card, EmptyState, Field, Grade, Notice, Pagination, PaginationSummary, Screen, Select, colunasGrade,
} from '../components/ui';
import { useTrilha } from '../navigation/trilha';
import SolicitacaoAcoes from '../components/SolicitacaoAcoes';
import {
  descreverMudanca, formatarDataDigitada, formatarDataHora, formatoData, rotulosSituacao as situacoes, tomSituacao,
} from '../components/acoesSolicitacao';
import { useSession } from '../context/SessionContext';
import type { RootTabs } from '../navigation/AppNavigator';
import { asApiError } from '../services/http';
import { solicitacoesService } from '../services/solicitacoes';
import { Ondas } from '../components/decoracao';
import { colors } from '../theme';
import type { Contexto, Page } from '../types/api';
import type {
  FiltrosSolicitacao, HistoricoSolicitacao, SituacaoSolicitacao, SolicitacaoResponse, SolicitacaoResumoResponse,
} from '../types/solicitacao';

const opcoesSituacao: { label: string; value: SituacaoSolicitacao | '' }[] = [
  { label: 'Todas', value: '' },
  ...(Object.keys(situacoes) as SituacaoSolicitacao[]).map((value) => ({ label: situacoes[value], value })),
];
const unidades = { KG: 'kg', LITRO: 'L', UNIDADE: 'un.' } as const;
const responsaveis = { MORADOR: 'Morador', OPERADOR: 'Operador', ADMIN: 'Administrador' } as const;

type Rascunho = { inicio: string; fim: string; ponto: string; situacao: SituacaoSolicitacao | '' };
const vazio: Rascunho = { inicio: '', fim: '', ponto: '', situacao: '' };
type Props = BottomTabScreenProps<RootTabs, 'Solicitacoes'>;

function dataCivil(texto: string, diaSeguinte: boolean) {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!partes) return undefined;
  const [, dia, mes, ano] = partes;
  const iso = `${ano}-${mes}-${dia}`;
  const data = new Date(`${iso}T00:00:00Z`);
  if (ano === '0000' || Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== iso) return undefined;

  if (diaSeguinte) data.setUTCDate(data.getUTCDate() + 1);
  const diaCivil = data.toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(diaCivil)) return undefined;
  return `${diaCivil}T00:00:00-03:00`;
}

function erroDeConsulta(falha: unknown) {
  const erro = asApiError(falha);
  return erro.status === 404 ? 'Solicitação não encontrada neste contexto.' : erro.message;
}

function quantidadeLegivel(valor: number) {
  return String(valor).replace('.', ',');
}

const subtituloSolicitacoes = 'Acompanhe cada pedido de recolhimento, da solicitação à conclusão.';

export default function SolicitacoesScreen({ route, navigation }: Props) {
  const { contexto, sessionKey } = useSession();

  if (!contexto) {
    return (
      <Screen title="Solicitações">
        <Notice tone="error" message="Entre na sua conta para consultar solicitações." />
      </Screen>
    );
  }

  return <ConsultaSolicitacoes key={sessionKey} contexto={contexto} id={route.params?.id}
    onOpen={(id) => navigation.setParams({ id })} onClose={() => navigation.setParams({ id: undefined })} />;
}

interface ConsultaProps {
  contexto: Contexto;
  id?: number;
  onOpen: (id: number) => void;
  onClose: () => void;
}

function ConsultaSolicitacoes({ contexto, id, onOpen, onClose }: ConsultaProps) {
  const { width } = useWindowDimensions();
  const [draft, setDraft] = useState(vazio);
  const [filtros, setFiltros] = useState<FiltrosSolicitacao>({});
  const [campos, setCampos] = useState<Partial<Record<keyof Rascunho, string>>>({});
  const [lista, setLista] = useState<Page<SolicitacaoResumoResponse> | null>(null);
  const [pagina, setPagina] = useState(0);
  const [tamanho, setTamanho] = useState(20);
  const [revisao, setRevisao] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);

  useEffect(() => {
    const consulta = new AbortController();
    setCarregando(true);
    setErro('');
    solicitacoesService.listar({ ...filtros, page: pagina, size: tamanho }, consulta.signal)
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
        setErro(erroDeConsulta(falha));
        setCarregando(false);
      });

    return () => consulta.abort();
  }, [filtros, pagina, tamanho, revisao]);

  function alterar<K extends keyof Rascunho>(campo: K, valor: Rascunho[K]) {
    setDraft((atual) => ({ ...atual, [campo]: valor }));
    setCampos((atuais) => ({ ...atuais, [campo]: '' }));
  }

  function buscar() {
    const inicioTexto = draft.inicio.trim();
    const fimTexto = draft.fim.trim();
    const pontoTexto = draft.ponto.trim();
    const inicio = inicioTexto ? dataCivil(inicioTexto, false) : undefined;
    const fim = fimTexto ? dataCivil(fimTexto, true) : undefined;
    const pontoId = pontoTexto ? Number(pontoTexto) : undefined;
    const invalidos: Partial<Record<keyof Rascunho, string>> = {};

    if (inicioTexto && !inicio) invalidos.inicio = 'Informe uma data válida em DD/MM/AAAA.';
    if (fimTexto && !fim) invalidos.fim = 'Informe uma data válida em DD/MM/AAAA.';
    if (inicio && fim && inicio >= fim) invalidos.fim = 'A data final deve ser igual ou posterior à inicial.';
    if (pontoId !== undefined && (!/^\d+$/.test(pontoTexto) || !Number.isSafeInteger(pontoId) || pontoId <= 0)) {
      invalidos.ponto = 'Informe um número de ponto válido.';
    }

    setCampos(invalidos);
    if (Object.keys(invalidos).length) return;
    setFiltros({ inicio, fim, pontoId, situacao: draft.situacao || undefined });
    setPagina(0);
  }

  const tituloLista = contexto.tipo === 'MORADOR' ? 'Minhas solicitações' : 'Solicitações';
  const protocoloAberto = lista?.content.find((item) => item.id === id)?.protocolo;
  useTrilha(id !== undefined
    ? [{ rotulo: tituloLista, abrir: onClose }, { rotulo: protocoloAberto ?? `Solicitação nº ${id}` }]
    : [{ rotulo: tituloLista }]);

  if (id !== undefined) {
    return <DetalheSolicitacao key={id} id={id} contexto={contexto} onClose={onClose}
      onAtualizarLista={() => setRevisao((atual) => atual + 1)} />;
  }

  const amplo = width >= 900;
  const colunas = colunasGrade(width);
  // Celular primeiro: os filtros ficam recolhidos para a lista aparecer logo.
  const mostrarFiltros = amplo || filtrosAbertos;
  const filtrosAtivos = Object.values(filtros).filter((valor) => valor !== undefined).length;
  const paginacao = lista ? {
    page: lista.number, size: lista.size, totalPages: lista.totalPages, totalElements: lista.totalElements,
    loading: carregando, onPageChange: setPagina, onSizeChange: (valor: number) => { setTamanho(valor); setPagina(0); },
  } : null;
  return (
    <Screen title={tituloLista} subtitle={subtituloSolicitacoes}>
      <Card>
        <View style={styles.cabecalhoFiltros}>
          <Text accessibilityRole="header" style={styles.tituloSecao}>Filtros</Text>
          {filtrosAtivos ? <Badge label={`${filtrosAtivos} ativo${filtrosAtivos > 1 ? 's' : ''}`} tone="progress" /> : null}
          {amplo ? null : (
            <Button label={filtrosAbertos ? 'Ocultar filtros' : 'Mostrar filtros'} variant="ghost"
              onPress={() => setFiltrosAbertos((atual) => !atual)} />
          )}
        </View>
        {mostrarFiltros ? (
          <>
            <View style={amplo ? styles.grade : styles.campos}>
              <View style={amplo ? styles.coluna : undefined}>
                <Field label="Data inicial" value={draft.inicio} placeholder="DD/MM/AAAA" inputMode="numeric" maxLength={10}
                  error={campos.inicio} onChangeText={(valor) => alterar('inicio', formatarDataDigitada(valor))} />
              </View>
              <View style={amplo ? styles.coluna : undefined}>
                <Field label="Data final" value={draft.fim} placeholder="DD/MM/AAAA" inputMode="numeric" maxLength={10}
                  error={campos.fim} onChangeText={(valor) => alterar('fim', formatarDataDigitada(valor))} />
              </View>
              <View style={amplo ? styles.coluna : undefined}>
                <Field label="Número do ponto" placeholder="Ex.: 1" value={draft.ponto} inputMode="numeric"
                  error={campos.ponto} onChangeText={(valor) => alterar('ponto', valor)} />
              </View>
            </View>
            <Select label="Situação" value={draft.situacao} options={opcoesSituacao}
              onChange={(valor) => alterar('situacao', valor)} />
            <View style={styles.acoes}>
              <Button label="Buscar solicitações" onPress={buscar} />
              <Button label="Limpar filtros" variant="ghost" onPress={() => {
                setDraft(vazio);
                setCampos({});
                setFiltros({});
                setPagina(0);
              }} />
            </View>
          </>
        ) : null}
      </Card>

      {paginacao ? <PaginationSummary {...paginacao} /> : null}
      {carregando ? (
        <Card><ActivityIndicator color={colors.primary} accessibilityLabel="Carregando solicitações" /></Card>
      ) : erro ? (
        <Notice tone="error" message={erro} onRetry={() => setRevisao((atual) => atual + 1)} />
      ) : lista?.content.length ? (
        <Grade itens={lista.content} colunas={colunas} chave={(item) => item.id}
          render={(item) => <ItemSolicitacao item={item} amplo={colunas > 1} onOpen={() => onOpen(item.id)} />} />
      ) : <Card><EmptyState title="Nenhuma solicitação encontrada" description="Altere os filtros ou limpe a busca." /></Card>}

      {paginacao ? <Pagination {...paginacao} /> : null}
    </Screen>
  );
}

/** Par rótulo/valor em bloco: `claro` para cartões brancos, padrão para o cabeçalho verde. */
function ItemSolicitacao({ item, amplo, onOpen }: { item: SolicitacaoResumoResponse; amplo: boolean; onOpen: () => void }) {
  return (
    <Card style={[styles.itemCartao, amplo && styles.itemCartaoAmplo]}>
      <View style={styles.itemTopo}>
        <Text accessibilityRole="header" style={styles.protocolo}>{item.protocolo}</Text>
        <Badge label={situacoes[item.situacao]} tone={tomSituacao[item.situacao]} />
      </View>
      <View style={styles.itemDados}>
        <Text style={styles.local}>{item.nomePonto} · Ponto nº {item.pontoId}</Text>
        <Text style={styles.texto}>Criada em {formatoData.format(new Date(item.criadaEm))}</Text>
        {item.agendadaPara ? <Text style={styles.destaque}>
          Agendada para {formatoData.format(new Date(item.agendadaPara))}
        </Text> : null}
      </View>
      <Button label="Ver detalhe" accessibilityLabel={`Ver detalhe de ${item.protocolo}`}
        variant="secondary" onPress={onOpen} />
    </Card>
  );
}

function Informacao({ rotulo, valor, claro }: { rotulo: string; valor: string; claro?: boolean }) {
  return (
    <View style={[styles.informacao, claro && styles.informacaoClara]}>
      <Text style={[styles.informacaoRotulo, claro && styles.informacaoRotuloClaro]}>{rotulo}</Text>
      <Text style={[styles.informacaoValor, claro && styles.informacaoValorClaro]}>{valor}</Text>
    </View>
  );
}

interface DetalheProps {
  id: number;
  contexto: Contexto;
  onClose: () => void;
  onAtualizarLista: () => void;
}

type Aviso = { tom: 'success' | 'error' | 'info'; mensagem: string; reler?: boolean };
type Retrato = Pick<SolicitacaoResponse, 'situacao' | 'versao' | 'agendadaPara'>;

function ordenarHistorico(eventos: HistoricoSolicitacao[]) {
  return [...eventos].sort((a, b) => Date.parse(a.ocorridoEm) - Date.parse(b.ocorridoEm));
}

export function DetalheSolicitacao({ id, contexto, onClose, onAtualizarLista }: DetalheProps) {
  const { width } = useWindowDimensions();
  const [solicitacao, setSolicitacao] = useState<SolicitacaoResponse | null>(null);
  const [historico, setHistorico] = useState<HistoricoSolicitacao[]>([]);
  const [tentativa, setTentativa] = useState(0);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  // Dados que estavam na tela quando a API recusou a versão; comparados depois da releitura.
  const antesDoConflito = useRef<Retrato | null>(null);

  useEffect(() => {
    if (!Number.isSafeInteger(id) || id <= 0) {
      setErro('Solicitação não encontrada neste contexto.');
      setCarregando(false);
      return;
    }

    const consulta = new AbortController();
    setCarregando(true);
    setErro('');

    Promise.all([
      solicitacoesService.buscar(id, consulta.signal),
      solicitacoesService.listarHistorico(id, consulta.signal),
    ]).then(([resultado, eventos]) => {
      if (consulta.signal.aborted) return;
      setSolicitacao(resultado);
      setHistorico(ordenarHistorico(eventos));
      if (antesDoConflito.current) {
        setAviso({ tom: 'info', mensagem: descreverMudanca(antesDoConflito.current, resultado, formatarDataHora) });
        antesDoConflito.current = null;
      }
      setCarregando(false);
    }).catch((falha: unknown) => {
      if (consulta.signal.aborted) return;
      consulta.abort();
      setSolicitacao(null);
      setHistorico([]);
      setErro(erroDeConsulta(falha));
      setCarregando(false);
    });

    return () => consulta.abort();
  }, [id, tentativa]);

  function atualizar() {
    if (!antesDoConflito.current) setAviso(null);
    setCarregando(true);
    setTentativa((atual) => atual + 1);
    onAtualizarLista();
  }

  function concluirAcao(atualizada: SolicitacaoResponse, mensagem: string) {
    setSolicitacao(atualizada);
    setHistorico(ordenarHistorico(atualizada.historico));
    setAviso({ tom: 'success', mensagem });
    onAtualizarLista();
  }

  function registrarConflito(mensagem: string) {
    if (solicitacao) {
      const { situacao, versao, agendadaPara } = solicitacao;
      antesDoConflito.current = { situacao, versao, agendadaPara };
    }
    setAviso({
      tom: 'error', reler: true,
      mensagem: `${mensagem} Nada foi gravado. Releia a solicitação para ver o que mudou antes de decidir de novo.`,
    });
  }

  const endereco = solicitacao?.endereco;
  const amplo = width >= 900;

  if (carregando || erro || !solicitacao || !endereco) {
    return (
      <Screen title={contexto.tipo === 'MORADOR' ? 'Minhas solicitações' : 'Solicitações'} subtitle={subtituloSolicitacoes}
        action={<Button label="Voltar à lista" variant="secondary" onPress={onClose} />}>
        {carregando ? (
          <Card><ActivityIndicator color={colors.primary} accessibilityLabel="Carregando detalhe e histórico" /></Card>
        ) : erro ? <Notice tone="error" message={erro} onRetry={atualizar} /> : null}
      </Screen>
    );
  }

  const historicoCard = (
    <Card>
      <Text accessibilityRole="header" style={styles.tituloSecao}>Histórico</Text>
      {historico.length ? historico.map((evento, indice) => {
        const ultimo = indice === historico.length - 1;
        return (
          <View key={`${evento.ocorridoEm}-${indice}`} style={styles.evento}>
            <View style={styles.trilho}>
              <View style={[styles.marco, ultimo && styles.marcoAtual]} />
              {ultimo ? null : <View style={styles.linhaTempo} />}
            </View>
            <View style={styles.eventoCorpo}>
              <Text style={styles.eventoTitulo}>{evento.situacaoAnterior
                ? `${situacoes[evento.situacaoAnterior]} → ${situacoes[evento.situacaoNova]}`
                : situacoes[evento.situacaoNova]}</Text>
              <Text style={styles.texto}>{formatoData.format(new Date(evento.ocorridoEm))} · {responsaveis[evento.responsavelTipo]}
                {evento.responsavelId !== null ? ` nº ${evento.responsavelId}` : ''}</Text>
              {evento.motivo ? <Text style={styles.motivo}>{evento.motivo}</Text> : null}
              {evento.agendamentoNovo ? <Text style={styles.texto}>
                Novo agendamento · {formatoData.format(new Date(evento.agendamentoNovo))}
              </Text> : null}
            </View>
          </View>
        );
      }) : <EmptyState title="Nenhuma alteração registrada" />}
    </Card>
  );

  return (
    <Screen title={contexto.tipo === 'MORADOR' ? 'Minhas solicitações' : 'Solicitações'} subtitle={subtituloSolicitacoes}
      action={<Button label="Voltar à lista" variant="secondary" onPress={onClose} />}>
      <View style={amplo ? styles.colunas : styles.pilha}>
        <View style={amplo ? styles.principal : styles.pilha}>
          <View style={styles.hero}>
        <Ondas />
            <View style={styles.itemTopo}>
              <View style={styles.heroTitulo}>
                <Text style={styles.heroRotulo}>PROTOCOLO</Text>
                <Text accessibilityRole="header" style={styles.heroProtocolo}>{solicitacao.protocolo}</Text>
              </View>
              <Badge label={situacoes[solicitacao.situacao]} tone={tomSituacao[solicitacao.situacao]} />
            </View>
            <Text style={styles.heroMeta}>
              Solicitação nº {solicitacao.id} · Versão {solicitacao.versao} · Ponto nº {solicitacao.pontoId}
            </Text>
            <View style={styles.informacoes}>
              <Informacao rotulo="Criada em" valor={formatoData.format(new Date(solicitacao.criadaEm))} />
              <Informacao rotulo="Agendamento" valor={solicitacao.agendadaPara
                ? formatoData.format(new Date(solicitacao.agendadaPara)) : 'Não agendada'} />
              {solicitacao.concluidaEm ? (
                <Informacao rotulo="Concluída em" valor={formatoData.format(new Date(solicitacao.concluidaEm))} />
              ) : null}
            </View>
            {solicitacao.observacoes ? <Text style={styles.heroObservacao}>Observações · {solicitacao.observacoes}</Text> : null}
            <View style={styles.acoes}>
              <Button label="Atualizar detalhe" variant="secondary" onPress={atualizar} />
            </View>
          </View>

          {aviso ? (
            <View style={styles.aviso}>
              <Notice tone={aviso.tom} message={aviso.mensagem} />
              {aviso.reler ? <Button label="Reler solicitação" onPress={atualizar} /> : null}
            </View>
          ) : null}

          {aviso?.reler ? null : (
            <SolicitacaoAcoes key={`${solicitacao.id}-${solicitacao.versao}`} solicitacao={solicitacao}
              contexto={contexto} onSuccess={concluirAcao} onConflito={registrarConflito} />
          )}

          {amplo ? historicoCard : null}
        </View>

        <View style={amplo ? styles.lateral : styles.pilha}>
          <Card>
            <Text accessibilityRole="header" style={styles.tituloSecao}>Materiais</Text>
            {solicitacao.itens.map((item) => (
              <View key={item.materialId} style={styles.material}>
                <Text style={styles.materialNome}>{item.nomeMaterial} ({unidades[item.unidade]})</Text>
                <View style={styles.quantidades}>
                  <Informacao claro rotulo="Estimativa"
                    valor={`${quantidadeLegivel(item.quantidadeEstimada)} ${unidades[item.unidade]}`} />
                  <Informacao claro rotulo="Quantidade efetiva" valor={item.quantidadeEfetiva === null
                    ? 'Não registrada'
                    : `${quantidadeLegivel(item.quantidadeEfetiva)} ${unidades[item.unidade]}`} />
                </View>
              </View>
            ))}
          </Card>

          <Card>
            <Text accessibilityRole="header" style={styles.tituloSecao}>Endereço registrado na solicitação</Text>
            <View style={styles.itemDados}>
              <Text style={styles.local}>{endereco.logradouro}, {endereco.semNumero ? 's/n' : endereco.numero}</Text>
              {endereco.complemento ? <Text style={styles.texto}>{endereco.complemento}</Text> : null}
              <Text style={styles.texto}>{endereco.bairro} · {endereco.municipio}/{endereco.uf} · CEP {endereco.cep}</Text>
            </View>
          </Card>

          {amplo ? null : historicoCard}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tituloSecao: { color: colors.text, fontSize: 18, fontWeight: '800', letterSpacing: -0.2 },
  texto: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  local: { color: colors.text, fontSize: 15, fontWeight: '600', lineHeight: 22 },
  destaque: { color: colors.warning, fontSize: 14, fontWeight: '700', lineHeight: 21 },
  campos: { gap: 12 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  coluna: { flex: 1, minWidth: 170 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  aviso: { gap: 8 },
  pilha: { gap: 16 },
  cabecalhoFiltros: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, justifyContent: 'space-between' },
  linhaItens: { flexDirection: 'row', gap: 16 },
  itemAmplo: { flex: 1, minWidth: 0 },
  // Cartão menta com borda verde, como os indicadores da referência visual.
  itemCartao: { backgroundColor: colors.primarySoft, borderColor: colors.accent, boxShadow: 'none' },
  itemCartaoAmplo: { flex: 1 },
  itemTopo: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  itemDados: { gap: 4, flexGrow: 1 },
  protocolo: { color: colors.forest, fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  colunas: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  principal: { flex: 3, minWidth: 0, gap: 20 },
  lateral: { flex: 2, minWidth: 0, gap: 20 },
  hero: { backgroundColor: colors.deep, borderRadius: 28, padding: 24, gap: 14, overflow: 'hidden' },
  heroTitulo: { gap: 2, flexShrink: 1 },
  heroRotulo: { color: colors.accent, fontSize: 12, fontWeight: '700', letterSpacing: 1.4 },
  heroProtocolo: { color: colors.surface, fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  heroMeta: { color: '#d4e6d5', fontSize: 14, lineHeight: 20 },
  heroObservacao: { color: '#e8f0e5', fontSize: 14, lineHeight: 21 },
  informacoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  informacao: {
    flexGrow: 1, flexBasis: 130, gap: 2, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10,
    backgroundColor: 'rgba(232, 240, 229, 0.12)',
  },
  informacaoRotulo: { color: '#d4e6d5', fontSize: 12, fontWeight: '700' },
  informacaoValor: { color: colors.surface, fontSize: 15, fontWeight: '700' },
  informacaoClara: { backgroundColor: colors.background },
  informacaoRotuloClaro: { color: colors.muted },
  informacaoValorClaro: { color: colors.text },
  material: { gap: 10, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  materialNome: { color: colors.text, fontSize: 16, fontWeight: '700' },
  quantidades: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  evento: { flexDirection: 'row', gap: 12 },
  trilho: { alignItems: 'center', width: 16 },
  marco: { width: 12, height: 12, borderRadius: 6, marginTop: 4, backgroundColor: colors.accent },
  marcoAtual: { width: 16, height: 16, borderRadius: 8, marginTop: 2, backgroundColor: colors.primary,
    borderWidth: 3, borderColor: colors.primarySoft },
  linhaTempo: { flex: 1, width: 2, marginVertical: 4, backgroundColor: colors.border },
  eventoCorpo: { flex: 1, gap: 4, paddingBottom: 18 },
  eventoTitulo: { color: colors.text, fontSize: 15, fontWeight: '700' },
  motivo: {
    color: colors.text, fontSize: 14, lineHeight: 21, backgroundColor: colors.background,
    borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8,
  },
});
