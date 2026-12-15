import { useEffect, useRef, useState } from 'react';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Button, Card, EmptyState, Field, Notice, Screen, Select } from '../components/ui';
import { useSession } from '../context/SessionContext';
import { useTrilha } from '../navigation/trilha';
import type { RootTabs } from '../navigation/AppNavigator';
import { consultaPublicaService } from '../services/consultaPublica';
import { enderecosService } from '../services/enderecos';
import { asApiError, fieldErrors } from '../services/http';
import { solicitacoesService } from '../services/solicitacoes';
import { colors } from '../theme';
import type { PontoPublicoDetalheResponse } from '../types/consultaPublica';
import type { UnidadeMaterial } from '../types/material';
import type { EnderecoRequest, EnderecoResponse } from '../types/morador';
import type { ItemSolicitacaoRequest, SolicitacaoResponse } from '../types/solicitacao';

const unidades: Record<UnidadeMaterial, string> = { KG: 'kg', LITRO: 'L', UNIDADE: 'un.' };
const formatoData = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Fortaleza', dateStyle: 'short', timeStyle: 'short',
});

function enderecoLegivel(endereco: EnderecoRequest) {
  const numero = endereco.semNumero ? 's/n' : endereco.numero;
  return [
    [endereco.logradouro, numero].filter(Boolean).join(', '),
    endereco.complemento,
    endereco.bairro,
    `${endereco.municipio}/${endereco.uf}`,
    `CEP ${endereco.cep}`,
  ].filter(Boolean).join(' · ');
}

function quantidadeLegivel(quantidade: number) {
  return String(quantidade).replace('.', ',');
}

async function carregarEnderecos(moradorId: number, signal: AbortSignal) {
  const enderecos: EnderecoResponse[] = [];
  let page = 0;
  let totalPages: number;

  do {
    const resposta = await enderecosService.listar(moradorId, { page, size: 100 }, signal);
    enderecos.push(...resposta.content.filter((item) => item.ativo && item.moradorId === moradorId));
    totalPages = resposta.totalPages;
    page += 1;
  } while (page < totalPages && !signal.aborted);

  return enderecos;
}

export default function NovaSolicitacaoScreen({ route, navigation }: BottomTabScreenProps<RootTabs, 'NovaSolicitacao'>) {
  const { contexto, sessionKey, enderecoSelecionado } = useSession();
  const pontoId = route.params?.pontoId;

  if (contexto?.tipo !== 'MORADOR' || contexto.id === null || !Number.isSafeInteger(pontoId) || pontoId <= 0) {
    return (
      <Screen title="Nova solicitação">
        <Card>
          <Notice tone="error" message="Entre como morador e selecione um ponto para solicitar recolhimento." />
          <Button label="Voltar à consulta" variant="secondary"
            onPress={() => navigation.navigate('ConsultaPublica', { pontoId: undefined })} />
        </Card>
      </Screen>
    );
  }

  return (
    <FluxoSolicitacao key={`${sessionKey}-${pontoId}`} pontoId={pontoId} moradorId={contexto.id}
      enderecoInicial={enderecoSelecionado?.moradorId === contexto.id ? enderecoSelecionado.enderecoId : undefined}
      onVoltarAoPonto={() => navigation.navigate('ConsultaPublica', { pontoId })}
      onVoltarABusca={() => navigation.navigate('ConsultaPublica', { pontoId: undefined })} />
  );
}

interface FluxoProps {
  pontoId: number;
  moradorId: number;
  enderecoInicial?: number;
  /** Volta um passo: ao detalhe do ponto de onde a solicitação começou. */
  onVoltarAoPonto: () => void;
  onVoltarABusca: () => void;
}

function FluxoSolicitacao({ pontoId, moradorId, enderecoInicial, onVoltarAoPonto, onVoltarABusca }: FluxoProps) {
  const [nomePonto, setNomePonto] = useState('');
  const [registro, setRegistro] = useState<SolicitacaoResponse | null>(null);
  const [corrigindo, setCorrigindo] = useState(false);
  const [sucesso, setSucesso] = useState('');
  const [rascunho, setRascunho] = useState(0);
  const [tentativa, setTentativa] = useState(0);
  const [lendo, setLendo] = useState(false);
  const [erroLeitura, setErroLeitura] = useState('');
  const registroId = registro?.id;

  useEffect(() => {
    if (registroId === undefined || corrigindo) return;

    const consulta = new AbortController();
    setLendo(true);
    setErroLeitura('');
    solicitacoesService.buscar(registroId, consulta.signal)
      .then((resultado) => {
        if (!consulta.signal.aborted) setRegistro(resultado);
      })
      .catch((falha: unknown) => {
        if (!consulta.signal.aborted) setErroLeitura(asApiError(falha).message);
      })
      .finally(() => { if (!consulta.signal.aborted) setLendo(false); });

    return () => consulta.abort();
  }, [registroId, tentativa, corrigindo]);

  function salvo(resultado: SolicitacaoResponse) {
    setSucesso(corrigindo ? 'Solicitação corrigida.' : 'Solicitação criada.');
    setLendo(true);
    setCorrigindo(false);
    setRegistro(resultado);
    setTentativa((atual) => atual + 1);
  }

  const passoPonto = { rotulo: nomePonto || `Ponto nº ${pontoId}`, abrir: onVoltarAoPonto };
  useTrilha([
    { rotulo: 'Consultar pontos de coleta', abrir: onVoltarABusca },
    passoPonto,
    ...(registro && !corrigindo
      ? [{ rotulo: `Protocolo ${registro.protocolo}` }]
      : corrigindo && registro
        ? [{ rotulo: `Protocolo ${registro.protocolo}`, abrir: () => setCorrigindo(false) }, { rotulo: 'Corrigir dados' }]
        : [{ rotulo: 'Nova solicitação' }]),
  ]);

  if (registro && !corrigindo) {
    return (
      <Screen key="detalhe" title="Solicitação">
        <Card>
          {sucesso ? <Notice tone="success" message={sucesso} /> : null}
          <Text style={styles.titulo}>Protocolo {registro.protocolo}</Text>
          <Text style={styles.texto}>Situação · {registro.situacao.replaceAll('_', ' ')}</Text>
          {lendo ? <ActivityIndicator color={colors.primary} accessibilityLabel="Atualizando solicitação" /> : null}
          {erroLeitura ? <Notice tone="error" message={erroLeitura} onRetry={() => setTentativa((atual) => atual + 1)} /> : null}
          <Text style={styles.texto}>Criada em {formatoData.format(new Date(registro.criadaEm))}</Text>
          {registro.agendadaPara ? <Text style={styles.texto}>
            Agendada para {formatoData.format(new Date(registro.agendadaPara))}
          </Text> : null}
          <Text style={styles.texto}>{enderecoLegivel(registro.endereco)}</Text>
          {registro.observacoes ? <Text style={styles.texto}>{registro.observacoes}</Text> : null}
          {registro.itens.map((item) => (
            <Text key={item.materialId} style={styles.texto}>
              {item.nomeMaterial} · {quantidadeLegivel(item.quantidadeEstimada)} {unidades[item.unidade]}
            </Text>
          ))}
          <View style={styles.acoes}>
            {registro.situacao === 'SOLICITADA' ? (
              <Button label="Corrigir dados" disabled={lendo || !!erroLeitura}
                onPress={() => { setSucesso(''); setCorrigindo(true); }} />
            ) : null}
            <Button label="Atualizar leitura" variant="secondary" disabled={lendo}
              onPress={() => setTentativa((atual) => atual + 1)} />
            <Button label="Voltar ao ponto" variant="ghost" onPress={() => {
              setRegistro(null);
              onVoltarAoPonto();
            }} />
          </View>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen key={corrigindo ? 'correcao' : 'novo'} title={corrigindo ? 'Corrigir solicitação' : 'Nova solicitação'}>
      <FormularioSolicitacao
        key={rascunho}
        pontoId={pontoId}
        moradorId={moradorId}
        enderecoInicial={enderecoInicial}
        registro={registro}
        onSaved={salvo}
        onPontoCarregado={setNomePonto}
        onLatest={(resultado) => {
          setRegistro(resultado);
          if (resultado.situacao !== 'SOLICITADA') setCorrigindo(false);
        }}
        onCancel={() => {
          if (corrigindo) {
            setCorrigindo(false);
          } else {
            setRascunho((atual) => atual + 1);
            onVoltarAoPonto();
          }
        }}
      />
    </Screen>
  );
}

interface FormProps extends Pick<FluxoProps, 'pontoId' | 'moradorId' | 'enderecoInicial'> {
  registro: SolicitacaoResponse | null;
  onSaved: (resultado: SolicitacaoResponse) => void;
  onPontoCarregado: (nome: string) => void;
  onLatest: (resultado: SolicitacaoResponse) => void;
  onCancel: () => void;
}

type Linha = { chave: number; materialId: number; quantidade: string };

function FormularioSolicitacao({
  pontoId, moradorId, enderecoInicial, registro, onSaved, onPontoCarregado, onLatest, onCancel,
}: FormProps) {
  const [dados, setDados] = useState<{ ponto: PontoPublicoDetalheResponse; enderecos: EnderecoResponse[] } | null>(null);
  const [erroConsulta, setErroConsulta] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const [enderecoId, setEnderecoId] = useState(registro?.endereco.enderecoId ?? enderecoInicial ?? 0);
  const [observacoes, setObservacoes] = useState(registro?.observacoes ?? '');
  const [linhas, setLinhas] = useState<Linha[]>(() => registro?.itens.map((item, indice) => ({
    chave: indice, materialId: item.materialId, quantidade: quantidadeLegivel(item.quantidadeEstimada),
  })) ?? [{ chave: 0, materialId: 0, quantidade: '' }]);
  const proximaChave = useRef(registro?.itens.length ?? 1);
  const [erro, setErro] = useState('');
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [conflito, setConflito] = useState(false);
  const [releitura, setReleitura] = useState<SolicitacaoResponse | null>(null);
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

  useEffect(() => {
    const consulta = new AbortController();
    setErroConsulta('');

    Promise.all([
      consultaPublicaService.detalharPonto(pontoId, consulta.signal),
      carregarEnderecos(moradorId, consulta.signal),
    ]).then(([ponto, enderecos]) => {
      if (consulta.signal.aborted) return;
      setDados({ ponto, enderecos });
      onPontoCarregado(ponto.ponto.nome);
    }).catch((falha: unknown) => {
      if (!consulta.signal.aborted) {
        consulta.abort();
        setErroConsulta(asApiError(falha).message);
      }
    });

    return () => consulta.abort();
  }, [pontoId, moradorId, tentativa, onPontoCarregado]);

  function alterarLinha(indice: number, chave: number, campo: 'materialId' | 'quantidadeEstimada', alteracao: Partial<Linha>) {
    setLinhas((atuais) => atuais.map((linha) => linha.chave === chave ? { ...linha, ...alteracao } : linha));
    setCampos((atuais) => ({ ...atuais, [`itens[${indice}].${campo}`]: '' }));
    if (!conflito) setErro('');
  }

  async function enviar() {
    if (!dados || ocupado.current || conflito) return;
    const falhas: Record<string, string> = {};
    if (!dados.enderecos.some((endereco) => endereco.id === enderecoId)) {
      falhas.enderecoId = 'Selecione um endereço ativo do seu cadastro.';
    }

    const escolhidos = new Set<number>();
    const itens: ItemSolicitacaoRequest[] = linhas.map((linha, indice) => {
      const prefixo = `itens[${indice}]`;
      if (!dados.ponto.materiais.some((material) => material.materialId === linha.materialId)) {
        falhas[`${prefixo}.materialId`] = 'Selecione um material aceito pelo ponto.';
      } else if (escolhidos.has(linha.materialId)) {
        falhas[`${prefixo}.materialId`] = 'O material já foi selecionado em outra linha.';
      }
      escolhidos.add(linha.materialId);

      const texto = linha.quantidade.trim().replace(',', '.');
      const quantidadeEstimada = Number(texto);
      if (!/^[+-]?\d+(\.\d+)?$/.test(texto) || !Number.isFinite(quantidadeEstimada)) {
        falhas[`${prefixo}.quantidadeEstimada`] = 'Informe uma quantidade válida.';
      }
      return { materialId: linha.materialId, quantidadeEstimada };
    });

    setErro('');
    setCampos(falhas);
    if (Object.keys(falhas).length) return;

    ocupado.current = true;
    setEnviando(true);
    try {
      const resultado = registro
        ? await solicitacoesService.corrigir(registro.id, { versao: registro.versao, enderecoId, itens })
        : await solicitacoesService.criar({ pontoId, enderecoId, observacoes: observacoes.trim() || null, itens });
      onSaved(resultado);
    } catch (falha) {
      const resposta = asApiError(falha);
      setErro(resposta.message);
      setCampos(fieldErrors(resposta));
      setConflito(resposta.codigo === 'CONFLITO_VERSAO' || resposta.codigo === 'TRANSICAO_INVALIDA');
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  async function atualizarLeitura() {
    if (!registro || ocupado.current) return;
    ocupado.current = true;
    setEnviando(true);
    try {
      const resultado = await solicitacoesService.buscar(registro.id);
      onLatest(resultado);
      setReleitura(resultado);
      setConflito(false);
      setErro('');
    } catch (falha) {
      setErro(asApiError(falha).message);
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  }

  if (!dados || erroConsulta) {
    return (
      <Card>
        {erroConsulta ? <Notice tone="error" message={erroConsulta} onRetry={() => setTentativa((atual) => atual + 1)} />
          : <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando ponto e endereços" />}
        <Button label="Voltar" variant="ghost" onPress={onCancel} />
      </Card>
    );
  }

  const materiais = dados.ponto.materiais;
  const disponivel = dados.ponto.ponto.recolhimentoDomiciliar;
  const podeEnviar = disponivel && dados.enderecos.length > 0 && materiais.length > 0 && !conflito;

  return (
    <Card>
      <Text accessibilityRole="header" style={styles.titulo}>{dados.ponto.ponto.nome}</Text>
      {registro ? <Text style={styles.texto}>Protocolo {registro.protocolo}</Text> : null}
      {!disponivel ? <Notice tone="error" message="Este ponto não oferece recolhimento domiciliar." /> : null}
      {erro ? <Notice tone="error" message={erro} /> : null}
      {conflito ? <Button label="Atualizar leitura" variant="secondary" onPress={() => void atualizarLeitura()}
        loading={enviando} /> : null}
      {releitura && !conflito ? (
        <Notice message={`Leitura atualizada. Endereço registrado: ${enderecoLegivel(releitura.endereco)}. Itens registrados: ${releitura.itens.map((item) => `${item.nomeMaterial} (${quantidadeLegivel(item.quantidadeEstimada)} ${unidades[item.unidade]})`).join(', ')}. Revise sua edição antes de salvar.`} />
      ) : null}

      {dados.enderecos.length ? (
        <Select label="Endereço de recolhimento" required disabled={enviando}
          value={enderecoId} error={campos.enderecoId}
          options={dados.enderecos.map((endereco) => ({ value: endereco.id, label: enderecoLegivel(endereco) }))}
          onChange={(id) => {
            setEnderecoId(id);
            setCampos((atuais) => ({ ...atuais, enderecoId: '' }));
            if (!conflito) setErro('');
          }} />
      ) : <EmptyState title="Nenhum endereço ativo" description="Cadastre um endereço em Meus dados para continuar." />}

      <Text accessibilityRole="header" style={styles.titulo}>Materiais</Text>
      {campos.itens ? <Notice tone="error" message={campos.itens} /> : null}
      {!materiais.length ? <EmptyState title="Nenhum material disponível neste ponto" /> : null}
      {linhas.map((linha, indice) => {
        const prefixo = `itens[${indice}]`;
        const material = materiais.find((item) => item.materialId === linha.materialId);
        const opcoes = materiais.filter((item) => item.materialId === linha.materialId
          || !linhas.some((outra) => outra.chave !== linha.chave && outra.materialId === item.materialId));

        return (
          <View key={linha.chave} style={styles.linha}>
            <Select label={`Material ${indice + 1}`} value={linha.materialId} required disabled={enviando}
              options={opcoes.map((item) => ({
                value: item.materialId, label: `${item.nomeMaterial} (${unidades[item.unidade]})`,
              }))}
              error={campos[`${prefixo}.materialId`]}
              onChange={(materialId) => alterarLinha(indice, linha.chave, 'materialId', { materialId })} />
            {!material && linha.materialId ? <Notice tone="error" message="O material antigo não está mais disponível neste ponto." /> : null}
            <Field
              label={`Quantidade estimada ${indice + 1}${material ? ` (${unidades[material.unidade]})` : ''}`}
              placeholder="Ex.: 2,5" required value={linha.quantidade} error={campos[`${prefixo}.quantidadeEstimada`]}
              editable={!enviando} onChangeText={(quantidade) => alterarLinha(indice, linha.chave, 'quantidadeEstimada', { quantidade })}
            />
            {material?.unidade === 'UNIDADE' ? <Text style={styles.texto}>Informe um número inteiro de peças.</Text> : null}
            {material?.limitePorSolicitacao != null ? <Text style={styles.texto}>
              Máximo de {quantidadeLegivel(material.limitePorSolicitacao)} {unidades[material.unidade]} por solicitação.
            </Text> : null}
            <View style={styles.acoes}>
              <Button label="Remover item" accessibilityLabel={`Remover item ${indice + 1}`}
                variant="ghost" disabled={enviando || linhas.length === 1} onPress={() => {
                  setLinhas((atuais) => atuais.filter((item) => item.chave !== linha.chave));
                  setCampos({});
                }} />
            </View>
          </View>
        );
      })}

      <View style={styles.acoes}>
        <Button label="Adicionar material" variant="secondary" disabled={enviando || linhas.length >= materiais.length}
          onPress={() => {
            const chave = proximaChave.current++;
            setLinhas((atuais) => [...atuais, { chave, materialId: 0, quantidade: '' }]);
            setCampos({});
          }} />
      </View>
      {!registro ? <Field label="Observações" placeholder="Ex.: Deixar na portaria, portão azul" multiline editable={!enviando} value={observacoes}
        error={campos.observacoes} onChangeText={(valor) => {
          setObservacoes(valor);
          setCampos((atuais) => ({ ...atuais, observacoes: '' }));
          if (!conflito) setErro('');
        }} /> : null}
      <View style={styles.acoes}>
        <Button label={registro ? 'Salvar correção' : 'Enviar solicitação'} loading={enviando}
          disabled={!podeEnviar} onPress={() => void enviar()} />
        <Button label="Cancelar" variant="ghost" disabled={enviando} onPress={onCancel} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  titulo: { color: colors.text, fontSize: 19, fontWeight: '700' },
  texto: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  linha: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, gap: 8 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});