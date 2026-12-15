import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import {
  Button, Card, ConfirmDialog, EmptyState, Field, Notice, Pagination, PaginationSummary, Screen,
} from '../components/ui';
import { useSession } from '../context/SessionContext';
import { enderecosService } from '../services/enderecos';
import { asApiError, fieldErrors } from '../services/http';
import { moradoresService } from '../services/moradores';
import { colors } from '../theme';
import type { Page } from '../types/api';
import type {
  EnderecoRequest, EnderecoResponse, MoradorRequest, MoradorResponse,
} from '../types/morador';

type FieldErrors = Record<string, string>;


const initialEndereco: EnderecoRequest = {
  logradouro: '', numero: '', semNumero: false, bairro: '', municipio: '',
  uf: '', cep: '', complemento: '',
};

function useMutation() {
  const pending = useRef<AbortController | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ReturnType<typeof asApiError> | null>(null);

  useLayoutEffect(() => () => pending.current?.abort(), []);

  async function run<T>(
    operation: (signal: AbortSignal) => Promise<T>,
    onSuccess: (result: T) => void,
  ) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setSaving(true);
    setError(null);
    try {
      const result = await operation(controller.signal);
      if (!controller.signal.aborted) onSuccess(result);
    } catch (cause) {
      if (!controller.signal.aborted) setError(asApiError(cause));
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return { saving, error, run };
}

function enderecoResumo(endereco: EnderecoResponse) {
  const numero = endereco.semNumero ? 's/n' : endereco.numero;
  return [
    [endereco.logradouro, numero].filter(Boolean).join(', '),
    endereco.bairro,
    `${endereco.municipio} - ${endereco.uf}`,
  ].join(' · ');
}

function MoradorForm({ morador, onSave, onCancel }: {
  morador?: MoradorResponse;
  onSave: (morador: MoradorResponse) => void;
  onCancel: () => void;
}) {
  const [nome, setNome] = useState(morador?.nome ?? '');
  const [email, setEmail] = useState(morador?.email ?? '');
  const [telefone, setTelefone] = useState(morador?.telefone ?? '');
  const [validation, setValidation] = useState<FieldErrors>({});
  const { error, saving, run } = useMutation();
  const errors = { ...(error ? fieldErrors(error) : {}), ...validation };
  if (error?.codigo === 'DUPLICIDADE') errors.email = error.message;

  function submit() {
    if (saving) return;
    const request: MoradorRequest = {
      nome: nome.trim(), email: email.trim(), telefone: telefone.trim() || undefined,
    };
    const nextErrors: FieldErrors = {};
    if (!request.nome) nextErrors.nome = 'Informe o nome.';
    if (!request.email) nextErrors.email = 'Informe o e-mail.';
    setValidation(nextErrors);
    if (Object.keys(nextErrors).length) return;
    void run(
      (signal) => morador
        ? moradoresService.atualizar(morador.id, request, signal)
        : moradoresService.cadastrar(request, signal),
      onSave,
    );
  }

  return (
    <Card style={styles.stack}>
      <Text accessibilityRole="header" style={styles.heading}>
        {morador ? 'Editar dados do morador' : 'Cadastrar morador'}
      </Text>
      <Field label="Nome" placeholder="Ex.: Maria da Silva" required value={nome} onChangeText={setNome}
        maxLength={120} editable={!saving} error={errors.nome} />
      <Field label="E-mail" placeholder="nome@exemplo.com" required value={email} onChangeText={setEmail}
        maxLength={160} editable={!saving} error={errors.email}
        keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      <Field label="Telefone" placeholder="(79) 99999-9999" value={telefone} onChangeText={setTelefone}
        maxLength={20} editable={!saving} error={errors.telefone} keyboardType="phone-pad" />
      {error && <Notice tone="error" message={error.message} />}
      <View style={styles.actions}>
        <Button label={morador ? 'Salvar alterações' : 'Cadastrar'} onPress={submit} loading={saving} />
        <Button label="Cancelar" variant="ghost" onPress={onCancel} disabled={saving} />
      </View>
    </Card>
  );
}

function EnderecoForm({ moradorId, endereco, onSave, onCancel }: {
  moradorId: number;
  endereco?: EnderecoResponse;
  onSave: (endereco: EnderecoResponse) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(endereco ?? initialEndereco);
  const [validation, setValidation] = useState<FieldErrors>({});
  const { error, saving, run } = useMutation();
  const errors = { ...(error ? fieldErrors(error) : {}), ...validation };

  function setField<K extends keyof EnderecoRequest>(name: K, value: EnderecoRequest[K]) {
    setDraft((previous) => ({ ...previous, [name]: value }));
    setValidation((previous) => {
      const next = { ...previous };
      delete next[name];
      if (name === 'semNumero') delete next.numero;
      return next;
    });
  }

  function submit() {
    if (saving) return;
    const request: EnderecoRequest = {
      logradouro: draft.logradouro.trim(),
      numero: draft.semNumero ? null : draft.numero?.trim() || null,
      semNumero: draft.semNumero,
      bairro: draft.bairro.trim(),
      municipio: draft.municipio.trim(),
      uf: draft.uf.trim().toUpperCase(),
      cep: draft.cep.trim().replace(/^([0-9]{5})-([0-9]{3})$/, '$1$2'),
      complemento: draft.complemento?.trim() || null,
    };
    const nextErrors: FieldErrors = {};
    if (!request.logradouro) nextErrors.logradouro = 'Informe o logradouro.';
    if (!request.semNumero && !request.numero) nextErrors.numero = 'Informe o número ou marque Sem número.';
    if (!request.bairro) nextErrors.bairro = 'Informe o bairro.';
    if (!request.municipio) nextErrors.municipio = 'Informe o município.';
    if (!/^[A-Z]{2}$/.test(request.uf)) nextErrors.uf = 'Informe a UF com duas letras.';
    if (!/^\d{8}$/.test(request.cep)) nextErrors.cep = 'Informe um CEP com oito dígitos.';
    setValidation(nextErrors);
    if (Object.keys(nextErrors).length) return;
    void run(
      (signal) => endereco
        ? enderecosService.atualizar(moradorId, endereco.id, request, signal)
        : enderecosService.cadastrar(moradorId, request, signal),
      onSave,
    );
  }

  return (
    <Card style={styles.stack}>
      <Text accessibilityRole="header" style={styles.heading}>
        {endereco ? 'Editar endereço' : 'Cadastrar endereço'}
      </Text>
      <Field label="Logradouro" placeholder="Ex.: Rua das Flores" required value={draft.logradouro} maxLength={150}
        onChangeText={(value) => setField('logradouro', value)} editable={!saving} error={errors.logradouro} />
      <View style={styles.switchRow}>
        <Text style={styles.body}>Sem número</Text>
        <Switch accessibilityLabel="Sem número" value={draft.semNumero} disabled={saving}
          onValueChange={(value) => setField('semNumero', value)} trackColor={{ true: colors.primary }} />
      </View>
      {errors.semNumero && <Notice tone="error" message={errors.semNumero} />}
      {draft.semNumero && errors.numero && <Notice tone="error" message={errors.numero} />}
      {!draft.semNumero && (
        <Field label="Número" placeholder="Ex.: 120" required value={draft.numero ?? ''} maxLength={10}
          onChangeText={(value) => setField('numero', value)} editable={!saving} error={errors.numero} />
      )}
      <View style={styles.columns}>
        <View style={styles.column}>
          <Field label="Bairro" placeholder="Ex.: Centro" required value={draft.bairro} maxLength={80}
            onChangeText={(value) => setField('bairro', value)} editable={!saving} error={errors.bairro} />
        </View>
        <View style={styles.column}>
          <Field label="Município" placeholder="Ex.: Aracaju" required value={draft.municipio} maxLength={80}
            onChangeText={(value) => setField('municipio', value)} editable={!saving} error={errors.municipio} />
        </View>
      </View>
      <View style={styles.columns}>
        <View style={styles.column}>
          <Field label="UF" placeholder="SE" required value={draft.uf} maxLength={2} autoCapitalize="characters"
            onChangeText={(value) => setField('uf', value)} editable={!saving} error={errors.uf} />
        </View>
        <View style={styles.column}>
          <Field label="CEP" placeholder="00000-000" required value={draft.cep} maxLength={9} keyboardType="number-pad"
            onChangeText={(value) => setField('cep', value)} editable={!saving} error={errors.cep} />
        </View>
      </View>
      <Field label="Complemento" placeholder="Ex.: Apto 101, bloco B" value={draft.complemento ?? ''} maxLength={80}
        onChangeText={(value) => setField('complemento', value)} editable={!saving} error={errors.complemento} />
      {error && <Notice tone="error" message={error.message} />}
      <View style={styles.actions}>
        <Button label={endereco ? 'Salvar alterações' : 'Cadastrar endereço'} loading={saving} onPress={submit} />
        <Button label="Cancelar" variant="ghost" onPress={onCancel} disabled={saving} />
      </View>
    </Card>
  );
}

function Enderecos({ moradorId }: { moradorId: number }) {
  const { contexto, enderecoSelecionado, selecionarEndereco } = useSession();
  const canSelect = contexto?.tipo === 'MORADOR' && contexto.id === moradorId;
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    page: number; size: number; revision: number; data?: Page<EnderecoResponse>; error?: string;
  } | null>(null);
  const [editing, setEditing] = useState<EnderecoResponse | 'new' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const current = result?.page === page && result.size === size && result.revision === revision
    ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    void enderecosService.listar(moradorId, { page, size }, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ page, size, revision, data });
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setResult({ page, size, revision, error: asApiError(cause).message });
        }
      });
    return () => controller.abort();
  }, [moradorId, page, size, revision]);

  function select(endereco: EnderecoResponse) {
    if (canSelect && endereco.moradorId === moradorId && endereco.ativo) {
      selecionarEndereco({ moradorId, enderecoId: endereco.id, resumo: enderecoResumo(endereco) });
    }
  }

  function handleSave(endereco: EnderecoResponse) {
    if (enderecoSelecionado?.moradorId === moradorId && enderecoSelecionado.enderecoId === endereco.id) {
      select(endereco);
    }
    setFeedback(editing === 'new' ? 'Endereço cadastrado.' : 'Endereço atualizado.');
    setEditing(null);
    setRevision((previous) => previous + 1);
  }

  const data = current?.data;
  const pageInfo = data ?? result?.data;
  const enderecos = data?.content.filter((endereco) => endereco.moradorId === moradorId) ?? [];

  return (
    <View style={styles.stack}>
      <View style={styles.sectionHeader}>
        <Text accessibilityRole="header" style={styles.heading}>Endereços</Text>
        {editing === null && (
          <Button label="Novo endereço" onPress={() => { setFeedback(null); setEditing('new'); }} />
        )}
      </View>
      {canSelect && enderecoSelecionado?.moradorId === moradorId && (
        <Notice tone="info" message={`Endereço selecionado: ${enderecoSelecionado.resumo}`} />
      )}
      {feedback && <Notice tone="success" message={feedback} />}
      {editing !== null && (
        <EnderecoForm key={editing === 'new' ? 'new' : editing.id} moradorId={moradorId}
          endereco={editing === 'new' ? undefined : editing}
          onSave={handleSave} onCancel={() => setEditing(null)} />
      )}
      {!current && <Notice tone="info" message="Carregando endereços…" />}
      {current?.error && (
        <Notice tone="error" message={current.error} onRetry={() => setRevision((previous) => previous + 1)} />
      )}
      {pageInfo ? (
        <PaginationSummary page={page} size={size} totalPages={pageInfo.totalPages}
          totalElements={pageInfo.totalElements} loading={!data}
          onPageChange={setPage} onSizeChange={(value) => { setSize(value); setPage(0); }} />
      ) : null}
      {data && enderecos.length === 0 && <EmptyState title="Nenhum endereço nesta página" />}
      {enderecos.map((endereco) => {
        const selected = canSelect && enderecoSelecionado?.moradorId === moradorId
          && enderecoSelecionado.enderecoId === endereco.id;
        return (
          <Card key={endereco.id} style={styles.stack}>
            <Text style={styles.addressTitle}>{enderecoResumo(endereco)}</Text>
            <Text style={styles.muted}>
              CEP {endereco.cep.replace(/^(\d{5})(\d{3})$/, '$1-$2')}
              {endereco.complemento ? ` · ${endereco.complemento}` : ''}
            </Text>
            {!endereco.ativo && <Text style={styles.muted}>Endereço inativo</Text>}
            {!editing && (
              <View style={styles.actions}>
                <Button label="Editar" variant="secondary" accessibilityLabel={`Editar ${enderecoResumo(endereco)}`}
                  onPress={() => { setFeedback(null); setEditing(endereco); }} />
                {canSelect && endereco.ativo && !selected && (
                  <Button label="Selecionar endereço" onPress={() => select(endereco)} />
                )}
              </View>
            )}
            {selected && <Text style={styles.active}>Selecionado</Text>}
          </Card>
        );
      })}
      {pageInfo && (
        <Pagination page={page} size={size} totalPages={pageInfo.totalPages}
          totalElements={pageInfo.totalElements} loading={!data}
          onPageChange={setPage} onSizeChange={(value) => { setSize(value); setPage(0); }} />
      )}
    </View>
  );
}

function MoradorDetails({ morador, admin }: { morador: MoradorResponse; admin: boolean }) {
  const [profile, setProfile] = useState(morador);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const { error, saving, run } = useMutation();
  const situacao = profile.ativo ? 'Inativar morador' : 'Reativar morador';

  function changeStatus() {
    const ativo = !profile.ativo;
    void run(
      (signal) => moradoresService.alterarSituacao(profile.id, ativo, signal),
      (updated) => {
        setProfile(updated);
        setConfirm(false);
        setFeedback(updated.ativo ? 'Morador reativado.' : 'Morador inativado.');
      },
    );
  }

  return (
    <View style={styles.stack}>
      {feedback && <Notice tone="success" message={feedback} />}
      <Card style={styles.stack}>
        <View style={styles.sectionHeader}>
          <Text accessibilityRole="header" style={[styles.heading, styles.flexText]}>{profile.nome}</Text>
          <Text style={profile.ativo ? styles.active : styles.muted}>{profile.ativo ? 'Ativo' : 'Inativo'}</Text>
        </View>
        <Text style={styles.muted}>ID {profile.id}</Text>
        <Text style={styles.body}>{profile.email}</Text>
        {profile.telefone && <Text style={styles.body}>{profile.telefone}</Text>}
        {!editing && (
          <View style={styles.actions}>
            <Button label="Editar dados" variant="secondary" disabled={saving}
              onPress={() => { setFeedback(null); setEditing(true); }} />
            {admin && (
              <Button label={situacao} variant={profile.ativo ? 'danger' : 'secondary'} loading={saving}
                onPress={() => { setFeedback(null); setConfirm(true); }} />
            )}
          </View>
        )}
      </Card>
      {editing && (
        <MoradorForm morador={profile} onCancel={() => setEditing(false)} onSave={(updated) => {
          setProfile(updated);
          setEditing(false);
          setFeedback('Dados do morador atualizados.');
        }} />
      )}
      {error && <Notice tone="error" message={error.message} />}
      {admin && (
        <ConfirmDialog visible={confirm} title={situacao} confirmLabel={situacao}
          message={profile.ativo ? 'Os registros do morador serão preservados.' : 'O morador voltará a ficar ativo.'}
          destructive={profile.ativo} loading={saving}
          onConfirm={() => { setConfirm(false); changeStatus(); }} onCancel={() => setConfirm(false)} />
      )}
      <Enderecos moradorId={profile.id} />
    </View>
  );
}

function MoradorLookup({ id, admin }: { id: number; admin: boolean }) {
  const [result, setResult] = useState<{ data?: MoradorResponse; error?: string } | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void moradoresService.buscar(id, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setResult(data.id === id ? { data } : { error: 'A consulta retornou um morador com outro ID.' });
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setResult({ error: asApiError(cause).message });
      });
    return () => controller.abort();
  }, [id, revision]);

  if (!result) return <Notice tone="info" message="Carregando dados do morador…" />;
  if (result.data) return <MoradorDetails morador={result.data} admin={admin} />;
  return <Notice tone="error" message={result.error ?? 'Falha ao consultar o morador.'}
    onRetry={() => { setResult(null); setRevision((previous) => previous + 1); }} />;
}

export default function MoradoresScreen() {
  const { contexto } = useSession();
  const [search, setSearch] = useState('');
  const [searchError, setSearchError] = useState<string>();
  const [lookup, setLookup] = useState<{ id: number; version: number } | null>(null);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  function openMorador(id: number) {
    setLookup((previous) => ({ id, version: (previous?.version ?? 0) + 1 }));
  }

  function submitSearch() {
    const input = search.trim();
    const id = Number(input);
    if (!/^\d+$/.test(input) || !Number.isSafeInteger(id) || id <= 0) {
      setSearchError('Informe um ID inteiro positivo.');
      return;
    }
    setSearchError(undefined);
    setFeedback(null);
    openMorador(id);
  }

  if (contexto?.tipo === 'MORADOR') {
    return (
      <Screen title="Meus dados" subtitle="Atualize seu cadastro e gerencie seus endereços.">
        {contexto.id === null
          ? <Notice tone="error" message="A sessão não informou o ID do morador." />
          : <MoradorLookup key={contexto.id} id={contexto.id} admin={false} />}
      </Screen>
    );
  }
  if (contexto?.tipo !== 'ADMINISTRADOR') return null;

  return (
    <Screen title="Moradores" subtitle="Consulte um cadastro pelo ID ou cadastre um novo morador."
      action={creating ? undefined : <Button label="Novo morador" onPress={() => {
        setFeedback(null);
        setCreating(true);
      }} />}>
      <View style={styles.stack}>
        {feedback && <Notice tone="success" message={feedback} />}
        {creating ? (
          <MoradorForm onCancel={() => setCreating(false)} onSave={(morador) => {
            setCreating(false);
            setSearch(String(morador.id));
            setSearchError(undefined);
            openMorador(morador.id);
            setFeedback('Morador cadastrado.');
          }} />
        ) : (
          <>
            <Card style={styles.stack}>
              <Text accessibilityRole="header" style={styles.heading}>Consultar cadastro</Text>
              <Field label="ID do morador" placeholder="Ex.: 12" required value={search} onChangeText={(value) => {
                setSearch(value);
                setSearchError(undefined);
              }} keyboardType="number-pad" returnKeyType="search" onSubmitEditing={submitSearch}
                error={searchError} />
              <View style={styles.actions}>
                <Button label="Buscar morador" onPress={submitSearch} />
              </View>
            </Card>
            {lookup && <MoradorLookup key={`${lookup.id}-${lookup.version}`} id={lookup.id} admin />}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  heading: { color: colors.text, fontSize: 19, fontWeight: '700' },
  body: { color: colors.text, fontSize: 15 },
  muted: { color: colors.muted, fontSize: 14 },
  active: { color: colors.success, fontSize: 14, fontWeight: '700' },
  addressTitle: { color: colors.text, fontSize: 16, fontWeight: '600' },
  flexText: { flexShrink: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sectionHeader: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  columns: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  column: { flexBasis: 125, flexGrow: 1, flexShrink: 1 },
});
