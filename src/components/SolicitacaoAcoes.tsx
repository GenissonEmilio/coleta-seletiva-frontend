import { useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button, Card, ConfirmDialog, Field, Notice } from './ui';
import {
  acoesDisponiveis, classificarFalha, dadosReagendamento, errosDosItens, formatarDataDigitada, formatarDataHora,
  formatarHoraDigitada, instanteAgendamento, quantidadeLegivel, quantidadesEfetivas, unidadesCurtas,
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

type ErrosHorario = { data?: string; hora?: string; motivo?: string };
type AcaoComHorario = 'agendar' | 'reagendar' | 'registrarTentativa';

function pedeHorario(acao: AcaoSolicitacao | null): acao is AcaoComHorario {
  return acao === 'agendar' || acao === 'reagendar' || acao === 'registrarTentativa';
}

const textosHorario: Record<AcaoComHorario, { data: string; confirmar: string; testID: string }> = {
  agendar: { data: 'Data do recolhimento', confirmar: 'Confirmar agendamento', testID: 'confirmar-agendamento' },
  reagendar: { data: 'Nova data', confirmar: 'Confirmar reagendamento', testID: 'confirmar-reagendamento' },
  registrarTentativa: { data: 'Data da nova tentativa', confirmar: 'Registrar tentativa', testID: 'confirmar-tentativa' },
};

function orientacao(contexto: Contexto, acoes: AcaoSolicitacao[], aberta: AcaoSolicitacao | null, horarioAtual: string) {
  if (aberta === 'reagendar') {
    return `Informe o novo horário e o motivo. O horário atual (${horarioAtual}) continua visível no histórico.`;
  }
  if (aberta === 'registrarTentativa') {
    return 'Explique por que não foi possível recolher e marque a próxima tentativa. A solicitação volta para Agendada.';
  }
  if (acoes.includes('agendar')) return 'Agende uma data futura ou encerre a solicitação informando o motivo.';
  if (acoes.includes('iniciar')) {
    return 'Inicie o recolhimento ao chegar ao endereço ou reagende informando o motivo. Depois do início, não é mais possível cancelar.';
  }
  if (acoes.includes('concluir')) {
    return 'Informe quanto foi recolhido de cada material para concluir. Se não foi possível recolher, registre a tentativa e marque um novo horário.';
  }
  if (contexto.tipo === 'OPERADOR') return 'O cancelamento ainda é possível antes do início do recolhimento.';
  return 'Você pode cancelar enquanto o recolhimento não começou. O motivo fica no histórico.';
}

/**
 * Agendar, recusar e cancelar (FE-13); iniciar e concluir com quantidades efetivas (FE-14);
 * reagendar e registrar tentativa sem sucesso (FE-15).
 * Envia a versão lida e nunca reenvia sozinho.
 */
export default function SolicitacaoAcoes({ solicitacao, contexto, onSuccess, onConflito }: Props) {
  const { width } = useWindowDimensions();
  const [aberta, setAberta] = useState<AcaoSolicitacao | null>(null);
  const [data, setData] = useState('');
  const [hora, setHora] = useState('');
  const [motivo, setMotivo] = useState('');
  const [erros, setErros] = useState<ErrosHorario>({});
  const [efetivas, setEfetivas] = useState<string[]>([]);
  const [errosItens, setErrosItens] = useState<Record<number, string>>({});
  const [erroEnvio, setErroEnvio] = useState('');
  const [enviando, setEnviando] = useState(false);
  const emAndamento = useRef(false);

  const acoes = acoesDisponiveis(contexto, solicitacao);
  if (!acoes.length) return null;

  const { id, versao, protocolo } = solicitacao;
  const amplo = width >= 640;
  const formularioHorario = pedeHorario(aberta) ? aberta : null;

  function abrir(acao: AcaoSolicitacao) {
    setErros({});
    if (pedeHorario(acao)) {
      setData('');
      setHora('');
      setMotivo('');
    }
    setErrosItens({});
    if (acao === 'concluir') setEfetivas(solicitacao.itens.map(() => ''));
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
      } else if (resultado.tipo === 'campos' && (resultado.campos.agendadaPara || resultado.campos.motivo)
        && pedeHorario(aberta)) {
        setErros({ data: resultado.campos.agendadaPara, motivo: resultado.campos.motivo });
      } else if (resultado.tipo === 'campos' && Object.keys(errosDosItens(resultado.campos)).length) {
        setErrosItens(errosDosItens(resultado.campos));
        setErroEnvio(resultado.campos.itens ?? '');
      } else {
        setErroEnvio(resultado.tipo === 'campos'
          ? resultado.campos.motivo ?? resultado.campos.itens ?? resultado.mensagem
          : resultado.mensagem);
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

  function remarcar(acao: 'reagendar' | 'registrarTentativa') {
    const resultado = dadosReagendamento(data, hora, motivo, new Date());
    setErros(resultado.erros);
    const { agendadaPara, motivo: justificativa } = resultado;
    if (!agendadaPara || !justificativa) return;
    const corpo = { versao, agendadaPara, motivo: justificativa };
    if (acao === 'reagendar') {
      void enviar(() => solicitacoesService.reagendar(id, corpo), (atualizada) =>
        `Recolhimento reagendado para ${formatarDataHora(atualizada.agendadaPara ?? agendadaPara)}. O horário anterior e o motivo ficaram no histórico.`);
    } else {
      void enviar(() => solicitacoesService.registrarTentativaSemSucesso(id, corpo), (atualizada) =>
        `Tentativa sem sucesso registrada. A próxima tentativa ficou para ${formatarDataHora(atualizada.agendadaPara ?? agendadaPara)}.`);
    }
  }

  function iniciar() {
    void enviar(() => solicitacoesService.iniciar(id, { versao }),
      () => 'Recolhimento iniciado. Ao terminar, informe as quantidades recolhidas para concluir.');
  }

  function concluir() {
    const { itens, erros: invalidos, erroGeral } = quantidadesEfetivas(solicitacao.itens, efetivas);
    setErrosItens(invalidos);
    setErroEnvio(erroGeral ?? '');
    if (!itens) return;
    void enviar(() => solicitacoesService.concluir(id, { versao, itens }),
      (atualizada) => `Recolhimento concluído${atualizada.concluidaEm ? ` em ${formatarDataHora(atualizada.concluidaEm)}` : ''}.`);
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
      <Text style={styles.texto}>
        {orientacao(contexto, acoes, aberta, solicitacao.agendadaPara ? formatarDataHora(solicitacao.agendadaPara) : 'sem horário')}
      </Text>

      {formularioHorario ? (
        <View style={styles.formulario}>
          <View style={amplo ? styles.linhaCampos : styles.colunaCampos}>
            <View style={amplo ? styles.campo : undefined}>
              <Field label={textosHorario[formularioHorario].data} required value={data} placeholder="DD/MM/AAAA" inputMode="numeric"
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
          {formularioHorario === 'agendar' ? null : (
            <Field label="Motivo" required multiline value={motivo} error={erros.motivo} editable={!enviando}
              placeholder={formularioHorario === 'reagendar' ? 'Ex.: ajuste de rota da equipe' : 'Ex.: portão fechado, ninguém atendeu'}
              onChangeText={(valor) => { setMotivo(valor); setErros((atual) => ({ ...atual, motivo: '' })); }} />
          )}
          {erroEnvio ? <Notice tone="error" message={erroEnvio} /> : null}
          <View style={[styles.botoes, amplo && styles.botoesAmplos]}>
            <Button label={textosHorario[formularioHorario].confirmar} loading={enviando}
              testID={textosHorario[formularioHorario].testID}
              onPress={formularioHorario === 'agendar' ? agendar : () => remarcar(formularioHorario)} />
            <Button label="Voltar" variant="ghost" onPress={fechar} disabled={enviando} />
          </View>
        </View>
      ) : aberta === 'concluir' ? (
        <View style={styles.formulario}>
          {/* Um campo por material, na unidade copiada da solicitação; a estimativa serve de referência. */}
          <View style={amplo ? styles.linhaCampos : styles.colunaCampos}>
            {solicitacao.itens.map((item, indice) => (
              <View key={item.materialId} style={amplo ? styles.campo : undefined}>
                <Field label={`${item.nomeMaterial} (${unidadesCurtas[item.unidade]})`} required value={efetivas[indice] ?? ''}
                  placeholder={`Estimado: ${quantidadeLegivel(item.quantidadeEstimada)}`}
                  inputMode={item.unidade === 'UNIDADE' ? 'numeric' : 'decimal'} error={errosItens[indice]} editable={!enviando}
                  testID={`efetiva-${item.materialId}`}
                  onChangeText={(valor) => {
                    setEfetivas((atuais) => atuais.map((atual, posicao) => (posicao === indice ? valor : atual)));
                    setErrosItens(({ [indice]: _removido, ...resto }) => resto);
                    setErroEnvio('');
                  }} />
                <Text style={styles.dica}>
                  {item.unidade === 'UNIDADE' ? 'Peças inteiras.' : 'Até 3 casas decimais.'}
                </Text>
              </View>
            ))}
          </View>
          <Text style={styles.dica}>Use 0 para o material que não foi recolhido. Pelo menos um precisa ser maior que zero.</Text>
          {erroEnvio ? <Notice tone="error" message={erroEnvio} /> : null}
          <View style={[styles.botoes, amplo && styles.botoesAmplos]}>
            <Button label="Confirmar conclusão" onPress={concluir} loading={enviando} testID="confirmar-conclusao" />
            <Button label="Voltar" variant="ghost" onPress={fechar} disabled={enviando} />
          </View>
        </View>
      ) : (
        <View style={[styles.botoes, amplo && styles.botoesAmplos]}>
          {acoes.includes('iniciar') ? (
            <Button label="Iniciar recolhimento" onPress={() => abrir('iniciar')} disabled={enviando} />
          ) : null}
          {acoes.includes('concluir') ? (
            <Button label="Concluir recolhimento" onPress={() => abrir('concluir')} disabled={enviando} />
          ) : null}
          {acoes.includes('reagendar') ? (
            <Button label="Reagendar" variant="secondary" onPress={() => abrir('reagendar')} disabled={enviando} />
          ) : null}
          {acoes.includes('registrarTentativa') ? (
            <Button label="Registrar tentativa sem sucesso" variant="secondary" onPress={() => abrir('registrarTentativa')}
              disabled={enviando} />
          ) : null}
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

      <ConfirmDialog visible={aberta === 'iniciar'} title={`Iniciar o recolhimento de ${protocolo}?`}
        message="A solicitação passa para Em recolhimento e o início fica no histórico. Depois disso, ela não pode mais ser cancelada."
        confirmLabel="Iniciar recolhimento" cancelLabel="Voltar" loading={enviando}
        error={aberta === 'iniciar' ? erroEnvio : undefined}
        onConfirm={iniciar} onCancel={fechar} />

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
