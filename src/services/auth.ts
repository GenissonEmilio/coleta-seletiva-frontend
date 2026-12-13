import { api } from './http';
import type { CadastroRequest, Contexto, LoginResponse } from '../types/api';

export const authService = {
  entrar: (email: string, senha: string) => api.post<LoginResponse>('/auth/login', { email, senha }, { anonymous: true }),
  cadastrar: (request: CadastroRequest) => api.post<LoginResponse>('/auth/cadastro', request, { anonymous: true }),
  contexto: () => api.get<Contexto>('/contexto'),
};
