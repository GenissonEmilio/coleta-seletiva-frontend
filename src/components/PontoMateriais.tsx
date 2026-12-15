import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ConfirmDialog, EmptyState, Field, Notice, Pagination, PaginationSummary, Select } from './ui';
import { asApiError, fieldErrors } from '../services/http';
import { materiaisService } from '../services/materiais';
import { pontoMateriaisService } from '../services/pontoMateriais';
import { colors } from '../theme';
import type { Page } from '../types/api';
import type { MaterialResponse, UnidadeMaterial } from '../types/material';
import type { PontoMaterialResponse } from '../types/pontoMaterial';

const unidades: Record<UnidadeMaterial, string> = { KG: 'kg', LITRO: 'L', UNIDADE: 'un.' };

type Material = Pick<MaterialResponse, 'id' | 'nome' | 'unidade'>;
type Formulario = { editando: boolean; material: Material | null; observacoes: string; limite: string };

interface Props {
  pontoId: number;
  nomePonto: string;
  onClose: () => void;
}

function limiteLegivel(limite: number) {
  return String(limite).replace('.', ',');
}

export default function PontoMateriais({ pontoId, nomePonto, onClose }: Props) {
  const [lista, setLista] = useState<Page<PontoMaterialResponse> | null>(null);
  const [pagina, setPagina] = useState(0);
  const [tamanho, setTamanho] = useState(20);
  const [revisao, setRevisao] = useState(0);
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState('');
  const [catalogo, setCatalogo] = useState<Page<MaterialResponse> | null>(null);
  const [paginaCatalogo, setPaginaCatalogo] = useState(0);
  const [tamanhoCatalogo, setTamanhoCatalogo] = useState(10);
  const [revisaoCatalogo, setRevisaoCatalogo] = useState(0);
  const [erroCatalogo, setErroCatalogo] = useState('');
  const [form, setForm] = useState<Formulario | null>(null);
  const [remocao, setRemocao] = useState<PontoMaterialResponse | null>(null);
  const [erroAcao, setErroAcao] = useState('');
  const [erros, setErros] = useState<Record<string, string>>({});
  const [sucesso, setSucesso] = useState('');
  const [enviando, setEnviando] = useState(false);
  const envio = useRef(false);
  const associando = form !== null && !form.editando;

  useEffect(() => {
    const consulta = new AbortController();
    setCarregando(true);
    setErroLista('');

    pontoMateriaisService.listar(pontoId, { page: pagina, size: tamanho }, consulta.signal)
      .then((resultado) => {
        if (consulta.signal.aborted) return;

        const ultima = Math.max(0, resultado.totalPages - 1);
        if (pagina > ultima) {
          setPagina(ultima);
          return;
        }

        setLista(resultado);
        setCarregando(false);
      })
      .catch((falha: unknown) => {
        if (consulta.signal.aborted) return;
        setLista(null);
        setErroLista(asApiError(falha).message);
        setCarregando(false);
      });

    return () => consulta.abort();
  }, [pontoId, pagina, tamanho, revisao]);

  useEffect(() => {
    if (!associando) return;

    const consulta = new AbortController();
    setCatalogo(null);
    setErroCatalogo('');

    materiaisService.listar({ ativo: true, page: paginaCatalogo, size: tamanhoCatalogo }, consulta.signal)
      .then((resultado) => {
        if (consulta.signal.aborted) return;
        const ultima = Math.max(0, resultado.totalPages - 1);
        if (paginaCatalogo > ultima) {
          setPaginaCatalogo(ultima);
          return;
        }
        setCatalogo(resultado);
      })
      .catch((falha: unknown) => {
        if (!consulta.signal.aborted) setErroCatalogo(asApiError(falha).message);
      });

    return () => consulta.abort();
  }, [associando, paginaCatalogo, tamanhoCatalogo, revisaoCatalogo]);

  function abrirFormulario(vinculo?: PontoMaterialResponse) {
    setErroAcao('');
    setErros({});
    setSucesso('');
    setCatalogo(null);
    setPaginaCatalogo(0);
    setForm({
      editando: !!vinculo,
      material: vinculo ? { id: vinculo.materialId, nome: vinculo.nomeMaterial, unidade: vinculo.unidade } : null,
      observacoes: vinculo?.observacoes ?? '',
      limite: vinculo?.limitePorSolicitacao == null ? '' : limiteLegivel(vinculo.limitePorSolicitacao),
    });
  }

  async function executar(operacao: () => Promise<unknown>, mensagem: string) {
    if (envio.current) return;
    envio.current = true;
    setEnviando(true);
    setErroAcao('');
    setErros({});
    setSucesso('');

    try {
      await operacao();
      setForm(null);
      setSucesso(mensagem);
      setCarregando(true);
      setRevisao((atual) => atual + 1);
    } catch (falha) {
      setErroAcao(asApiError(falha).message);
      setErros(fieldErrors(falha));
    } finally {
      envio.current = false;
      setEnviando(false);
      setRemocao(null);
    }
  }

  function salvar() {
    if (!form || envio.current) return;
    const { material } = form;
    if (!material) {
      setErros({ materialId: 'Selecione um material.' });
      return;
    }

    const texto = form.limite.trim().replace(',', '.');
    const limite = texto ? Number(texto) : null;
    if (limite !== null && (!/^[+-]?\d+(\.\d+)?$/.test(texto) || !Number.isFinite(limite))) {
      setErroAcao('');
      setErros({ limitePorSolicitacao: 'Informe um número válido.' });
      return;
    }

    void executar(
      () => pontoMateriaisService.salvar(pontoId, material.id, {
        observacoes: form.observacoes.trim() || null,
        limitePorSolicitacao: limite,
      }),
      'Vínculo salvo.',
    );
  }

  if (form) {
    const unidade = form.material ? unidades[form.material.unidade] : null;

    return (
      <Card>
        <Text accessibilityRole="header" style={styles.titulo}>
          {form.editando ? 'Editar vínculo' : 'Associar material'}
        </Text>
        <Text style={styles.texto}>{nomePonto}</Text>
        {erroAcao ? <Notice tone="error" message={erroAcao} /> : null}

        {associando ? (
          <>
            {erroCatalogo ? (
              <Notice tone="error" message={erroCatalogo} onRetry={() => setRevisaoCatalogo((atual) => atual + 1)} />
            ) : catalogo ? (
              catalogo.content.length ? (
                <>
                  <Select
                    label="Material"
                    required
                    value={form.material?.id ?? 0}
                    options={catalogo.content.map((material) => ({
                      label: `${material.nome} (${unidades[material.unidade]})`,
                      value: material.id,
                    }))}
                    disabled={enviando}
                    error={erros.materialId}
                    onChange={(id) => {
                      const material = catalogo.content.find((item) => item.id === id);
                      if (!material) return;
                      setForm({ ...form, material });
                      setErroAcao('');
                      setErros({});
                    }}
                  />
                  <Pagination page={catalogo.number} size={catalogo.size}
                    totalElements={catalogo.totalElements} totalPages={catalogo.totalPages} loading={enviando}
                    onPageChange={setPaginaCatalogo} onSizeChange={(novoTamanho) => {
                      setTamanhoCatalogo(novoTamanho);
                      setPaginaCatalogo(0);
                    }} />
                </>
              ) : <EmptyState title="Nenhum material ativo encontrado" />
            ) : <ActivityIndicator accessibilityLabel="Carregando catálogo" color={colors.primary} />}
            {form.material ? <Text style={styles.texto}>Selecionado · {form.material.nome}</Text> : null}
          </>
        ) : <Text style={styles.rotulo}>{form.material?.nome}</Text>}

        <Field label={unidade ? `Limite por solicitação (${unidade})` : 'Limite por solicitação'}
          placeholder="Sem limite"
          value={form.limite} error={erros.limitePorSolicitacao} editable={!enviando}
          onChangeText={(limite) => {
            setForm({ ...form, limite });
            setErroAcao('');
            setErros((atuais) => ({ ...atuais, limitePorSolicitacao: '' }));
          }} />
        <Field label="Observações" placeholder="Ex.: Somente papel limpo" multiline value={form.observacoes} error={erros.observacoes}
          editable={!enviando} onChangeText={(observacoes) => {
            setForm({ ...form, observacoes });
            setErroAcao('');
            setErros((atuais) => ({ ...atuais, observacoes: '' }));
          }} />
        <View style={styles.acoes}>
          <Button label="Salvar vínculo" onPress={salvar} loading={enviando}
            disabled={enviando || (associando && !catalogo?.content.length)} />
          <Button label="Cancelar" variant="ghost" disabled={enviando} onPress={() => {
            setForm(null);
            setErroAcao('');
            setErros({});
          }} />
        </View>
      </Card>
    );
  }

  return (
    <Card>
      <Text accessibilityRole="header" style={styles.titulo}>Materiais aceitos</Text>
      <Text style={styles.texto}>{nomePonto}</Text>
      <View style={styles.acoes}>
        <Button label="Associar material" disabled={enviando} onPress={() => abrirFormulario()} />
        <Button label="Voltar ao ponto" variant="ghost" disabled={enviando} onPress={onClose} />
      </View>
      {sucesso ? <Notice tone="success" message={sucesso} /> : null}
      {erroAcao ? <Notice tone="error" message={erroAcao} /> : null}

      {lista ? (
        <PaginationSummary page={lista.number} size={lista.size} totalPages={lista.totalPages}
        totalElements={lista.totalElements} loading={carregando || enviando} onPageChange={setPagina}
        onSizeChange={(novoTamanho) => { setTamanho(novoTamanho); setPagina(0); }} />
      ) : null}
      {carregando ? (
        <ActivityIndicator accessibilityLabel="Carregando materiais aceitos" color={colors.primary} />
      ) : erroLista ? (
        <Notice tone="error" message={erroLista} onRetry={() => setRevisao((atual) => atual + 1)} />
      ) : lista?.content.length ? (
        <View>
          {lista.content.map((vinculo) => (
            <View key={vinculo.materialId} style={styles.linha}>
              <Text style={styles.rotulo}>{vinculo.nomeMaterial} ({unidades[vinculo.unidade]})</Text>
              <Text style={styles.texto}>{
                vinculo.limitePorSolicitacao === null
                  ? 'Sem limite por solicitação'
                  : `Limite por solicitação · ${limiteLegivel(vinculo.limitePorSolicitacao)} ${unidades[vinculo.unidade]}`
              }</Text>
              {vinculo.observacoes ? <Text style={styles.texto}>{vinculo.observacoes}</Text> : null}
              <View style={styles.acoes}>
                <Button label="Editar" accessibilityLabel={`Editar vínculo de ${vinculo.nomeMaterial}`}
                  variant="secondary" disabled={enviando} onPress={() => abrirFormulario(vinculo)} />
                <Button label="Remover" accessibilityLabel={`Remover vínculo de ${vinculo.nomeMaterial}`}
                  variant="danger" disabled={enviando} onPress={() => setRemocao(vinculo)} />
              </View>
            </View>
          ))}
        </View>
      ) : <EmptyState title="Este ponto ainda não aceita materiais" />}

      {lista ? <Pagination page={lista.number} size={lista.size} totalPages={lista.totalPages}
        totalElements={lista.totalElements} loading={carregando || enviando} onPageChange={setPagina}
        onSizeChange={(novoTamanho) => { setTamanho(novoTamanho); setPagina(0); }} /> : null}

      <ConfirmDialog
        visible={remocao !== null}
        title="Remover vínculo"
        message={remocao ? `Remover “${remocao.nomeMaterial}” dos materiais aceitos por este ponto?` : undefined}
        confirmLabel="Confirmar remoção"
        destructive
        loading={enviando}
        onConfirm={() => {
          if (remocao) void executar(() => pontoMateriaisService.remover(pontoId, remocao.materialId), 'Vínculo removido.');
        }}
        onCancel={() => { if (!envio.current) setRemocao(null); }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  titulo: { color: colors.text, fontSize: 20, fontWeight: '700' },
  rotulo: { color: colors.text, fontSize: 15, fontWeight: '700' },
  texto: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  linha: { borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 12, gap: 8 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});