export type Role = 'ADMINISTRADOR' | 'MORADOR' | 'OPERADOR';

export interface Page<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  first?: boolean;
  last?: boolean;
  empty?: boolean;
  numberOfElements?: number;
}

export interface PageParams { page?: number; size?: number }
export interface ErroCampo { campo: string; mensagem: string }
export interface Contexto {
  tipo: Role;
  id: number | null;
  nome: string;
  pontoIds: number[];
}
export interface LoginResponse {
  token: string;
  tipo: 'Bearer';
  expiraEm: string;
  contexto: Contexto;
}
export interface CadastroRequest { nome: string; email: string; senha: string; telefone?: string }
export interface EnderecoSelecionado { moradorId: number; enderecoId: number; resumo: string }
