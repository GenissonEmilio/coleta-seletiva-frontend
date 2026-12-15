import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useRoute } from '@react-navigation/native';

/** Um passo do caminho de pão. Sem `abrir`, o passo é a posição atual e não é clicável. */
export type Passo = { rotulo: string; abrir?: () => void };

type Trilhas = Partial<Record<string, Passo[]>>;
type ContextoTrilha = { trilhas: Trilhas; definir: (rota: string, passos: Passo[]) => void };

const Contexto = createContext<ContextoTrilha | null>(null);

export function TrilhaProvider({ children }: { children: ReactNode }) {
  const [trilhas, setTrilhas] = useState<Trilhas>({});
  const definir = useCallback((rota: string, passos: Passo[]) => {
    setTrilhas((atuais) => ({ ...atuais, [rota]: passos }));
  }, []);
  const valor = useMemo(() => ({ trilhas, definir }), [trilhas, definir]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** Passos publicados pela tela da rota; sem publicação, o cabeçalho usa só o nome da rota. */
export function usePassosDaRota(rota: string) {
  return useContext(Contexto)?.trilhas[rota];
}

/**
 * Publica o caminho da tela atual (sem o "Início", que o cabeçalho sempre acrescenta).
 * Cada passo anterior deve voltar exatamente um nível, nunca pular para outro ponto do fluxo.
 */
export function useTrilha(passos: Passo[]) {
  const { name } = useRoute();
  const definir = useContext(Contexto)?.definir;
  const atuais = useRef(passos);
  atuais.current = passos;
  const chave = passos.map((passo) => `${passo.rotulo}${passo.abrir ? '>' : ''}`).join('|');

  useEffect(() => {
    definir?.(name, atuais.current.map((passo, indice) => ({
      rotulo: passo.rotulo,
      abrir: passo.abrir ? () => atuais.current[indice]?.abrir?.() : undefined,
    })));
  }, [chave, name, definir]);
}
