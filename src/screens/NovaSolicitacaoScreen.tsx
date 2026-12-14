import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { Button, Card, Notice, Screen } from '../components/ui';
import type { RootTabs } from '../navigation/AppNavigator';

export default function NovaSolicitacaoScreen({ route, navigation }: BottomTabScreenProps<RootTabs, 'NovaSolicitacao'>) {
  const pontoId = route.params?.pontoId;

  return (
    <Screen title="Nova solicitação">
      <Card>
        {Number.isSafeInteger(pontoId) && pontoId > 0 ? (
          <Notice message={`Ponto de coleta selecionado: nº ${pontoId}. O formulário de solicitação será disponibilizado nesta tela.`} />
        ) : (
          <Notice tone="error" message="Selecione um ponto para solicitar recolhimento." />
        )}
        <Button label="Voltar à consulta" variant="secondary" onPress={() => navigation.navigate('ConsultaPublica')} />
      </Card>
    </Screen>
  );
}