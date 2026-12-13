import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, ConfirmDialog, Field, Notice, Screen, Select } from '../components/ui';
import { useSession } from '../context/SessionContext';
import { asApiError, fieldErrors } from '../services/http';
import { colors } from '../theme';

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
    <View style={styles.form}>
      <Card>
        <Select label="Acesso" value={mode} disabled={autenticando}
          options={[{ label: 'Entrar', value: 'entrar' }, { label: 'Criar conta de morador', value: 'cadastrar' }]}
          onChange={value => { setMode(value); setError(''); setFields({}); setSenha(''); }} />
        {error ? <Notice message={error} tone="error" /> : null}
        {mode === 'cadastrar' ? <Field label="Nome completo" required value={nome} onChangeText={setNome}
          autoComplete="name" maxLength={120} error={fields.nome} editable={!autenticando} /> : null}
        <Field label="E-mail" required value={email} onChangeText={setEmail} keyboardType="email-address"
          autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={160}
          error={fields.email} editable={!autenticando} />
        <Field label="Senha" required value={senha} onChangeText={setSenha} secureTextEntry
          autoCapitalize="none" autoComplete={mode === 'entrar' ? 'current-password' : 'new-password'}
          error={fields.senha} editable={!autenticando} onSubmitEditing={submit} />
        {mode === 'cadastrar' ? <>
          <Text style={styles.hint}>Pelo menos 8 caracteres. Para sua segurança, não reutilize senhas.</Text>
          <Field label="Telefone" value={telefone} onChangeText={setTelefone} keyboardType="phone-pad"
            maxLength={20} autoComplete="tel" error={fields.telefone} editable={!autenticando} />
        </> : null}
        <Button label={mode === 'entrar' ? 'Entrar na conta' : 'Criar minha conta'} onPress={submit} loading={autenticando} />
      </Card>
      <Text style={styles.footnote}>O cadastro cria um perfil de morador. Acesso administrativo e de operador é concedido pela equipe responsável.</Text>
    </View>
  </Screen>;
}

const styles = StyleSheet.create({
  form: { width: '100%', maxWidth: 520, gap: 16 },
  eyebrow: { color: colors.muted, fontSize: 11, letterSpacing: 1.4, fontWeight: '700' },
  name: { color: colors.text, fontSize: 26, fontWeight: '700' },
  body: { color: colors.muted, fontSize: 15, lineHeight: 24 },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  footnote: { color: colors.muted, fontSize: 13, lineHeight: 21 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
});
