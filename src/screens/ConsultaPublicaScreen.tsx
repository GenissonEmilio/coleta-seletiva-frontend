import { useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button, Card, EmptyState, Field, Notice, Pagination, Screen, Select } from '../components/ui';
import { useSession } from '../context/SessionContext';
import type { RootTabs } from '../navigation/AppNavigator';
import { consultaPublicaService } from '../services/consultaPublica';
import { asApiError } from '../services/http';
import { colors } from '../theme';
import type { Page } from '../types/api';
import type { PontoPublicoDetalheResponse, PontoPublicoResponse } from '../types/consultaPublica';
import type { MaterialResponse, UnidadeMaterial } from '../types/material';

type Filtros = {
  nome: string;
  municipio: string;
  bairro: string;
  material: Pick<MaterialResponse, 'id' | 'nome'> | null;
};

const filtrosVazios: Filtros = { nome: '', municipio: '', bairro: '', material: null };
const unidades: Record<UnidadeMaterial, string> = { KG: 'kg', LITRO: 'L', UNIDADE: 'un.' };

export default function ConsultaPublicaScreen() {
  const { contexto } = useSession();
  const navigation = useNavigation<BottomTabNavigationProp<RootTabs>>();
  const { width } = useWindowDimensions();
  const [draft, setDraft] = useState(filtrosVazios);
  const [filtros, setFiltros] = useState(filtrosVazios);
  const [pagina, setPagina] = useState(0);
  const [tamanho, setTamanho] = useState(20);
  const [lista, setLista] = useState<Page<PontoPublicoResponse> | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);
  const [pontoId, setPontoId] = useState<number | null>(null);
  const [selecionandoMaterial, setSelecionandoMaterial] = useState(false);

  useEffect(() => {
    const consulta = new AbortController();
    setCarregando(true);
    setErro('');

    consultaPublicaService.buscarPontos({
      nome: filtros.nome.trim() || undefined,
      municipio: filtros.municipio.trim() || undefined,
      bairro: filtros.bairro.trim() || undefined,
      materialId: filtros.material?.id,
      page: pagina,
      size: tamanho,
    }, consulta.signal)
      .then((resultado) => {
        if (consulta.signal.aborted) return;
        const ultimaPagina = Math.max(0, resultado.totalPages - 1);
        if (pagina > ultimaPagina) {
          setPagina(ultimaPagina);
          return;
        }
        setLista(resultado);
        setCarregando(false);
      })
      .catch((falha: unknown) => {
        if (consulta.signal.aborted) return;
        setLista(null);
        setErro(asApiError(falha).message);
        setCarregando(false);
      });

    return () => consulta.abort();
  }, [filtros, pagina, tamanho, tentativa]);

  function buscar(novosFiltros: Filtros) {
    setCarregando(true);
    setFiltros({ ...novosFiltros });
    setPagina(0);
  }

  if (pontoId !== null) {
    return (
      <Screen key="detalhe" title="Detalhe do ponto">
        <DetalhePublico key={pontoId} id={pontoId} onClose={() => setPontoId(null)}
          onSolicitar={contexto?.tipo === 'MORADOR'
            ? (id) => navigation.navigate('NovaSolicitacao', { pontoId: id })
            : undefined} />
      </Screen>
    );
  }

  if (selecionandoMaterial) {
    return (
      <Screen key="material" title="Escolher material">
        <FiltroMaterial selecionado={draft.material?.id ?? 0}
          onClose={() => setSelecionandoMaterial(false)}
          onSelect={(material) => {
            setDraft((atual) => ({ ...atual, material }));
            setSelecionandoMaterial(false);
          }} />
      </Screen>
    );
  }

  const amplo = width >= 900;

  return (
    <Screen key="busca" title="Consultar pontos de coleta">
      <Card>
        <View style={amplo ? styles.grade : styles.campos}>
          <View style={amplo ? styles.coluna : undefined}>
            <Field label="Nome do ponto" value={draft.nome} maxLength={120}
              onChangeText={(nome) => setDraft((atual) => ({ ...atual, nome }))} />
          </View>
          <View style={amplo ? styles.coluna : undefined}>
            <Field label="Município" value={draft.municipio} maxLength={80}
              onChangeText={(municipio) => setDraft((atual) => ({ ...atual, municipio }))} />
          </View>
          <View style={amplo ? styles.coluna : undefined}>
            <Field label="Bairro" value={draft.bairro} maxLength={80}
              onChangeText={(bairro) => setDraft((atual) => ({ ...atual, bairro }))} />
          </View>
        </View>

        <Text style={styles.texto}>Material · {draft.material?.nome ?? 'Todos'}</Text>
        <View style={styles.acoes}>
          <Button label="Buscar" onPress={() => buscar(draft)} />
          <Button label="Escolher material" variant="secondary" onPress={() => setSelecionandoMaterial(true)} />
          <Button label="Limpar filtros" variant="ghost" onPress={() => {
            setDraft(filtrosVazios);
            buscar(filtrosVazios);
          }} />
        </View>
      </Card>

      <Card>
        {carregando ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel="Buscando pontos de coleta" />
        ) : erro ? (
          <Notice tone="error" message={erro} onRetry={() => setTentativa((atual) => atual + 1)} />
        ) : lista?.content.length ? (
          <View>
            {lista.content.map((ponto) => (
              <View key={ponto.id} style={styles.linha}>
                <Text accessibilityRole="header" style={styles.titulo}>{ponto.nome}</Text>
                <Text style={styles.texto}>{ponto.bairro} · {ponto.municipio}/{ponto.uf}</Text>
                {ponto.horarios ? <Text style={styles.texto}>{ponto.horarios}</Text> : null}
                <Text style={styles.texto}>Recolhimento domiciliar · {ponto.recolhimentoDomiciliar ? 'Sim' : 'Não'}</Text>
                <View style={styles.acoes}>
                  <Button label="Ver detalhes" accessibilityLabel={`Ver detalhes de ${ponto.nome}`}
                    variant="secondary" onPress={() => setPontoId(ponto.id)} />
                </View>
              </View>
            ))}
          </View>
        ) : (
          <EmptyState title="Nenhum ponto encontrado" description="Altere os filtros ou limpe a busca." />
        )}

        {lista ? <Pagination page={lista.number} size={lista.size} totalPages={lista.totalPages}
          totalElements={lista.totalElements} loading={carregando} onPageChange={setPagina}
          onSizeChange={(valor) => { setTamanho(valor); setPagina(0); }} /> : null}
      </Card>
    </Screen>
  );
}

interface FiltroMaterialProps {
  selecionado: number;
  onClose: () => void;
  onSelect: (material: Filtros['material']) => void;
}

function FiltroMaterial({ selecionado, onClose, onSelect }: FiltroMaterialProps) {
  const [materiais, setMateriais] = useState<Page<MaterialResponse> | null>(null);
  const [pagina, setPagina] = useState(0);
  const [tentativa, setTentativa] = useState(0);
  const [erro, setErro] = useState('');

  useEffect(() => {
    const consulta = new AbortController();
    setMateriais(null);
    setErro('');

    consultaPublicaService.listarMateriais({ page: pagina, size: 10 }, consulta.signal)
      .then((resultado) => {
        if (!consulta.signal.aborted) setMateriais(resultado);
      })
      .catch((falha: unknown) => {
        if (!consulta.signal.aborted) setErro(asApiError(falha).message);
      });

    return () => consulta.abort();
  }, [pagina, tentativa]);

  return (
    <Card>
      {erro ? <Notice tone="error" message={erro} onRetry={() => setTentativa((atual) => atual + 1)} />
        : materiais ? (
          materiais.content.length ? (
            <Select label="Material aceito" value={selecionado}
              options={materiais.content.map((material) => ({
                label: `${material.nome} (${unidades[material.unidade]})`,
                value: material.id,
              }))}
              onChange={(id) => {
                const material = materiais.content.find((item) => item.id === id);
                if (material) onSelect({ id: material.id, nome: material.nome });
              }} />
          ) : <EmptyState title="Nenhum material disponível" />
        ) : <ActivityIndicator color={colors.primary} accessibilityLabel="Carregando materiais públicos" />}
      {materiais && materiais.totalPages > 1 ? (
        <View style={styles.acoes}>
          <Button label="Materiais anteriores" variant="secondary" disabled={materiais.number === 0}
            onPress={() => setPagina(materiais.number - 1)} />
          <Button label="Mais materiais" variant="secondary" disabled={materiais.number + 1 >= materiais.totalPages}
            onPress={() => setPagina(materiais.number + 1)} />
        </View>
      ) : null}
      <View style={styles.acoes}>
        <Button label="Todos os materiais" variant="secondary" onPress={() => onSelect(null)} />
        <Button label="Voltar à busca" variant="ghost" onPress={onClose} />
      </View>
    </Card>
  );
}

interface DetalheProps {
  id: number;
  onClose: () => void;
  onSolicitar?: (pontoId: number) => void;
}

function DetalhePublico({ id, onClose, onSolicitar }: DetalheProps) {
  const [detalhe, setDetalhe] = useState<PontoPublicoDetalheResponse | null>(null);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const consulta = new AbortController();
    setErro('');

    consultaPublicaService.detalharPonto(id, consulta.signal)
      .then((resultado) => {
        if (!consulta.signal.aborted) setDetalhe(resultado);
      })
      .catch((falha: unknown) => {
        if (!consulta.signal.aborted) setErro(asApiError(falha).message);
      });

    return () => consulta.abort();
  }, [id, tentativa]);

  const ponto = detalhe?.ponto;

  return (
    <Card>
      {erro ? <Notice tone="error" message={erro} onRetry={() => setTentativa((atual) => atual + 1)} />
        : ponto && detalhe ? (
          <>
            <Text accessibilityRole="header" style={styles.titulo}>{ponto.nome}</Text>
            <Text style={styles.texto}>
              {ponto.logradouro}, {ponto.semNumero ? 's/n' : ponto.numero}
            </Text>
            {ponto.complemento ? <Text style={styles.texto}>{ponto.complemento}</Text> : null}
            <Text style={styles.texto}>{ponto.bairro} · {ponto.municipio}/{ponto.uf} · CEP {ponto.cep}</Text>
            <Text style={styles.texto}>Contato · {ponto.contato || 'Não informado'}</Text>
            <Text style={styles.texto}>Horários · {ponto.horarios || 'Não informados'}</Text>
            <Text style={styles.texto}>Recolhimento domiciliar · {ponto.recolhimentoDomiciliar ? 'Sim' : 'Não'}</Text>
            <Text accessibilityRole="header" style={styles.titulo}>Materiais aceitos</Text>
            {detalhe.materiais.length ? detalhe.materiais.map((material) => (
              <View key={material.materialId} style={styles.linha}>
                <Text style={styles.titulo}>{material.nomeMaterial} ({unidades[material.unidade]})</Text>
                {material.orientacaoPreparo ? <Text style={styles.texto}>{material.orientacaoPreparo}</Text> : null}
                {material.observacoes ? <Text style={styles.texto}>{material.observacoes}</Text> : null}
                {material.limitePorSolicitacao !== null ? (
                  <Text style={styles.texto}>
                    Limite por solicitação · {String(material.limitePorSolicitacao).replace('.', ',')} {unidades[material.unidade]}
                  </Text>
                ) : null}
              </View>
            )) : <EmptyState title="Nenhum material ativo informado" />}
          </>
        ) : <ActivityIndicator color={colors.primary} accessibilityLabel="Consultando ponto de coleta" />}

      <View style={styles.acoes}>
        {ponto?.recolhimentoDomiciliar && onSolicitar ? (
          <Button label="Solicitar recolhimento" onPress={() => onSolicitar(ponto.id)} />
        ) : null}
        <Button label="Voltar à busca" variant="ghost" onPress={onClose} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  titulo: { color: colors.text, fontSize: 16, fontWeight: '700' },
  texto: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  campos: { gap: 12 },
  grade: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  coluna: { flex: 1, minWidth: 170 },
  linha: { borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 12, gap: 8 },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});