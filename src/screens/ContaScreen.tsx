import React, { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { ClipboardList, MapPin, Recycle } from 'lucide-react-native';
import { Button, Card, ConfirmDialog, Field, Notice, Screen, Segmented } from '../components/ui';
import { useSession } from '../context/SessionContext';
import { asApiError, fieldErrors } from '../services/http';
import { colors, radius, shadow } from '../theme';
import { MosaicoMateriais, Ondas } from '../components/decoracao';

const vantagens: { icone: LucideIcon; texto: string }[] = [
  { icone: MapPin, texto: 'Pontos de coleta perto de você' },
  { icone: Recycle, texto: 'Materiais aceitos e como prepará-los' },
  { icone: ClipboardList, texto: 'Pedidos de recolhimento com histórico' },
];

function Vantagem({ icone: Icone, texto }: { icone: LucideIcon; texto: string }) {
  return (
    <View style={styles.vantagem}>
      <View style={styles.vantagemIcone}><Icone size={18} color="#ffffff" /></View>
      <Text style={styles.vantagemTexto}>{texto}</Text>
    </View>
  );
}

export default function ContaScreen() {
  const { contexto, autenticando, entrar, cadastrar, sair, atualizarContexto } = useSession();
  const [mode, setMode] = useState('entrar');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [telefone, setTelefone] = useState('');
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { width } = useWindowDimensions();
  const amplo = width >= 900;

  async function submit() {
    if (autenticando) return;
    const invalid: Record<string, string> = {};
    if (!email.trim()) invalid.email = 'Informe seu e-mail.';
    if (!senha) invalid.senha = 'Informe sua senha.';
    if (mode === 'cadastrar' && !nome.trim()) invalid.nome = 'Informe seu nome.';
    if (mode === 'cadastrar' && senha.length < 8) invalid.senha = 'Use pelo menos 8 caracteres.';
    setFields(invalid); setError('');
    if (Object.keys(invalid).length) return;
    try {
      if (mode === 'cadastrar') await cadastrar({ nome: nome.trim(), email: email.trim(), senha,
        ...(telefone.trim() ? { telefone: telefone.trim() } : {}) });
      else await entrar(email.trim(), senha);
      setSenha('');
    } catch (failure) { setError(asApiError(failure).message); setFields(fieldErrors(failure)); }
  }

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true); setError('');
    try { await atualizarContexto(); }
    catch (failure) { setError(asApiError(failure).message); }
    finally { setRefreshing(false); }
  }

  if (contexto) return <Screen title="Sua conta" subtitle="Seu acesso acompanha o perfil cadastrado.">
    {error ? <Notice message={error} tone="error" /> : null}
    <Card>
      <Text style={styles.eyebrow}>CONECTADO COMO</Text>
      <Text style={styles.name}>{contexto.nome}</Text>
      <Text style={styles.body}>{({ ADMINISTRADOR: 'Administrador', MORADOR: 'Morador', OPERADOR: 'Operador' })[contexto.tipo]}</Text>
      {contexto.id ? <Text style={styles.body}>Cadastro nº {contexto.id}</Text> : null}
      {contexto.tipo === 'OPERADOR' ? <Text style={styles.body}>
        {contexto.pontoIds.length ? `Pontos vinculados: ${contexto.pontoIds.join(', ')}` : 'Você ainda não tem pontos vinculados.'}
      </Text> : null}
      <View style={styles.actions}>
        <Button label="Atualizar meu acesso" variant="secondary" onPress={refresh} loading={refreshing} />
        <Button label="Sair da conta" variant="ghost" onPress={() => setConfirmLogout(true)} />
      </View>
    </Card>
    <Notice tone="info" message="Para usar outro perfil, saia desta conta e entre com as credenciais correspondentes. Seus formulários e endereços selecionados serão limpos." />
    <ConfirmDialog visible={confirmLogout} title="Sair da conta?"
      message="Os dados não salvos e o endereço selecionado serão limpos."
      confirmLabel="Sair" onCancel={() => setConfirmLogout(false)} onConfirm={sair} />
  </Screen>;

  return <Screen title="Entre para participar" subtitle="Um novo destino começa com a sua escolha.">
    <View style={amplo ? styles.duasColunas : undefined}>
    {amplo ? <View style={styles.painel}>
      <Ondas />
      <View style={styles.painelMosaico}><MosaicoMateriais compacto /></View>
      <Text style={styles.painelTitulo}>Separar é o primeiro passo.</Text>
      <Text style={styles.painelTexto}>Com a conta de morador você encontra pontos de coleta e acompanha seus pedidos de recolhimento.</Text>
      <View style={styles.vantagens}>
        {vantagens.map((vantagem) => <Vantagem key={vantagem.texto} {...vantagem} />)}
      </View>
    </View> : null}
    <View style={[styles.form, amplo && styles.formAmplo]}>
      <Card>
        <Segmented label="Acesso" value={mode} disabled={autenticando} fill
          options={[{ label: 'Entrar', value: 'entrar' }, { label: 'Criar conta', value: 'cadastrar' }]}
          onChange={value => { setMode(value); setError(''); setFields({}); setSenha(''); }} />
        {error ? <Notice message={error} tone="error" /> : null}
        {mode === 'cadastrar' ? <Field label="Nome completo" placeholder="Ex.: Maria da Silva" required value={nome} onChangeText={setNome}
          autoComplete="name" maxLength={120} error={fields.nome} editable={!autenticando} /> : null}
        <Field label="E-mail" placeholder="nome@exemplo.com" required value={email} onChangeText={setEmail} keyboardType="email-address"
          autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={160}
          error={fields.email} editable={!autenticando} />
        <Field label="Senha" placeholder={mode === 'entrar' ? 'Digite sua senha' : 'Mínimo de 8 caracteres'} required value={senha} onChangeText={setSenha} secureTextEntry
          autoCapitalize="none" autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'}
          error={fields.senha} editable={!autenticando} onSubmitEditing={submit} />
        {mode === 'cadastrar' ? <>
          <Text style={styles.hint}>Pelo menos 8 caracteres. Para sua segurança, não reutilize senhas.</Text>
          <Field label="Telefone" placeholder="(79) 99999-9999" value={telefone} onChangeText={setTelefone} keyboardType="phone-pad"
            maxLength={20} autoComplete="tel" error={fields.telefone} editable={!autenticando} />
        </> : null}
        <Button label={mode === 'entrar' ? 'Entrar na conta' : 'Criar minha conta'} onPress={submit} loading={autenticando} />
      </Card>
      <Text style={styles.footnote}>O cadastro cria um perfil de morador. Acesso administrativo e de operador é concedido pela equipe responsável.</Text>
    </View>
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  form: { width: '100%', maxWidth: 520, gap: 16 },
  formAmplo: { flex: 1, maxWidth: undefined },
  duasColunas: { flexDirection: 'row', alignItems: 'stretch', gap: 24 },
  painel: {
    flex: 1, gap: 14, padding: 36, backgroundColor: colors.deep, borderRadius: 28, overflow: 'hidden',
    justifyContent: 'center', ...shadow,
  },
  painelMosaico: { alignSelf: 'flex-start', marginBottom: 12 },
  painelTitulo: { color: '#ffffff', fontSize: 30, fontWeight: '800', letterSpacing: -0.6, lineHeight: 36 },
  painelTexto: { color: '#ffffff', fontSize: 16, lineHeight: 24, maxWidth: 460 },
  vantagens: { gap: 12, marginTop: 8 },
  vantagem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  vantagemIcone: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center', justifyContent: 'center',
  },
  vantagemTexto: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
  eyebrow: { color: colors.muted, fontSize: 11, letterSpacing: 1.4, fontWeight: '700' },
  name: { color: colors.text, fontSize: 26, fontWeight: '700' },
  body: { color: colors.muted, fontSize: 15, lineHeight: 24 },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  footnote: { color: colors.muted, fontSize: 13, lineHeight: 21 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
});
