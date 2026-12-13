export interface MoradorRequest {
  nome: string;
  email: string;
  telefone?: string;
}

export interface MoradorResponse {
  id: number;
  nome: string;
  email: string;
  telefone: string | null;
  ativo: boolean;
}

export interface EnderecoRequest {
  logradouro: string;
  numero: string | null;
  semNumero: boolean;
  bairro: string;
  municipio: string;
  uf: string;
  cep: string;
  complemento: string | null;
}

export interface EnderecoResponse extends EnderecoRequest {
  id: number;
  moradorId: number;
  ativo: boolean;
}
