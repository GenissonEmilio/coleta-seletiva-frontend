import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import {
  Button, Card, ConfirmDialog, EmptyState, Field, Notice, Pagination, PaginationSummary, Screen, Select,
} from '../components/ui';
import { useSession } from '../context/SessionContext';
import { asApiError, fieldErrors } from '../services/http';
import { operadoresService } from '../services/operadores';
import { pontosService } from '../services/pontos';
import { colors } from '../theme';
import type { Page } from '../types/api';
import type { OperadorRequest, OperadorResponse, PontoVinculado } from '../types/operador';
import type { PontoResponse } from '../types/ponto';

type Painel =
  | { tipo: 'lista' }
  | { tipo: 'consulta'; id: number }
  | { tipo: 'novo' }
  | { tipo: 'detalhe' | 'editar' | 'vincular'; operador: OperadorResponse };

const cadastroVazio: OperadorRequest = { nome: '', email: '' };

export default function OperadoresScreen() {
  const { contexto, sessionKey } = useSession();

  if (contexto?.tipo !== 'ADMINISTRADOR') {
    return (
      <Screen title="Operadores">
        <Notice tone="error" message="Seu perfil não permite administrar operadores." />
      </Screen>
    );
  }

  return <AcessoAdministrativo key={sessionKey} />;
}

function AcessoAdministrativo() {
  const [bloqueio, setBloqueio] = useState('');

  if (bloqueio) {
    return (
      <Screen title="Operadores">
        <Notice tone="error" message={bloqueio} onRetry={() => setBloqueio('')} />
      </Screen>
    );
  }

  return <AdministracaoOperadores onForbidden={setBloqueio} />;
}

function AdministracaoOperadores({ onForbidden }: { onForbidden: (mensagem: string) => void }) {
  const [painel, setPainel] = useState<Painel>({ tipo: 'lista' });
  const [lista, setLista] = useState<Page<OperadorResponse> | null>(null);
  const [pagina, setPagina] = useState(0);
  const [tamanho, setTamanho] = useState(20);
  const [revisao, setRevisao] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState('');
  const [erro, setErro] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [sucesso, setSucesso] = useState('');
  const [draft, setDraft] = useState(cadastroVazio);
  const [remocao, setRemocao] = useState<PontoVinculado | null>(null);
  const [enviando, setEnviando] = useState(false);
  const envio = useRef(false);

  useEffect(() => {
    const consulta = new AbortController();
    setCarregando(true);
    setErroLista('');

    operadoresService.listar({ page: pagina, size: tamanho }, consulta.signal)
      .then((resultado) => {
        if (consulta.signal.aborted) return;
        if (pagina > Math.max(0, resultado.totalPages - 1)) {
          setPagina(Math.max(0, resultado.totalPages - 1));
          return;
        }
        setLista(resultado);
        setCarregando(false);
      })
      .catch((falha: unknown) => {
        if (consulta.signal.aborted) return;
        const resposta = asApiError(falha);
        if (resposta.status === 403) {
          onForbidden(resposta.message);
          return;
        }
        setLista(null);
        setErroLista(resposta.message);
        setCarregando(false);
      });

    return () => consulta.abort();
  }, [pagina, tamanho, revisao, onForbidden]);

  useEffect(() => {
    if (painel.tipo !== 'consulta') return;

    const consulta = new AbortController();
    operadoresService.buscar(painel.id, consulta.signal)
      .then((operador) => {
        if (!consulta.signal.aborted) {
          setPainel((atual) => atual === painel ? { tipo: 'detalhe', operador } : atual);
        }
      })
      .catch((falha: unknown) => {
        if (consulta.signal.aborted) return;
        const resposta = asApiError(falha);
        if (resposta.status === 403) onForbidden(resposta.message);
        else setErro(resposta.message);
      });

    return () => consulta.abort();
  }, [painel, onForbidden]);

  function abrir(proximo: Painel) {
    if (envio.current) return;
    setErro('');
    setErros({});
    setSucesso('');
    if (proximo.tipo === 'novo') setDraft(cadastroVazio);
    if (proximo.tipo === 'editar') {
      setDraft({ nome: proximo.operador.nome, email: proximo.operador.email });
    }
    setPainel(proximo);
  }

  async function gravar(operacao: () => Promise<OperadorResponse>, mensagem: string) {
    if (envio.current) return;
    envio.current = true;
    setEnviando(true);
    setErro('');
    setErros({});
    setSucesso('');

    try {
      const operador = await operacao();
      setPainel({ tipo: 'detalhe', operador });
      setSucesso(mensagem);
      setCarregando(true);
      setRevisao((atual) => atual + 1);
    } catch (falha) {
      const resposta = asApiError(falha);
      if (resposta.status === 403) {
        onForbidden(resposta.message);
      } else {
        setErro(resposta.message);
        setErros({
          ...fieldErrors(resposta),
          ...(resposta.codigo === 'DUPLICIDADE' ? { email: resposta.message } : {}),
        });
      }
    } finally {
      envio.current = false;
      setEnviando(false);
      setRemocao(null);
    }
  }

  function alterarCampo(campo: keyof OperadorRequest, valor: string) {
    setDraft((atual) => ({ ...atual, [campo]: valor }));
    setErros((atuais) => ({ ...atuais, [campo]: '' }));
    setErro('');
  }

  if (painel.tipo === 'consulta') {
    return (
      <Screen key="consulta" title="Detalhe do operador">
        <Card>
          {erro ? <Notice tone="error" message={erro} onRetry={() => abrir({ ...painel })} />
            : <ActivityIndicator color={colors.primary} accessibilityLabel="Consultando operador" />}
          <View style={styles.acoes}>
            <Button label="Voltar à lista" variant="ghost" onPress={() => abrir({ tipo: 'lista' })} />
          </View>
        </Card>
      </Screen>
    );
  }

  if (painel.tipo === 'novo' || painel.tipo === 'editar') {
    const operador = painel.tipo === 'editar' ? painel.operador : null;
    return (
      <Screen key="form" title={operador ? 'Editar operador' : 'Novo operador'}>
        <Card>
          {erro && !erros.email ? <Notice tone="error" message={erro} /> : null}
          <Field label="Nome" placeholder="Ex.: João Souza" required maxLength={120} value={draft.nome} error={erros.nome}
            editable={!enviando} onChangeText={(valor) => alterarCampo('nome', valor)} />
          <Field label="E-mail" placeholder="nome@exemplo.com" required maxLength={160} value={draft.email} error={erros.email}
            keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
            editable={!enviando} onChangeText={(valor) => alterarCampo('email', valor)} />
          <View style={styles.acoes}>
            <Button label="Salvar operador" loading={enviando} onPress={() => {
              const request = { nome: draft.nome.trim(), email: draft.email.trim() };
              if (operador) {
                void gravar(() => operadoresService.atualizar(operador.id, request), 'Operador atualizado.');
              } else {
                void gravar(() => operadoresService.cadastrar(request), 'Operador cadastrado.');
              }
            }} />
            <Button label="Cancelar" variant="ghost" disabled={enviando}
              onPress={() => abrir(operador ? { tipo: 'detalhe', operador } : { tipo: 'lista' })} />
          </View>
        </Card>
      </Screen>
    );
  }

  if (painel.tipo === 'vincular') {
    const { operador } = painel;
    return (
      <Screen key="vincular" title="Vincular ponto">
        <SelecionarPonto operador={operador} erro={erro} enviando={enviando}
          onForbidden={onForbidden}
          onCancel={() => abrir({ tipo: 'detalhe', operador })}
          onSave={(pontoId) => void gravar(
            () => operadoresService.vincular(operador.id, pontoId), 'Vínculo salvo.',
          )} />
      </Screen>
    );
  }

  if (painel.tipo === 'detalhe') {
    const { operador } = painel;
    return (
      <Screen key="detalhe" title="Detalhe do operador">
        {sucesso ? <Notice tone="success" message={sucesso} /> : null}
        {erro ? <Notice tone="error" message={erro} /> : null}
        <Card>
          <Text accessibilityRole="header" style={styles.titulo}>{operador.nome}</Text>
          <Text style={styles.texto}>{operador.email} · {operador.ativo ? 'Ativo' : 'Inativo'}</Text>
          <View style={styles.acoes}>
            <Button label="Editar operador" disabled={enviando} onPress={() => abrir({ tipo: 'editar', operador })} />
            <Button label="Vincular ponto" variant="secondary" disabled={enviando}
              onPress={() => abrir({ tipo: 'vincular', operador })} />
            <Button label="Voltar à lista" variant="ghost" disabled={enviando}
              onPress={() => abrir({ tipo: 'lista' })} />
          </View>
          <Text accessibilityRole="header" style={styles.titulo}>Pontos vinculados</Text>
          {operador.pontos.length ? operador.pontos.map((ponto) => (
            <View key={ponto.id} style={styles.linha}>
              <Text style={styles.titulo}>{ponto.nome}</Text>
              <View style={styles.acoes}>
                <Button label="Remover" accessibilityLabel={`Remover vínculo de ${ponto.nome}`}
                  variant="danger" disabled={enviando} onPress={() => setRemocao(ponto)} />
              </View>
            </View>
          )) : <EmptyState title="Nenhum ponto vinculado" />}
        </Card>
        <ConfirmDialog
          visible={remocao !== null}
          title="Remover vínculo"
          message={remocao ? `Remover o vínculo com “${remocao.nome}”?` : undefined}
          confirmLabel="Confirmar remoção"
          destructive
          loading={enviando}
          onCancel={() => { if (!envio.current) setRemocao(null); }}
          onConfirm={() => {
            if (!remocao) return;
            const pontoId = remocao.id;
            void gravar(async () => {
              await operadoresService.desvincular(operador.id, pontoId);
              return { ...operador, pontos: operador.pontos.filter((ponto) => ponto.id !== pontoId) };
            }, 'Vínculo removido.');
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen key="lista" title="Operadores"
      action={<Button label="Novo operador" onPress={() => abrir({ tipo: 'novo' })} />}>
      <Card>
        {lista ? (
          <PaginationSummary page={lista.number} size={lista.size} totalPages={lista.totalPages}
          totalElements={lista.totalElements} loading={carregando} onPageChange={setPagina}
          onSizeChange={(valor) => { setTamanho(valor); setPagina(0); }} />
        ) : null}
        {carregando ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando operadores" />
        ) : erroLista ? (
          <Notice tone="error" message={erroLista} onRetry={() => setRevisao((atual) => atual + 1)} />
        ) : lista?.content.length ? (
          <View>
            {lista.content.map((operador) => (
              <View key={operador.id} style={styles.linha}>
                <Text style={styles.titulo}>{operador.nome}</Text>
                <Text style={styles.texto}>{operador.email} · {operador.ativo ? 'Ativo' : 'Inativo'}</Text>
                <Text style={styles.texto}>
                  {operador.pontos.length ? operador.pontos.map((ponto) => ponto.nome).join(' · ') : 'Sem pontos vinculados'}
                </Text>
                <View style={styles.acoes}>
                  <Button label="Detalhes" accessibilityLabel={`Detalhes de ${operador.nome}`}
                    variant="secondary" onPress={() => abrir({ tipo: 'consulta', id: operador.id })} />
                </View>
              </View>
            ))}
          </View>
        ) : <EmptyState title="Nenhum operador cadastrado" />}
        {lista ? <Pagination page={lista.number} size={lista.size} totalPages={lista.totalPages}
          totalElements={lista.totalElements} loading={carregando} onPageChange={setPagina}
          onSizeChange={(valor) => { setTamanho(valor); setPagina(0); }} /> : null}
      </Card>
    </Screen>
  );
}

interface SelecaoProps {
  operador: OperadorResponse;
  enviando: boolean;
  erro: string;
  onForbidden: (mensagem: string) => void;
  onSave: (pontoId: number) => void;
  onCancel: () => void;
}

function SelecionarPonto({ operador, enviando, erro, onForbidden, onSave, onCancel }: SelecaoProps) {
  const [pontos, setPontos] = useState<Page<PontoResponse> | null>(null);
  const [pagina, setPagina] = useState(0);
  const [tamanho, setTamanho] = useState(10);
  const [revisao, setRevisao] = useState(0);
  const [selecionado, setSelecionado] = useState<PontoVinculado | null>(null);
  const [erroConsulta, setErroConsulta] = useState('');

  useEffect(() => {
    const consulta = new AbortController();
    setPontos(null);
    setErroConsulta('');

    pontosService.listar({ page: pagina, size: tamanho }, consulta.signal)
      .then((resultado) => {
        if (!consulta.signal.aborted) setPontos(resultado);
      })
      .catch((falha: unknown) => {
        if (consulta.signal.aborted) return;
        const resposta = asApiError(falha);
        if (resposta.status === 403) onForbidden(resposta.message);
        else setErroConsulta(resposta.message);
      });

    return () => consulta.abort();
  }, [pagina, tamanho, revisao, onForbidden]);

  return (
    <Card>
      <Text style={styles.titulo}>{operador.nome}</Text>
      {erro ? <Notice tone="error" message={erro} /> : null}
      {erroConsulta ? <Notice tone="error" message={erroConsulta}
        onRetry={() => setRevisao((atual) => atual + 1)} /> : pontos ? (
        pontos.content.length ? (
          <>
            <Select label="Ponto de coleta" required disabled={enviando} value={selecionado?.id ?? 0}
              options={pontos.content.map((ponto) => ({
                label: ponto.ativo ? ponto.nome : `${ponto.nome} (inativo)`,
                value: ponto.id,
              }))}
              onChange={(id) => {
                const ponto = pontos.content.find((item) => item.id === id);
                if (ponto) setSelecionado({ id: ponto.id, nome: ponto.nome });
              }} />
            <Pagination page={pontos.number} size={pontos.size} totalPages={pontos.totalPages}
              totalElements={pontos.totalElements} loading={enviando} onPageChange={setPagina}
              onSizeChange={(valor) => { setTamanho(valor); setPagina(0); }} />
          </>
        ) : <EmptyState title="Nenhum ponto de coleta encontrado" />
      ) : <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando pontos" />}
      {selecionado ? <Text style={styles.texto}>Selecionado · {selecionado.nome}</Text> : null}
      <View style={styles.acoes}>
        <Button label="Salvar vínculo" loading={enviando} disabled={!selecionado || !pontos}
          onPress={() => { if (selecionado) onSave(selecionado.id); }} />
        <Button label="Cancelar" variant="ghost" onPress={onCancel} disabled={enviando} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  titulo: { color: colors.text, fontSize: 16, fontWeight: '700' },
  texto: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  linha: { borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 12, gap: 8 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});