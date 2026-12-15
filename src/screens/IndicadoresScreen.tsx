import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { formatarDataDigitada, rotulosSituacao, tomSituacao } from '../components/acoesSolicitacao';
import { inteiroLegivel, nomesUnidades, quantidadeComUnidade, somaDosTotais, totaisPorSituacao } from '../components/indicadores';
import { descreverPeriodo, periodoDosCampos } from '../components/periodo';
import {
  Badge, Button, ButtonRow, Card, EmptyState, Field, Notice, Pagination, PaginationSummary, Screen,
} from '../components/ui';
import { useSession } from '../context/SessionContext';
import { asApiError } from '../services/http';
import { indicadoresService } from '../services/indicadores';
import { colors, radius } from '../theme';
import type { Page } from '../types/api';
import type { FiltroPeriodo, RecolhimentoPorMaterial, SolicitacoesPorSituacao } from '../types/indicador';

const subtitulo = 'Acompanhe as solicitações por situação e o que já foi recolhido por material.';

type CamposPeriodo = { inicio?: string; fim?: string };
type Periodo = FiltroPeriodo & { rotulo: string };
/** `repetir` só vale quando tentar de novo pode dar certo (rede, servidor); permissão e período inválido não. */
type Falha = { mensagem: string; repetir: boolean };

/** Mensagem do erro de uma consulta; falhas de período voltam para os campos de data. */
function entenderFalha(falha: unknown): Falha & { campos: CamposPeriodo } {
  const erro = asApiError(falha);
  if (erro.status === 403) {
    return { mensagem: 'Seu perfil não permite ver os indicadores. Entre com uma conta de administrador.', repetir: false, campos: {} };
  }
  if (erro.status === 400) {
    const campos: CamposPeriodo = {};
    for (const { campo, mensagem } of erro.errosCampos) {
      if (campo === 'inicio') campos.inicio = 'Informe uma data inicial válida.';
      if (campo === 'fim') campos.fim = 'A data final deve ser igual ou posterior à inicial.';
      if (campo !== 'inicio' && campo !== 'fim') return { mensagem: `${campo}: ${mensagem}`, repetir: false, campos: {} };
    }
    return { mensagem: 'Revise o período informado e aplique de novo.', repetir: false, campos };
  }
  return { mensagem: erro.message, repetir: true, campos: {} };
}

export default function IndicadoresScreen() {
  const { contexto, sessionKey } = useSession();

  if (contexto?.tipo !== 'ADMINISTRADOR') {
    return (
      <Screen title="Indicadores" subtitle={subtitulo}>
        <Notice tone="error" message="Os indicadores são exclusivos do perfil administrador. Entre com uma conta de administrador." />
      </Screen>
    );
  }
  return <Painel key={sessionKey} />;
}

function Painel() {
  const { width } = useWindowDimensions();
  const amplo = width >= 700;
  const [draft, setDraft] = useState({ inicio: '', fim: '' });
  const [campos, setCampos] = useState<CamposPeriodo>({});
  const [periodo, setPeriodo] = useState<Periodo>({ rotulo: descreverPeriodo('', '') });
  const [revisao, setRevisao] = useState(0);

  const [situacoes, setSituacoes] = useState<SolicitacoesPorSituacao[] | null>(null);
  const [carregandoSituacoes, setCarregandoSituacoes] = useState(true);
  const [erroSituacoes, setErroSituacoes] = useState<Falha | null>(null);

  const [pagina, setPagina] = useState(0);
  const [tamanho, setTamanho] = useState(20);
  const [recolhimentos, setRecolhimentos] = useState<Page<RecolhimentoPorMaterial> | null>(null);
  const [carregandoRecolhimentos, setCarregandoRecolhimentos] = useState(true);
  const [erroRecolhimentos, setErroRecolhimentos] = useState<Falha | null>(null);

  useEffect(() => {
    const consulta = new AbortController();
    setCarregandoSituacoes(true);
    setErroSituacoes(null);
    indicadoresService.solicitacoes({ inicio: periodo.inicio, fim: periodo.fim }, consulta.signal)
      .then((linhas) => {
        if (consulta.signal.aborted) return;
        setSituacoes(linhas);
        setCarregandoSituacoes(false);
      })
      .catch((falha: unknown) => {
        if (consulta.signal.aborted) return;
        const { campos: invalidos, ...erro } = entenderFalha(falha);
        setSituacoes(null);
        setErroSituacoes(erro);
        setCampos((atuais) => ({ ...atuais, ...invalidos }));
        setCarregandoSituacoes(false);
      });
    return () => consulta.abort();
  }, [periodo, revisao]);

  useEffect(() => {
    const consulta = new AbortController();
    setCarregandoRecolhimentos(true);
    setErroRecolhimentos(null);
    indicadoresService.recolhimentos({ inicio: periodo.inicio, fim: periodo.fim, page: pagina, size: tamanho }, consulta.signal)
      .then((resultado) => {
        if (consulta.signal.aborted) return;
        const ultimaPagina = Math.max(0, resultado.totalPages - 1);
        if (pagina > ultimaPagina) {
          setPagina(ultimaPagina);
          return;
        }
        setRecolhimentos(resultado);
        setCarregandoRecolhimentos(false);
      })
      .catch((falha: unknown) => {
        if (consulta.signal.aborted) return;
        const { campos: invalidos, ...erro } = entenderFalha(falha);
        setRecolhimentos(null);
        setErroRecolhimentos(erro);
        setCampos((atuais) => ({ ...atuais, ...invalidos }));
        setCarregandoRecolhimentos(false);
      });
    return () => consulta.abort();
  }, [periodo, pagina, tamanho, revisao]);

  function alterar(campo: 'inicio' | 'fim', valor: string) {
    setDraft((atual) => ({ ...atual, [campo]: formatarDataDigitada(valor) }));
    setCampos((atuais) => ({ ...atuais, [campo]: '' }));
  }

  function aplicar() {
    const { inicio, fim, erros } = periodoDosCampos(draft.inicio, draft.fim);
    setCampos(erros);
    if (Object.keys(erros).length) return;
    setPeriodo({ inicio, fim, rotulo: descreverPeriodo(draft.inicio, draft.fim) });
    setPagina(0);
  }

  function limpar() {
    setDraft({ inicio: '', fim: '' });
    setCampos({});
    setPeriodo({ rotulo: descreverPeriodo('', '') });
    setPagina(0);
  }

  const paginacao = recolhimentos ? {
    page: recolhimentos.number, size: recolhimentos.size, totalPages: recolhimentos.totalPages,
    totalElements: recolhimentos.totalElements, loading: carregandoRecolhimentos, onPageChange: setPagina,
    onSizeChange: (valor: number) => { setTamanho(valor); setPagina(0); },
  } : null;

  return (
    <Screen title="Indicadores" subtitle={subtitulo}>
      <Card>
        <Text accessibilityRole="header" style={styles.tituloSecao}>Período</Text>
        <Text style={styles.texto}>
          Vale para os dois quadros abaixo. Deixe em branco para ver todo o histórico.
        </Text>
        <View style={amplo ? styles.linhaCampos : styles.colunaCampos}>
          <View style={amplo ? styles.campo : undefined}>
            <Field label="Data inicial" value={draft.inicio} placeholder="DD/MM/AAAA" inputMode="numeric" maxLength={10}
              error={campos.inicio} onChangeText={(valor) => alterar('inicio', valor)} />
          </View>
          <View style={amplo ? styles.campo : undefined}>
            <Field label="Data final" value={draft.fim} placeholder="DD/MM/AAAA" inputMode="numeric" maxLength={10}
              error={campos.fim} onChangeText={(valor) => alterar('fim', valor)} />
          </View>
        </View>
        <ButtonRow>
          <Button label="Aplicar período" onPress={aplicar} />
          <Button label="Limpar período" variant="ghost" onPress={limpar} />
        </ButtonRow>
      </Card>

      <Card>
        <View style={styles.cabecalhoSecao}>
          <Text accessibilityRole="header" style={styles.tituloSecao}>Solicitações por situação</Text>
          <Text style={styles.texto}>{periodo.rotulo} · pela data de criação da solicitação</Text>
        </View>
        {carregandoSituacoes ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando solicitações por situação" />
        ) : erroSituacoes ? (
          <Notice tone="error" message={erroSituacoes.mensagem}
            onRetry={erroSituacoes.repetir ? () => setRevisao((atual) => atual + 1) : undefined} />
        ) : situacoes ? <TotaisPorSituacao linhas={situacoes} amplo={amplo} /> : null}
      </Card>

      <View style={styles.secaoRecolhimentos}>
        <View style={styles.cabecalhoSecao}>
          <Text accessibilityRole="header" style={styles.tituloSecao}>Recolhimentos por material</Text>
          <Text style={styles.texto}>
            {periodo.rotulo} · pela data de conclusão. Soma só as quantidades efetivas das solicitações concluídas,
            e cada unidade é somada à parte.
          </Text>
        </View>
        {paginacao ? <PaginationSummary {...paginacao} /> : null}
        {carregandoRecolhimentos ? (
          <Card><ActivityIndicator color={colors.primary} accessibilityLabel="Carregando recolhimentos" /></Card>
        ) : erroRecolhimentos ? (
          <Notice tone="error" message={erroRecolhimentos.mensagem}
            onRetry={erroRecolhimentos.repetir ? () => setRevisao((atual) => atual + 1) : undefined} />
        ) : recolhimentos?.content.length ? (
          <Card style={styles.tabela}>
            <TabelaRecolhimentos linhas={recolhimentos.content} amplo={amplo} />
          </Card>
        ) : (
          <Card>
            <EmptyState title="Nenhum recolhimento concluído neste período"
              description="Só entram solicitações concluídas, pela data de conclusão. Altere o período para ver outros resultados." />
          </Card>
        )}
        {paginacao ? <Pagination {...paginacao} /> : null}
      </View>
    </Screen>
  );
}

function TotaisPorSituacao({ linhas, amplo }: { linhas: SolicitacoesPorSituacao[]; amplo: boolean }) {
  const total = somaDosTotais(linhas);
  return (
    <>
      <View accessibilityLabel={`Total de ${total} solicitações no período`} style={styles.total}>
        <Text style={styles.totalNumero}>{inteiroLegivel(total)}</Text>
        <Text style={styles.totalRotulo}>{total === 1 ? 'solicitação criada no período' : 'solicitações criadas no período'}</Text>
      </View>
      {total === 0 ? (
        <Notice tone="info" message="Nenhuma solicitação foi criada neste período, por isso todos os totais estão zerados." />
      ) : null}
      {/* Celular: uma lista, para os selos não quebrarem e os números ficarem alinhados. Desktop: cartões. */}
      <View style={amplo ? styles.cartoes : styles.listaSituacoes}>
        {totaisPorSituacao(linhas).map(({ situacao, total: quantidade }, indice) => (
          <View key={situacao} accessibilityLabel={`${rotulosSituacao[situacao]}: ${quantidade}`}
            style={amplo ? [styles.cartao, quantidade === 0 && styles.cartaoZerado]
              : [styles.linhaSituacao, indice > 0 && styles.linhaDivisoria]}>
            <Badge label={rotulosSituacao[situacao]} tone={tomSituacao[situacao]} />
            <Text style={[amplo ? styles.numero : styles.numeroLinha, quantidade === 0 && styles.numeroZerado]}>
              {inteiroLegivel(quantidade)}
            </Text>
          </View>
        ))}
      </View>
    </>
  );
}

function TabelaRecolhimentos({ linhas, amplo }: { linhas: RecolhimentoPorMaterial[]; amplo: boolean }) {
  return (
    <View accessibilityRole="list">
      {amplo ? (
        <View style={[styles.linha, styles.linhaTitulo]}>
          <Text style={[styles.titulo, styles.colunaMaterial]}>Material</Text>
          <Text style={[styles.titulo, styles.colunaUnidade]}>Unidade</Text>
          <Text style={[styles.titulo, styles.colunaQuantidade]}>Quantidade recolhida</Text>
        </View>
      ) : null}
      {linhas.map((linha, indice) => (
        <View key={`${linha.materialId}-${linha.unidade}`} accessibilityRole="listitem"
          accessibilityLabel={`${linha.nomeMaterial}, ${nomesUnidades[linha.unidade]}: ${quantidadeComUnidade(linha.quantidadeEfetiva, linha.unidade)}`}
          style={[styles.linha, indice > 0 && styles.linhaDivisoria, !amplo && styles.linhaEmpilhada]}>
          <Text style={[styles.material, amplo && styles.colunaMaterial]}>{linha.nomeMaterial}</Text>
          <Text style={[styles.unidade, amplo && styles.colunaUnidade]}>{nomesUnidades[linha.unidade]}</Text>
          <Text style={[styles.quantidade, amplo ? styles.colunaQuantidade : styles.quantidadeEmpilhada]}>
            {quantidadeComUnidade(linha.quantidadeEfetiva, linha.unidade)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tituloSecao: { color: colors.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  texto: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  cabecalhoSecao: { gap: 4 },
  colunaCampos: { gap: 12 },
  linhaCampos: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  campo: { flex: 1, minWidth: 200 },
  total: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 },
  totalNumero: { color: colors.text, fontSize: 40, fontWeight: '800', letterSpacing: -1, lineHeight: 46 },
  totalRotulo: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  cartoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cartao: {
    flexGrow: 1, flexBasis: 130, minWidth: 0, gap: 10, padding: 14, borderRadius: radius.card, borderWidth: 1,
    borderColor: colors.borderStrong, backgroundColor: colors.surface,
  },
  cartaoZerado: { backgroundColor: colors.background },
  numero: { color: colors.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.8, lineHeight: 38 },
  numeroZerado: { color: colors.muted },
  listaSituacoes: { borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.card, overflow: 'hidden' },
  linhaSituacao: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: colors.surface,
  },
  numeroLinha: { color: colors.text, fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  secaoRecolhimentos: { gap: 14 },
  tabela: { padding: 0, gap: 0, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 14 },
  linhaEmpilhada: { flexWrap: 'wrap', gap: 4 },
  linhaTitulo: { backgroundColor: colors.background, paddingVertical: 12 },
  linhaDivisoria: { borderTopWidth: 1, borderTopColor: colors.border },
  titulo: { color: colors.muted, fontSize: 13, fontWeight: '700', letterSpacing: 0.4 },
  colunaMaterial: { flex: 2, minWidth: 0 },
  colunaUnidade: { flex: 1.4, minWidth: 0 },
  colunaQuantidade: { flex: 1.4, minWidth: 0, textAlign: 'right' },
  material: { color: colors.text, fontSize: 16, fontWeight: '700' },
  unidade: { color: colors.muted, fontSize: 14 },
  quantidade: { color: colors.text, fontSize: 18, fontWeight: '800' },
  quantidadeEmpilhada: { flexBasis: '100%', marginTop: 2 },
});
