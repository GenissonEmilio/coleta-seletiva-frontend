import { useState } from 'react';
import { StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';
import { Button, Card, Field, Notice } from './ui';
import { colors } from '../theme';
import type { PontoRequest, PontoResponse } from '../types/ponto';

const inicial: PontoRequest = {
  nome: '', logradouro: '', numero: '', semNumero: false, bairro: '', municipio: '',
  uf: '', cep: '', complemento: '', contato: '', horarios: '', recolhimentoDomiciliar: false,
};

const campos = [
  { nome: 'nome', label: 'Nome', placeholder: 'Ex.: Ecoponto Centro', maxLength: 120, required: true },
  { nome: 'logradouro', label: 'Logradouro', placeholder: 'Ex.: Rua das Flores', maxLength: 150, required: true },
  { nome: 'numero', label: 'Número', placeholder: 'Ex.: 120', maxLength: 10 },
  { nome: 'bairro', label: 'Bairro', placeholder: 'Ex.: Centro', maxLength: 80, required: true },
  { nome: 'municipio', label: 'Município', placeholder: 'Ex.: Aracaju', maxLength: 80, required: true },
  { nome: 'uf', label: 'UF', placeholder: 'SE', maxLength: 2, required: true, autoCapitalize: 'characters' },
  { nome: 'cep', label: 'CEP', maxLength: 9, required: true, inputMode: 'numeric', placeholder: '00000000' },
  { nome: 'complemento', label: 'Complemento', placeholder: 'Ex.: Ao lado da praça', maxLength: 80 },
  { nome: 'contato', label: 'Contato', placeholder: 'Telefone ou e-mail do ponto', maxLength: 120 },
  { nome: 'horarios', label: 'Horários', placeholder: 'Ex.: Seg a sex, 8h às 17h', multiline: true },
] as const;

interface Props {
  ponto?: PontoResponse;
  enviando: boolean;
  erro: string;
  erros: Record<string, string>;
  onChange: (campo: keyof PontoRequest) => void;
  onSave: (request: PontoRequest) => void;
  onCancel: () => void;
}

export default function PontoForm({ ponto, enviando, erro, erros, onChange, onSave, onCancel }: Props) {
  const [draft, setDraft] = useState<PontoRequest>(ponto ?? inicial);
  const { width } = useWindowDimensions();
  const duasColunas = width >= 900;

  function alterar<K extends keyof PontoRequest>(campo: K, valor: PontoRequest[K]) {
    setDraft((anterior) => ({ ...anterior, [campo]: valor }));
    onChange(campo);
  }

  function salvar() {
    onSave({
      nome: draft.nome.trim(),
      logradouro: draft.logradouro.trim(),
      numero: draft.semNumero ? null : draft.numero?.trim() || null,
      semNumero: draft.semNumero,
      bairro: draft.bairro.trim(),
      municipio: draft.municipio.trim(),
      uf: draft.uf.trim().toUpperCase(),
      cep: draft.cep.trim().replace(/^(\d{5})-(\d{3})$/, '$1$2'),
      complemento: draft.complemento?.trim() || null,
      contato: draft.contato?.trim() || null,
      horarios: draft.horarios?.trim() || null,
      recolhimentoDomiciliar: draft.recolhimentoDomiciliar,
    });
  }

  return (
    <Card>
      <Text accessibilityRole="header" style={styles.titulo}>{ponto ? 'Editar ponto' : 'Novo ponto'}</Text>
      <Text style={styles.texto}>* Campo obrigatório</Text>
      {erro ? <Notice tone="error" message={erro} /> : null}
      <View style={duasColunas && styles.grade}>
        {campos.map(({ nome, ...props }) => (
          <View key={nome} style={[styles.campo, duasColunas && styles.coluna]}>
            <Field
              {...props}
              required={nome === 'numero' ? !draft.semNumero : 'required' in props}
              editable={!enviando && (nome !== 'numero' || !draft.semNumero)}
              value={nome === 'numero' && draft.semNumero ? '' : draft[nome] ?? ''}
              error={erros[nome]}
              onChangeText={(valor) => alterar(nome, valor)}
            />
            {nome === 'numero' ? (
              <View style={styles.switch}>
                <Text style={styles.texto}>Sem número</Text>
                <Switch accessibilityLabel="Sem número" value={draft.semNumero} disabled={enviando}
                  onValueChange={(valor) => alterar('semNumero', valor)} trackColor={{ true: colors.primary }} />
              </View>
            ) : null}
            {nome === 'numero' && erros.semNumero ? <Notice tone="error" message={erros.semNumero} /> : null}
          </View>
        ))}
      </View>
      <View style={styles.switch}>
        <Text style={styles.texto}>Recolhimento domiciliar</Text>
        <Switch accessibilityLabel="Recolhimento domiciliar" value={draft.recolhimentoDomiciliar} disabled={enviando}
          onValueChange={(valor) => alterar('recolhimentoDomiciliar', valor)} trackColor={{ true: colors.primary }} />
      </View>
      {erros.recolhimentoDomiciliar ? <Notice tone="error" message={erros.recolhimentoDomiciliar} /> : null}
      <View style={styles.acoes}>
        <Button label="Salvar ponto" onPress={salvar} loading={enviando} disabled={enviando} />
        <Button label="Cancelar" variant="ghost" onPress={onCancel} disabled={enviando} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  titulo: { color: colors.text, fontSize: 19, fontWeight: '700' },
  texto: { color: colors.text, flexShrink: 1 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
  campo: { paddingBottom: 12, minWidth: 0 },
  coluna: { flexBasis: '46%', flexGrow: 1 },
  switch: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 4 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});