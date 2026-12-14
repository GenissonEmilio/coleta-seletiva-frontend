import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { RootTabs } from '../navigation/AppNavigator';
import { Button, Card, Notice, Screen } from '../components/ui';
import { useSession } from '../context/SessionContext';
import { colors } from '../theme';

export default function InicioScreen() {
  const { contexto, enderecoSelecionado } = useSession();
  const navigation = useNavigation<BottomTabNavigationProp<RootTabs>>();
  const { width } = useWindowDimensions();
  return <Screen title={contexto ? `Olá, ${contexto.nome.split(' ')[0]}.` : 'Pequenas escolhas. Novos destinos.'}
    subtitle="Coleta seletiva para cuidar do que vem depois.">
    <View style={styles.hero}>
      <Text style={styles.kicker}>CUIDAR TAMBÉM É SEPARAR</Text>
      <Text style={[styles.heroTitle, { fontSize: width < 600 ? 30 : 44 }]}>Dê um novo destino{ '\n' }aos recicláveis.</Text>
      <Text style={styles.heroBody}>Pessoas, materiais e cuidado com a cidade. Tudo começa com a organização da coleta.</Text>
      <View style={styles.heroActions}>
        <Button label="Consultar pontos de coleta" onPress={() => navigation.navigate('ConsultaPublica')} />
        <Button label={contexto ? 'Ver minha conta' : 'Entrar ou criar conta'} variant="secondary"
          onPress={() => navigation.navigate('Conta')} />
        {contexto ? <Button label="Consultar solicitações" variant="secondary"
          onPress={() => navigation.navigate('Solicitacoes')} /> : null}
      </View>
      <Text style={styles.heroNumber}>01 / SEPARAR PARA TRANSFORMAR</Text>
    </View>
    <View style={styles.cards}>
      {contexto?.tipo === 'ADMINISTRADOR' ? <View style={styles.cardColumn}><Card>
        <Text style={styles.cardNumber}>01</Text><Text style={styles.cardTitle}>Materiais</Text>
        <Text style={styles.body}>Organize o catálogo, as unidades e as orientações de preparo.</Text>
        <Button label="Gerenciar materiais" variant="secondary" onPress={() => navigation.navigate('Materiais')} />
      </Card></View> : null}
      {contexto?.tipo === 'ADMINISTRADOR' || contexto?.tipo === 'MORADOR' ? <View style={styles.cardColumn}><Card>
        <Text style={styles.cardNumber}>{contexto.tipo === 'ADMINISTRADOR' ? '02' : '01'}</Text>
        <Text style={styles.cardTitle}>{contexto.tipo === 'MORADOR' ? 'Seu cadastro' : 'Moradores'}</Text>
        <Text style={styles.body}>{contexto.tipo === 'MORADOR' ? 'Mantenha seus dados e endereços prontos para a coleta.' : 'Cuide dos cadastros e endereços que conectam a coleta às pessoas.'}</Text>
        <Button label={contexto.tipo === 'MORADOR' ? 'Meus dados e endereços' : 'Gerenciar moradores'}
          variant="secondary" onPress={() => navigation.navigate('Moradores')} />
      </Card></View> : null}
      {!contexto ? <View style={styles.cardColumn}><Card>
        <Text style={styles.cardNumber}>COMO PARTICIPAR</Text><Text style={styles.cardTitle}>Cada material conta.</Text>
        <Text style={styles.body}>Separe os recicláveis, mantenha-os limpos e secos e siga as orientações de preparo de cada material.</Text>
        <Button label="Criar meu cadastro" variant="secondary" onPress={() => navigation.navigate('Conta')} />
      </Card></View> : null}
      <View style={styles.cardColumn}><Card>
        <Text style={styles.cardNumber}>CUIDADO EM CADA ETAPA</Text><Text style={styles.cardTitle}>Uma cidade mais circular.</Text>
        <Text style={styles.body}>Organizar a coleta ajuda a dar continuidade ao ciclo dos materiais e valoriza o trabalho de quem recolhe.</Text>
      </Card></View>
    </View>
    {enderecoSelecionado ? <Notice tone="success" message={`Endereço escolhido: ${enderecoSelecionado.resumo}`} /> : null}
  </Screen>;
}

const styles = StyleSheet.create({
  hero: { backgroundColor: '#e4eee7', borderRadius: 20, padding: 28, gap: 16, overflow: 'hidden' },
  kicker: { color: colors.primary, fontSize: 11, letterSpacing: 1.4, fontWeight: '700' },
  heroTitle: { color: colors.text, fontWeight: '700', lineHeight: undefined, letterSpacing: -1.3 },
  heroBody: { color: colors.muted, fontSize: 16, lineHeight: 25, maxWidth: 510 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 },
  heroNumber: { color: colors.muted, fontSize: 10, letterSpacing: 1.3, fontWeight: '600', marginTop: 24 },
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  cardColumn: { flexGrow: 1, flexBasis: 280, minWidth: 0 },
  cardNumber: { color: colors.primary, fontSize: 10, fontWeight: '700', letterSpacing: 1.2 },
  cardTitle: { color: colors.text, fontSize: 21, fontWeight: '700' },
  body: { color: colors.muted, fontSize: 14, lineHeight: 23 },
});