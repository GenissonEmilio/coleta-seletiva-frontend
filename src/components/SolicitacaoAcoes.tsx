import { useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button, Card, ConfirmDialog, Field, Notice } from './ui';
import {
  acoesDisponiveis, classificarFalha, formatarDataDigitada, formatarDataHora, formatarHoraDigitada,
  instanteAgendamento,
} from './acoesSolicitacao';
import type { AcaoSolicitacao } from './acoesSolicitacao';
import { solicitacoesService } from '../services/solicitacoes';
import { colors } from '../theme';
import type { Contexto } from '../types/api';
import type { SolicitacaoResponse } from '../types/solicitacao';

interface Props {
  solicitacao: SolicitacaoResponse;
  contexto: Contexto;
  onSuccess: (atualizada: SolicitacaoResponse, mensagem: string) => void;
  onConflito: (mensagem: string) => void;
}

type ErrosAgendamento = { data?: string; hora?: string };

function orientacao(contexto: Contexto, acoes: AcaoSolicitacao[]) {
  if (acoes.includes('agendar')) return 'Agende uma data futura ou encerre a solicitação informando o motivo.';
  if (contexto.tipo === 'OPERADOR') return 'O cancelamento ainda é possível antes do início do recolhimento.';
  return 'Você pode cancelar enquanto o recolhimento não começou. O motivo fica no histórico.';
}

/** Agendar, recusar e cancelar (FE-13). Envia a versão lida e nunca reenvia sozinho. */
export default function SolicitacaoAcoes({ solicitacao, contexto, onSuccess, onConflito }: Props) {
  const { width } = useWindowDimensions();
  const [aberta, setAberta] = useState<AcaoSolicitacao | null>(null);
  const [data, setData] = useState('');
  const [hora, setHora] = useState('');
  const [erros, setErros] = useState<ErrosAgendamento>({});
  const [erroEnvio, setErroEnvio] = useState('');
  const [enviando, setEnviando] = useState(false);
  const emAndamento = useRef(false);

  const acoes = acoesDisponiveis(contexto, solicitacao);
  if (!acoes.length) return null;

  const { id, versao, protocolo } = solicitacao;
  const amplo = width >= 640;

  function abrir(acao: AcaoSolicitacao) {
    setErros({});
    setErroEnvio('');
    setAberta(acao);
  }

  function fechar() {
    if (emAndamento.current) return;
    setErroEnvio('');
    setAberta(null);
  }

  async function enviar(executar: () => Promise<SolicitacaoResponse>, mensagem: (atualizada: SolicitacaoResponse) => string) {
    // A trava em ref impede o segundo toque antes de o estado "enviando" chegar à tela.
    if (emAndamento.current) return;
    emAndamento.current = true;
    setEnviando(true);
    setErroEnvio('');

    try {
      const atualizada = await executar();
      setAberta(null);
      onSuccess(atualizada, mensagem(atualizada));
    } catch (falha: unknown) {
      const resultado = classificarFalha(falha);
      if (resultado.tipo === 'conflito') {
        setAberta(null);
        onConflito(resultado.mensagem);
      } else if (resultado.tipo === 'campos' && resultado.campos.agendadaPara) {
        setErros({ data: resultado.campos.agendadaPara });
      } else {
        setErroEnvio(resultado.tipo === 'campos' ? resultado.campos.motivo ?? resultado.mensagem : resultado.mensagem);
      }
    } finally {
      emAndamento.current = false;
      setEnviando(false);
    }
  }

  function agendar() {
    const { agendadaPara, erros: invalidos } = instanteAgendamento(data, hora, new Date());
    setErros(invalidos);
    if (!agendadaPara) return;
    void enviar(() => solicitacoesService.agendar(id, { versao, agendadaPara }),
      (atualizada) => `Recolhimento agendado para ${formatarDataHora(atualizada.agendadaPara ?? agendadaPara)}.`);
  }

  function encerrar(acao: 'recusar' | 'cancelar', motivo?: string) {
    if (!motivo) return;
    const executar = acao === 'recusar' ? solicitacoesService.recusar : solicitacoesService.cancelar;
    void enviar(() => executar(id, { versao, motivo }),
      () => (acao === 'recusar' ? 'Solicitação recusada.' : 'Solicitação cancelada.') + ' O motivo foi registrado no histórico.');
  }

  return (
    <Card>
      <Text accessibilityRole="header" style={styles.titulo}>Ações</Text>
      <Text style={styles.texto}>{orientacao(contexto, acoes)}</Text>

      {aberta === 'agendar' ? (
        <View style={styles.formulario}>
          <View style={amplo ? styles.linhaCampos : styles.colunaCampos}>
            <View style={amplo ? styles.campo : undefined}>
              <Field label="Data do recolhimento" required value={data} placeholder="DD/MM/AAAA" inputMode="numeric"
                maxLength={10} error={erros.data} editable={!enviando}
                onChangeText={(valor) => { setData(formatarDataDigitada(valor)); setErros((atual) => ({ ...atual, data: '' })); }} />
            </View>
            <View style={amplo ? styles.campo : undefined}>
              <Field label="Hora" required value={hora} placeholder="HH:MM" inputMode="numeric"
                maxLength={5} error={erros.hora} editable={!enviando}
                onChangeText={(valor) => { setHora(formatarHoraDigitada(valor)); setErros((atual) => ({ ...atual, hora: '' })); }} />
            </View>
          </View>
          <Text style={styles.dica}>Horário local (UTC−03:00). A data e a hora precisam ser futuras.</Text>
          {erroEnvio ? <Notice tone="error" message={erroEnvio} /> : null}
          <View style={[styles.botoes, amplo && styles.botoesAmplos]}>
            <Button label="Confirmar agendamento" onPress={agendar} loading={enviando} testID="confirmar-agendamento" />
            <Button label="Voltar" variant="ghost" onPress={fechar} disabled={enviando} />
          </View>
        </View>
      ) : (
        <View style={[styles.botoes, amplo && styles.botoesAmplos]}>
          {acoes.includes('agendar') ? (
            <Button label="Agendar recolhimento" onPress={() => abrir('agendar')} disabled={enviando} />
          ) : null}
          {acoes.includes('recusar') ? (
            <Button label="Recusar solicitação" variant="secondary" onPress={() => abrir('recusar')} disabled={enviando} />
          ) : null}
          {acoes.includes('cancelar') ? (
            <Button label="Cancelar solicitação" variant="danger" onPress={() => abrir('cancelar')} disabled={enviando} />
          ) : null}
        </View>
      )}

      <ConfirmDialog visible={aberta === 'recusar'} title={`Recusar ${protocolo}?`}
        message="A recusa encerra a solicitação e não pode ser desfeita. O motivo fica no histórico e o morador poderá vê-lo."
        confirmLabel="Recusar solicitação" cancelLabel="Voltar" destructive reasonRequired loading={enviando}
        error={aberta === 'recusar' ? erroEnvio : undefined}
        onConfirm={(motivo) => encerrar('recusar', motivo)} onCancel={fechar} />

      <ConfirmDialog visible={aberta === 'cancelar'} title={`Cancelar ${protocolo}?`}
        message="O cancelamento encerra a solicitação e não pode ser desfeito. O motivo fica no histórico."
        confirmLabel="Confirmar cancelamento" cancelLabel="Voltar" destructive reasonRequired loading={enviando}
        error={aberta === 'cancelar' ? erroEnvio : undefined}
        onConfirm={(motivo) => encerrar('cancelar', motivo)} onCancel={fechar} />
    </Card>
  );
}

const styles = StyleSheet.create({
  titulo: { color: colors.text, fontSize: 18, fontWeight: '800', letterSpacing: -0.2 },
  texto: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  dica: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  formulario: { gap: 12 },
  colunaCampos: { gap: 12 },
  linhaCampos: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  campo: { flex: 1, minWidth: 170 },
  // Celular primeiro: botões empilhados na largura toda; em telas largas, lado a lado.
  botoes: { gap: 8 },
  botoesAmplos: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
});
