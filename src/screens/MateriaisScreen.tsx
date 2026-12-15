import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ConfirmDialog, EmptyState, Field, Notice, Pagination, PaginationSummary, Screen, Select } from '../components/ui';
import { asApiError, fieldErrors } from '../services/http';
import { materiaisService } from '../services/materiais';
import { colors } from '../theme';
import type { Page } from '../types/api';
import type { MaterialResponse, UnidadeMaterial } from '../types/material';

const filtros = [
  { label: 'Todos', value: 'todos' },
  { label: 'Ativos', value: 'ativos' },
  { label: 'Inativos', value: 'inativos' },
];

const unidades = [
  { label: 'Quilograma (kg)', value: 'KG' },
  { label: 'Litro (L)', value: 'LITRO' },
  { label: 'Unidade', value: 'UNIDADE' },
];

interface Formulario {
  nome: string;
  descricao: string;
  unidade: UnidadeMaterial | '';
  orientacaoPreparo: string;
}

type Painel =
  | { tipo: 'novo'; formulario: Formulario }
  | { tipo: 'consultando'; id: number; editar: boolean }
  | { tipo: 'erroConsulta'; id: number; editar: boolean; mensagem: string }
  | { tipo: 'detalhe'; material: MaterialResponse }
  | { tipo: 'edicao'; material: MaterialResponse; formulario: Formulario };

const formularioVazio: Formulario = { nome: '', descricao: '', unidade: '', orientacaoPreparo: '' };

function painelEdicao(material: MaterialResponse): Painel {
  return {
    tipo: 'edicao',
    material,
    formulario: {
      nome: material.nome,
      descricao: material.descricao ?? '',
      unidade: material.unidade,
      orientacaoPreparo: material.orientacaoPreparo ?? '',
    },
  };
}

function unidadeLegivel(unidade: UnidadeMaterial) {
  return unidades.find((opcao) => opcao.value === unidade)?.label ?? unidade;
}

export default function MateriaisScreen() {
  const [filtro, setFiltro] = useState('todos');
  const [pagina, setPagina] = useState(0);
  const [tamanho, setTamanho] = useState(20);
  const [revisaoLista, setRevisaoLista] = useState(0);
  const [lista, setLista] = useState<Page<MaterialResponse> | null>(null);
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [erroLista, setErroLista] = useState('');
  const [painel, setPainel] = useState<Painel | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroPainel, setErroPainel] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [confirmacao, setConfirmacao] = useState<MaterialResponse | null>(null);
  const [enviando, setEnviando] = useState(false);
  const envioEmAndamento = useRef(false);

  useEffect(() => {
    const consulta = new AbortController();
    setCarregandoLista(true);
    setErroLista('');
    const ativo = filtro === 'todos' ? undefined : filtro === 'ativos';

    materiaisService.listar({ ativo, page: pagina, size: tamanho }, consulta.signal)
      .then((resultado) => {
        if (consulta.signal.aborted) return;
        const ultimaPagina = Math.max(0, resultado.totalPages - 1);
        if (resultado.number > ultimaPagina) {
          setPagina(ultimaPagina);
          return;
        }
        setLista(resultado);
        setCarregandoLista(false);
      })
      .catch((error: unknown) => {
        if (consulta.signal.aborted) return;
        setLista(null);
        setErroLista(asApiError(error).message);
        setCarregandoLista(false);
      });

    return () => consulta.abort();
  }, [filtro, pagina, tamanho, revisaoLista]);

  useEffect(() => {
    if (painel?.tipo !== 'consultando') return;
    const consulta = new AbortController();
    const { id, editar } = painel;

    materiaisService.buscar(id, consulta.signal)
      .then((material) => {
        if (consulta.signal.aborted) return;
        const proximo: Painel = editar ? painelEdicao(material) : { tipo: 'detalhe', material };
        setPainel((atual) => atual === painel ? proximo : atual);
      })
      .catch((error: unknown) => {
        if (consulta.signal.aborted) return;
        const proximo: Painel = { tipo: 'erroConsulta', id, editar, mensagem: asApiError(error).message };
        setPainel((atual) => atual === painel ? proximo : atual);
      });

    return () => consulta.abort();
  }, [painel]);

  function recarregarLista() {
    setCarregandoLista(true);
    setRevisaoLista((atual) => atual + 1);
  }

  function abrirPainel(proximo: Painel | null) {
    if (envioEmAndamento.current) return;
    setSucesso('');
    setErroPainel('');
    setErros({});
    setPainel(proximo);
  }

  function alterarCampo<K extends keyof Formulario>(campo: K, valor: Formulario[K]) {
    if (envioEmAndamento.current) return;
    setPainel((atual) => {
      if (atual?.tipo !== 'novo' && atual?.tipo !== 'edicao') return atual;
      return { ...atual, formulario: { ...atual.formulario, [campo]: valor } };
    });
    setErros((atuais) => ({ ...atuais, [campo]: '' }));
    setErroPainel('');
  }

  async function salvar() {
    if (envioEmAndamento.current || (painel?.tipo !== 'novo' && painel?.tipo !== 'edicao')) return;

    const { formulario } = painel;
    const nome = formulario.nome.trim();
    const errosValidacao: Record<string, string> = {};
    if (!nome) errosValidacao.nome = 'Informe o nome do material.';
    if (nome.length > 80) errosValidacao.nome = 'Use até 80 caracteres.';
    if (!formulario.unidade) errosValidacao.unidade = 'Escolha uma unidade.';
    setErros(errosValidacao);
    setErroPainel('');
    if (Object.keys(errosValidacao).length || !formulario.unidade) return;

    const request = {
      nome,
      descricao: formulario.descricao.trim() || null,
      unidade: formulario.unidade,
      orientacaoPreparo: formulario.orientacaoPreparo.trim() || null,
    };
    envioEmAndamento.current = true;
    setEnviando(true);
    try {
      const salvo = painel.tipo === 'edicao'
        ? await materiaisService.atualizar(painel.material.id, request)
        : await materiaisService.cadastrar(request);
      setPainel({ tipo: 'detalhe', material: salvo });
      setSucesso(painel.tipo === 'novo' ? 'Material cadastrado.' : 'Material atualizado.');
      recarregarLista();
    } catch (error) {
      const falha = asApiError(error);
      setErros({ ...fieldErrors(falha), ...(falha.codigo === 'DUPLICIDADE' ? { nome: falha.message } : {}) });
      setErroPainel(falha.message);
    } finally {
      envioEmAndamento.current = false;
      setEnviando(false);
    }
  }

  async function alterarSituacao() {
    if (!confirmacao || envioEmAndamento.current) return;
    envioEmAndamento.current = true;
    setEnviando(true);
    setSucesso('');
    setErroPainel('');
    try {
      const atualizado = await materiaisService.alterarSituacao(confirmacao.id, !confirmacao.ativo);
      setPainel({ tipo: 'detalhe', material: atualizado });
      setSucesso(atualizado.ativo ? 'Material reativado.' : 'Material inativado.');
      recarregarLista();
    } catch (error) {
      setErroPainel(asApiError(error).message);
    } finally {
      setConfirmacao(null);
      envioEmAndamento.current = false;
      setEnviando(false);
    }
  }

  const formulario = painel?.tipo === 'novo' || painel?.tipo === 'edicao' ? painel.formulario : null;
  const material = painel?.tipo === 'detalhe' ? painel.material : null;
  const fechar = () => abrirPainel(null);

  return (
    <Screen
      key={painel ? 'painel' : 'catalogo'}
      title="Materiais"
      subtitle="Gerencie o catálogo de materiais recicláveis."
      action={!painel ? (
        <Button label="Novo material" onPress={() => abrirPainel({ tipo: 'novo', formulario: formularioVazio })} />
      ) : undefined}
    >
      {sucesso ? <Notice tone="success" message={sucesso} /> : null}

      {painel ? (
        <Card style={styles.painel}>
          {erroPainel ? <Notice tone="error" message={erroPainel} /> : null}

          {painel.tipo === 'consultando' ? (
            <>
              <View style={styles.carregamento} accessibilityLiveRegion="polite">
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.secundario}>Consultando material…</Text>
              </View>
              <View style={styles.acoes}><Button label="Fechar" variant="ghost" onPress={fechar} /></View>
            </>
          ) : null}

          {painel.tipo === 'erroConsulta' ? (
            <>
              <Notice
                tone="error"
                message={painel.mensagem}
                onRetry={() => abrirPainel({ tipo: 'consultando', id: painel.id, editar: painel.editar })}
              />
              <View style={styles.acoes}><Button label="Fechar" variant="ghost" onPress={fechar} /></View>
            </>
          ) : null}

          {formulario ? (
            <>
              <Text accessibilityRole="header" style={styles.titulo}>{painel.tipo === 'novo' ? 'Novo material' : 'Editar material'}</Text>
              <Field
                label="Nome"
                placeholder="Ex.: Garrafa PET"
                required
                maxLength={80}
                value={formulario.nome}
                onChangeText={(valor) => alterarCampo('nome', valor)}
                editable={!enviando}
                error={erros.nome}
              />
              <Select
                label="Unidade"
                required
                value={formulario.unidade}
                options={unidades}
                onChange={(valor) => {
                  if (valor === 'KG' || valor === 'LITRO' || valor === 'UNIDADE') alterarCampo('unidade', valor);
                }}
                disabled={enviando}
                error={erros.unidade}
              />
              <Field
                label="Descrição"
                placeholder="Ex.: Garrafas e embalagens de plástico"
                value={formulario.descricao}
                onChangeText={(valor) => alterarCampo('descricao', valor)}
                editable={!enviando}
                error={erros.descricao}
                multiline
              />
              <Field
                label="Orientação de preparo"
                placeholder="Ex.: Lave, seque e amasse antes de entregar"
                value={formulario.orientacaoPreparo}
                onChangeText={(valor) => alterarCampo('orientacaoPreparo', valor)}
                editable={!enviando}
                error={erros.orientacaoPreparo}
                multiline
              />
              <View style={styles.acoes}>
                <Button label="Salvar material" onPress={salvar} loading={enviando} disabled={enviando} />
                <Button label="Cancelar" variant="ghost" disabled={enviando} onPress={fechar} />
              </View>
            </>
          ) : null}

          {material ? (
            <>
              <View style={styles.cabecalho}>
                <Text accessibilityRole="header" style={[styles.titulo, styles.nome]}>{material.nome}</Text>
                <Text style={[styles.situacao, material.ativo ? styles.ativo : styles.inativo]}>{material.ativo ? 'Ativo' : 'Inativo'}</Text>
              </View>
              <Text style={styles.rotulo}>Unidade</Text>
              <Text style={styles.conteudo}>{unidadeLegivel(material.unidade)}</Text>
              <Text style={styles.rotulo}>Descrição</Text>
              <Text style={styles.conteudo}>{material.descricao || 'Sem descrição.'}</Text>
              <Text style={styles.rotulo}>Orientação de preparo</Text>
              <Text style={styles.conteudo}>{material.orientacaoPreparo || 'Sem orientação de preparo.'}</Text>
              <View style={styles.acoes}>
                <Button label="Editar" onPress={() => abrirPainel(painelEdicao(material))} disabled={enviando} />
                <Button
                  label={material.ativo ? 'Inativar' : 'Reativar'}
                  variant={material.ativo ? 'danger' : 'secondary'}
                  onPress={() => setConfirmacao(material)}
                  disabled={enviando}
                />
                <Button label="Fechar" variant="ghost" onPress={fechar} disabled={enviando} />
              </View>
            </>
          ) : null}
        </Card>
      ) : null}

      {!painel ? (
        <Card style={styles.painel}>
          <Text accessibilityRole="header" style={styles.titulo}>Catálogo</Text>
          <Select
            label="Situação"
            value={filtro}
            options={filtros}
            onChange={(valor) => {
              if (valor === filtro) return;
              setFiltro(valor);
              setPagina(0);
              setCarregandoLista(true);
            }}
          />
          {lista && !erroLista ? (
            <PaginationSummary
              page={lista.number}
              size={lista.size}
              totalPages={lista.totalPages}
              totalElements={lista.totalElements}
              loading={carregandoLista}
              onPageChange={(novaPagina) => {
                if (novaPagina === pagina) return;
                setPagina(novaPagina);
                setCarregandoLista(true);
              }}
              onSizeChange={(novoTamanho) => {
                if (novoTamanho === tamanho) return;
                setTamanho(novoTamanho);
                setPagina(0);
                setCarregandoLista(true);
              }}
            />
          ) : null}
          {carregandoLista ? (
            <View style={styles.carregamento} accessibilityLiveRegion="polite">
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.secundario}>Carregando materiais…</Text>
            </View>
          ) : erroLista ? (
            <Notice tone="error" message={erroLista} onRetry={recarregarLista} />
          ) : lista?.content.length ? (
            <View>
              {lista.content.map((item) => (
                <View key={item.id} style={styles.item}>
                  <View style={styles.cabecalho}>
                    <Text style={[styles.rotulo, styles.nome]}>{item.nome}</Text>
                    <Text style={[styles.situacao, item.ativo ? styles.ativo : styles.inativo]}>{item.ativo ? 'Ativo' : 'Inativo'}</Text>
                  </View>
                  <Text style={styles.secundario}>{unidadeLegivel(item.unidade)}</Text>
                  <View style={styles.acoes}>
                    <Button
                      label="Detalhes"
                      accessibilityLabel={`Detalhes de ${item.nome}`}
                      variant="secondary"
                      onPress={() => abrirPainel({ tipo: 'consultando', id: item.id, editar: false })}
                      disabled={enviando}
                    />
                    <Button
                      label="Editar"
                      accessibilityLabel={`Editar ${item.nome}`}
                      variant="ghost"
                      onPress={() => abrirPainel({ tipo: 'consultando', id: item.id, editar: true })}
                      disabled={enviando}
                    />
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <EmptyState
              title="Nenhum material encontrado"
              description={filtro === 'todos' ? 'Cadastre um material para começar.' : 'Nenhum material corresponde à situação selecionada.'}
            />
          )}
          {lista && !erroLista ? (
            <Pagination
              page={lista.number}
              size={lista.size}
              totalPages={lista.totalPages}
              totalElements={lista.totalElements}
              loading={carregandoLista}
              onPageChange={(novaPagina) => {
                if (novaPagina === pagina) return;
                setPagina(novaPagina);
                setCarregandoLista(true);
              }}
              onSizeChange={(novoTamanho) => {
                if (novoTamanho === tamanho) return;
                setTamanho(novoTamanho);
                setPagina(0);
                setCarregandoLista(true);
              }}
            />
          ) : null}
        </Card>
      ) : null}

      <ConfirmDialog
        visible={confirmacao !== null}
        title={confirmacao?.ativo ? 'Inativar material' : 'Reativar material'}
        message={confirmacao ? `Confirma ${confirmacao.ativo ? 'inativar' : 'reativar'} “${confirmacao.nome}”?` : undefined}
        confirmLabel={confirmacao?.ativo ? 'Inativar' : 'Reativar'}
        destructive={confirmacao?.ativo}
        loading={enviando}
        onConfirm={alterarSituacao}
        onCancel={() => {
          if (!envioEmAndamento.current) setConfirmacao(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  painel: {
    gap: 12,
    minWidth: 0,
  },
  titulo: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '700',
  },
  cabecalho: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  nome: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  rotulo: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  conteudo: {
    color: colors.text,
    fontSize: 15,
  },
  secundario: {
    color: colors.muted,
    fontSize: 14,
    flexShrink: 1,
  },
  situacao: {
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 13,
    fontWeight: '600',
  },
  ativo: {
    backgroundColor: colors.primarySoft,
    color: colors.primary,
  },
  inativo: {
    backgroundColor: colors.background,
    color: colors.muted,
  },
  carregamento: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  acoes: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  item: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    gap: 8,
    paddingVertical: 12,
    minWidth: 0,
  },
});
