import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card } from './ui';
import PontoMateriais from './PontoMateriais';
import { colors } from '../theme';
import type { PontoResponse } from '../types/ponto';

interface Props {
  ponto: PontoResponse;
  enviando: boolean;
  onEdit: () => void;
  onToggle: () => void;
  onClose: () => void;
}

export default function PontoDetalhe({ ponto, enviando, onEdit, onToggle, onClose }: Props) {
  const [mostrarMateriais, setMostrarMateriais] = useState(false);

  if (mostrarMateriais) {
    return <PontoMateriais pontoId={ponto.id} nomePonto={ponto.nome} onClose={() => setMostrarMateriais(false)} />;
  }

  return (
    <Card>
      <View style={styles.cabecalho}>
        <Text accessibilityRole="header" style={styles.titulo}>{ponto.nome}</Text>
        <Text style={[styles.situacao, ponto.ativo && styles.ativo]}>
          {ponto.ativo ? 'Ativo' : 'Inativo'}
        </Text>
      </View>

      <View>
        <Text style={styles.rotulo}>Endereço</Text>
        <Text style={styles.texto}>
          {ponto.logradouro}, {ponto.semNumero ? 's/n' : ponto.numero}
        </Text>
        {ponto.complemento ? <Text style={styles.texto}>{ponto.complemento}</Text> : null}
        <Text style={styles.texto}>{ponto.bairro} · {ponto.municipio}/{ponto.uf}</Text>
        <Text style={styles.texto}>CEP {ponto.cep}</Text>
      </View>

      <View>
        <Text style={styles.rotulo}>Contato</Text>
        <Text style={styles.texto}>{ponto.contato || 'Sem contato informado.'}</Text>
      </View>

      <View>
        <Text style={styles.rotulo}>Horários</Text>
        <Text style={styles.texto}>{ponto.horarios || 'Sem horários informados.'}</Text>
      </View>

      <View>
        <Text style={styles.rotulo}>Recolhimento domiciliar</Text>
        <Text style={styles.texto}>{ponto.recolhimentoDomiciliar ? 'Sim' : 'Não'}</Text>
      </View>
      <View style={styles.cabecalho}>
        <Button label="Materiais aceitos" onPress={() => setMostrarMateriais(true)} disabled={enviando} />
        <Button label="Editar" variant="secondary" onPress={onEdit} disabled={enviando} />
        <Button
          label={ponto.ativo ? 'Inativar' : 'Reativar'}
          variant={ponto.ativo ? 'danger' : 'secondary'}
          onPress={onToggle}
          disabled={enviando}
        />
        <Button label="Voltar à lista" variant="ghost" onPress={onClose} disabled={enviando} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  cabecalho: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  titulo: { flex: 1, minWidth: 0, color: colors.text, fontSize: 20, fontWeight: '700' },
  rotulo: { color: colors.text, fontSize: 15, fontWeight: '700' },
  texto: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  situacao: {
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    color: colors.muted,
    backgroundColor: colors.background,
  },
  ativo: { color: colors.primary, backgroundColor: colors.primarySoft },
});