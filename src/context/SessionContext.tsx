import React, { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { authService } from '../services/auth';
import { ApiError, setAccessToken, setUnauthorizedHandler } from '../services/http';
import type { CadastroRequest, Contexto, EnderecoSelecionado, LoginResponse } from '../types/api';

interface SessionContextValue {
  contexto: Contexto | null;
  token: string | null;
  sessionKey: number;
  autenticando: boolean;
  entrar(email: string, senha: string): Promise<void>;
  cadastrar(request: CadastroRequest): Promise<void>;
  sair(): void;
  atualizarContexto(): Promise<void>;
  enderecoSelecionado: EnderecoSelecionado | null;
  selecionarEndereco(endereco: EnderecoSelecionado | null): void;
}
const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<LoginResponse | null>(null);
  const [sessionKey, setSessionKey] = useState(0);
  const [autenticando, setAutenticando] = useState(false);
  const [enderecoSelecionado, setEndereco] = useState<EnderecoSelecionado | null>(null);
  const attempt = useRef(0);
  const pending = useRef(false);

  const sair = useCallback(() => {
    attempt.current += 1;
    pending.current = false;
    setAutenticando(false);
    setAccessToken(null);
    setSession(null);
    setEndereco(null);
    setSessionKey(value => value + 1);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(sair);
    return () => { setUnauthorizedHandler(null); setAccessToken(null); };
  }, [sair]);

  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(sair, Math.max(0, Date.parse(session.expiraEm) - Date.now()));
    return () => clearTimeout(timer);
  }, [session, sair]);

  async function autenticar(action: () => Promise<LoginResponse>) {
    if (pending.current) return;
    pending.current = true;
    setAutenticando(true);
    const id = ++attempt.current;
    try {
      const result = await action();
      if (id !== attempt.current) return;
      setAccessToken(result.token);
      setSession(result);
      setEndereco(null);
      setSessionKey(value => value + 1);
    } finally {
      if (id === attempt.current) { pending.current = false; setAutenticando(false); }
    }
  }

  async function atualizarContexto() {
    const id = attempt.current;
    const atual = await authService.contexto();
    if (id !== attempt.current) return;
    setSession(old => old ? { ...old, contexto: atual } : null);
    setEndereco(null);
    setSessionKey(value => value + 1);
  }

  function selecionarEndereco(endereco: EnderecoSelecionado | null) {
    if (endereco && (session?.contexto.tipo !== 'MORADOR' || session.contexto.id !== endereco.moradorId)) {
      throw new ApiError(403, 'ACESSO_NEGADO', 'Selecione somente um endereço do seu cadastro.');
    }
    setEndereco(endereco);
  }

  return <SessionContext.Provider value={{
    contexto: session?.contexto ?? null, token: session?.token ?? null, sessionKey, autenticando,
    entrar: (email, senha) => autenticar(() => authService.entrar(email, senha)),
    cadastrar: request => autenticar(() => authService.cadastrar(request)),
    sair, atualizarContexto, enderecoSelecionado, selecionarEndereco,
  }}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession precisa de SessionProvider.');
  return context;
}
