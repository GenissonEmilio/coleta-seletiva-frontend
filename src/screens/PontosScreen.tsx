import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import {
  Button, Card, ConfirmDialog, EmptyState, Notice, Pagination, PaginationSummary, Screen, Select,
} from '../components/ui';
import PontoDetalhe from '../components/PontoDetalhe';
import PontoForm from '../components/PontoForm';
import { asApiError, fieldErrors } from '../services/http';
import { pontosService } from '../services/pontos';
import { colors } from '../theme';
import type { Page } from '../types/api';
import type { PontoResponse } from '../types/ponto';

const filtros = [
  { label: 'Todos', value: 'todos' },
  { label: 'Ativos', value: 'ativos' },
  { label: 'Inativos', value: 'inativos' },
] as const;

type Filtro = (typeof filtros)[number]['value'];

type Painel =
  | { tipo: 'novo' }
  | { tipo: 'consulta'; id: number }
  | { tipo: 'detalhe' | 'edicao'; ponto: PontoResponse };

export default function PontosScreen() {
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [pagina, setPagina] = useState(0);
  const [tamanho, setTamanho] = useState(20);
  const [tentativa, setTentativa] = useState(0);
  const [lista, setLista] = useState<Page<PontoResponse> | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [painel, setPainel] = useState<Painel | null>(null);
  const [erroPainel, setErroPainel] = useState('');
  const [errosCampos, setErrosCampos] = useState<Record<string, string>>({});
  const [sucesso, setSucesso] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const envio = useRef(false);

  useEffect(() => {
    const consulta = new AbortController();
    const ativo = filtro === 'todos' ? undefined : filtro === 'ativos';

    setCarregando(true);
    setErro('');

    pontosService.listar({ ativo, page: pagina, size: tamanho }, consulta.signal)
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
  }, [filtro, pagina, tamanho, tentativa]);

  useEffect(() => {
    if (painel?.tipo !== 'consulta') return;

    const consulta = new AbortController();
    pontosService.buscar(painel.id, consulta.signal)
      .then((ponto) => {
        if (!consulta.signal.aborted) {
          setPainel((atual) => atual === painel ? { tipo: 'detalhe', ponto } : atual);
        }
      })
      .catch((falha: unknown) => {
        if (!consulta.signal.aborted) setErroPainel(asApiError(falha).message);
      });

    return () => consulta.abort();
  }, [painel]);

  function abrir(proximo: Painel | null) {
    if (envio.current) return;
    setErroPainel('');
    setErrosCampos({});
    setSucesso('');
    setPainel(proximo);
  }

  async function salvar(operacao: () => Promise<PontoResponse>, mensagem: string) {
    if (envio.current) return;

    envio.current = true;
    setEnviando(true);
    setErroPainel('');
    setErrosCampos({});
    setSucesso('');

    try {
      const ponto = await operacao();
      setPainel({ tipo: 'detalhe', ponto });
      setSucesso(mensagem);
      setCarregando(true);
      setTentativa((atual) => atual + 1);
    } catch (falha) {
      setErroPainel(asApiError(falha).message);
      setErrosCampos(fieldErrors(falha));
    } finally {
      envio.current = false;
      setEnviando(false);
      setConfirmar(false);
    }
  }

  if (painel?.tipo === 'consulta') {
    return (
      <Screen key="consulta" title="Detalhe do ponto">
        <Card>
          {erroPainel ? (
            <Notice tone="error" message={erroPainel} onRetry={() => abrir({ ...painel })} />
          ) : (
            <View style={styles.carregamento} accessibilityLiveRegion="polite">
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.texto}>Consultando ponto…</Text>
            </View>
          )}
          <View style={styles.acao}>
            <Button label="Voltar à lista" variant="ghost" onPress={() => abrir(null)} />
          </View>
        </Card>
      </Screen>
    );
  }

  if (painel?.tipo === 'novo' || painel?.tipo === 'edicao') {
    const ponto = painel.tipo === 'edicao' ? painel.ponto : undefined;

    return (
      <Screen key="formulario" title="Pontos de coleta">
        <PontoForm
          ponto={ponto}
          enviando={enviando}
          erro={erroPainel}
          erros={errosCampos}
          onChange={(campo) => {
            setErroPainel('');
            setErrosCampos((atuais) => ({
              ...atuais,
              [campo]: '',
              ...(campo === 'semNumero' ? { numero: '' } : {}),
            }));
          }}
          onSave={(request) => {
            if (ponto) {
              void salvar(() => pontosService.atualizar(ponto.id, request), 'Ponto atualizado.');
            } else {
              void salvar(() => pontosService.cadastrar(request), 'Ponto cadastrado.');
            }
          }}
          onCancel={() => abrir(ponto ? { tipo: 'detalhe', ponto } : null)}
        />
      </Screen>
    );
  }

  if (painel?.tipo === 'detalhe') {
    const { ponto } = painel;
    const acao = ponto.ativo ? 'Inativar' : 'Reativar';

    return (
      <Screen key="detalhe" title="Detalhe do ponto">
        {sucesso ? <Notice tone="success" message={sucesso} /> : null}
        {erroPainel ? <Notice tone="error" message={erroPainel} /> : null}
        <PontoDetalhe
          ponto={ponto}
          enviando={enviando}
          onEdit={() => abrir({ tipo: 'edicao', ponto })}
          onToggle={() => setConfirmar(true)}
          onClose={() => abrir(null)}
        />
        <ConfirmDialog
          visible={confirmar}
          title={`${acao} ponto`}
          message={`Confirma ${acao.toLowerCase()} “${ponto.nome}”?`}
          confirmLabel={acao}
          destructive={ponto.ativo}
          loading={enviando}
          onConfirm={() => void salvar(
            () => pontosService.alterarSituacao(ponto.id, !ponto.ativo),
            ponto.ativo ? 'Ponto inativado.' : 'Ponto reativado.',
          )}
          onCancel={() => { if (!envio.current) setConfirmar(false); }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      key="lista"
      title="Pontos de coleta"
      action={<Button label="Novo ponto" onPress={() => abrir({ tipo: 'novo' })} />}
    >
      <Card>
        <Select
          label="Situação"
          value={filtro}
          options={filtros}
          onChange={(valor) => {
            if (valor === filtro) return;
            setFiltro(valor);
            setPagina(0);
          }}
        />

        {lista ? (
          <PaginationSummary
            page={lista.number}
            size={lista.size}
            totalPages={lista.totalPages}
            totalElements={lista.totalElements}
            loading={carregando}
            onPageChange={setPagina}
            onSizeChange={(valor) => {
              if (valor === tamanho) return;
              setTamanho(valor);
              setPagina(0);
            }}
          />
        ) : null}
        {carregando ? (
          <View style={styles.carregamento} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.texto}>Carregando pontos…</Text>
          </View>
        ) : erro ? (
          <Notice
            tone="error"
            message={erro}
            onRetry={() => setTentativa((atual) => atual + 1)}
          />
        ) : lista?.content.length ? (
          <View>
            {lista.content.map((ponto) => (
              <View key={ponto.id} style={styles.item}>
                <View style={styles.cabecalho}>
                  <Text style={styles.nome}>{ponto.nome}</Text>
                  <Text style={[styles.situacao, ponto.ativo && styles.ativo]}>
                    {ponto.ativo ? 'Ativo' : 'Inativo'}
                  </Text>
                </View>
                <Text style={styles.texto}>
                  {ponto.bairro} · {ponto.municipio}/{ponto.uf}
                </Text>
                <Text style={styles.texto}>
                  Recolhimento domiciliar · {ponto.recolhimentoDomiciliar ? 'Sim' : 'Não'}
                </Text>
                <View style={styles.acao}>
                  <Button
                    label="Detalhes"
                    accessibilityLabel={`Detalhes de ${ponto.nome}`}
                    variant="secondary"
                    onPress={() => abrir({ tipo: 'consulta', id: ponto.id })}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : (
          <EmptyState
            title="Nenhum ponto encontrado"
            description={filtro === 'todos'
              ? 'Ainda não há pontos cadastrados.'
              : 'Selecione outra situação para ver mais pontos.'}
          />
        )}

        {lista ? (
          <Pagination
            page={lista.number}
            size={lista.size}
            totalPages={lista.totalPages}
            totalElements={lista.totalElements}
            loading={carregando}
            onPageChange={setPagina}
            onSizeChange={(valor) => {
              if (valor === tamanho) return;
              setTamanho(valor);
              setPagina(0);
            }}
          />
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  carregamento: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  item: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingVertical: 12,
    gap: 6,
  },
  cabecalho: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  nome: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  texto: {
    color: colors.muted,
    fontSize: 14,
  },
  situacao: {
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    color: colors.muted,
    backgroundColor: colors.background,
    fontSize: 13,
    fontWeight: '600',
  },
  ativo: { color: colors.primary, backgroundColor: colors.primarySoft },
  acao: { alignSelf: 'flex-start' },
});