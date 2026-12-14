import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button, Card, EmptyState, Field, Notice, Pagination, Screen, Select } from '../components/ui';
import { useSession } from '../context/SessionContext';
import type { RootTabs } from '../navigation/AppNavigator';
import { asApiError } from '../services/http';
import { solicitacoesService } from '../services/solicitacoes';
import { colors } from '../theme';
import type { Contexto, Page } from '../types/api';
import type {
  FiltrosSolicitacao, HistoricoSolicitacao, SituacaoSolicitacao, SolicitacaoResponse, SolicitacaoResumoResponse,
} from '../types/solicitacao';

const situacoes: Record<SituacaoSolicitacao, string> = {
  SOLICITADA: 'Solicitada', AGENDADA: 'Agendada', EM_RECOLHIMENTO: 'Em recolhimento',
  CONCLUIDA: 'Concluída', RECUSADA: 'Recusada', CANCELADA: 'Cancelada',
};
const opcoesSituacao: { label: string; value: SituacaoSolicitacao | '' }[] = [
  { label: 'Todas', value: '' },
  ...(Object.keys(situacoes) as SituacaoSolicitacao[]).map((value) => ({ label: situacoes[value], value })),
];
const unidades = { KG: 'kg', LITRO: 'L', UNIDADE: 'un.' } as const;
const responsaveis = { MORADOR: 'Morador', OPERADOR: 'Operador', ADMIN: 'Administrador' } as const;
const formatoData = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Fortaleza', dateStyle: 'short', timeStyle: 'short',
});

type Rascunho = { inicio: string; fim: string; ponto: string; situacao: SituacaoSolicitacao | '' };
const vazio: Rascunho = { inicio: '', fim: '', ponto: '', situacao: '' };
type Props = BottomTabScreenProps<RootTabs, 'Solicitacoes'>;

function formatarDataDigitada(valor: string) {
  const digitos = valor.replace(/\D/g, '').slice(0, 8);
  return [digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4)].filter(Boolean).join('/');
}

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

  if (id !== undefined) {
    return <DetalheSolicitacao key={id} id={id} contexto={contexto} onClose={onClose}
      onAtualizarLista={() => setRevisao((atual) => atual + 1)} />;
  }

  const amplo = width >= 900;
  return (
    <Screen key="lista" title={contexto.tipo === 'MORADOR' ? 'Minhas solicitações' : 'Solicitações'}>
      <Card>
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
            <Field label="Número do ponto" value={draft.ponto} inputMode="numeric"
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
      </Card>
      <Card>
        {carregando ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando solicitações" />
        ) : erro ? (
          <Notice tone="error" message={erro} onRetry={() => setRevisao((atual) => atual + 1)} />
        ) : lista?.content.length ? (
          <View>
            {lista.content.map((item) => (
              <View key={item.id} style={styles.linha}>
                <Text accessibilityRole="header" style={styles.titulo}>{item.protocolo}</Text>
                <Text style={styles.texto}>{situacoes[item.situacao]} · Criada em {formatoData.format(new Date(item.criadaEm))}</Text>
                <Text style={styles.texto}>{item.nomePonto} · Ponto nº {item.pontoId}</Text>
                {item.agendadaPara ? <Text style={styles.texto}>
                  Agendada para {formatoData.format(new Date(item.agendadaPara))}
                </Text> : null}
                <View style={styles.acoes}>
                  <Button label="Ver detalhe" accessibilityLabel={`Ver detalhe de ${item.protocolo}`}
                    variant="secondary" onPress={() => onOpen(item.id)} />
                </View>
              </View>
            ))}
          </View>
        ) : <EmptyState title="Nenhuma solicitação encontrada" description="Altere os filtros ou limpe a busca." />}
        {lista ? <Pagination page={lista.number} size={lista.size} totalPages={lista.totalPages}
          totalElements={lista.totalElements} loading={carregando} onPageChange={setPagina}
          onSizeChange={(valor) => { setTamanho(valor); setPagina(0); }} /> : null}
      </Card>
    </Screen>
  );
}

interface DetalheProps {
  id: number;
  contexto: Contexto;
  onClose: () => void;
  onAtualizarLista: () => void;
  renderAcoes?: (props: { solicitacao: SolicitacaoResponse; contexto: Contexto; onSuccess: () => void }) => ReactNode;
}

export function DetalheSolicitacao({ id, contexto, onClose, onAtualizarLista, renderAcoes }: DetalheProps) {
  const [solicitacao, setSolicitacao] = useState<SolicitacaoResponse | null>(null);
  const [historico, setHistorico] = useState<HistoricoSolicitacao[]>([]);
  const [tentativa, setTentativa] = useState(0);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);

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
      setHistorico([...eventos].sort((a, b) => Date.parse(a.ocorridoEm) - Date.parse(b.ocorridoEm)));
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
    setCarregando(true);
    setTentativa((atual) => atual + 1);
    onAtualizarLista();
  }

  const endereco = solicitacao?.endereco;

  return (
    <Screen key="detalhe" title="Detalhe da solicitação"
      action={<Button label="Voltar à lista" variant="secondary" onPress={onClose} />}>
      {carregando ? (
        <Card><ActivityIndicator color={colors.primary} accessibilityLabel="Carregando detalhe e histórico" /></Card>
      ) : erro ? (
        <Notice tone="error" message={erro} onRetry={atualizar} />
      ) : solicitacao && endereco ? (
        <>
          <Card>
            <Text accessibilityRole="header" style={styles.titulo}>{solicitacao.protocolo}</Text>
            <Text style={styles.texto}>Solicitação nº {solicitacao.id} · Versão {solicitacao.versao}</Text>
            <Text style={styles.texto}>Situação · {situacoes[solicitacao.situacao]}</Text>
            <Text style={styles.texto}>Ponto nº {solicitacao.pontoId}</Text>
            <Text style={styles.texto}>Criada em {formatoData.format(new Date(solicitacao.criadaEm))}</Text>
            <Text style={styles.texto}>
              Agendamento · {solicitacao.agendadaPara ? formatoData.format(new Date(solicitacao.agendadaPara)) : 'Não agendada'}
            </Text>
            {solicitacao.concluidaEm ? <Text style={styles.texto}>
              Concluída em {formatoData.format(new Date(solicitacao.concluidaEm))}
            </Text> : null}
            {solicitacao.observacoes ? <Text style={styles.texto}>Observações · {solicitacao.observacoes}</Text> : null}
            <View style={styles.acoes}>
              <Button label="Atualizar detalhe" variant="secondary" onPress={atualizar} />
              {renderAcoes?.({ solicitacao, contexto, onSuccess: atualizar })}
            </View>
          </Card>

          <Card>
            <Text accessibilityRole="header" style={styles.titulo}>Endereço registrado na solicitação</Text>
            <Text style={styles.texto}>{endereco.logradouro}, {endereco.semNumero ? 's/n' : endereco.numero}</Text>
            {endereco.complemento ? <Text style={styles.texto}>{endereco.complemento}</Text> : null}
            <Text style={styles.texto}>{endereco.bairro} · {endereco.municipio}/{endereco.uf} · CEP {endereco.cep}</Text>
          </Card>

          <Card>
            <Text accessibilityRole="header" style={styles.titulo}>Materiais</Text>
            {solicitacao.itens.map((item) => (
              <View key={item.materialId} style={styles.linha}>
                <Text style={styles.titulo}>{item.nomeMaterial} ({unidades[item.unidade]})</Text>
                <Text style={styles.texto}>Estimativa · {quantidadeLegivel(item.quantidadeEstimada)} {unidades[item.unidade]}</Text>
                <Text style={styles.texto}>Quantidade efetiva · {item.quantidadeEfetiva === null
                  ? 'Não registrada'
                  : `${quantidadeLegivel(item.quantidadeEfetiva)} ${unidades[item.unidade]}`}</Text>
              </View>
            ))}
          </Card>

          <Card>
            <Text accessibilityRole="header" style={styles.titulo}>Histórico</Text>
            {historico.length ? historico.map((evento, indice) => (
              <View key={`${evento.ocorridoEm}-${indice}`} style={styles.linha}>
                <Text style={styles.titulo}>{evento.situacaoAnterior
                  ? `${situacoes[evento.situacaoAnterior]} → ${situacoes[evento.situacaoNova]}`
                  : situacoes[evento.situacaoNova]}</Text>
                <Text style={styles.texto}>{formatoData.format(new Date(evento.ocorridoEm))} · {responsaveis[evento.responsavelTipo]}
                  {evento.responsavelId !== null ? ` nº ${evento.responsavelId}` : ''}</Text>
                {evento.motivo ? <Text style={styles.texto}>{evento.motivo}</Text> : null}
                {evento.agendamentoNovo ? <Text style={styles.texto}>
                  Novo agendamento · {formatoData.format(new Date(evento.agendamentoNovo))}
                </Text> : null}
              </View>
            )) : <EmptyState title="Nenhuma alteração registrada" />}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  titulo: { color: colors.text, fontSize: 16, fontWeight: '700' },
  texto: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  campos: { gap: 12 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  coluna: { flex: 1, minWidth: 170 },
  linha: { borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 12, gap: 8 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
});