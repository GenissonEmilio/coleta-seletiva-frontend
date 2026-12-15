import type { FiltroPeriodo } from '../types/indicador';
import { OFFSET_LOCAL } from './acoesSolicitacao';

/**
 * Converte DD/MM/AAAA em meia-noite local com offset. Com `diaSeguinte`, devolve a meia-noite do dia
 * seguinte: a API trata o fim como exclusivo, então a data final digitada continua valendo inteira.
 */
export function dataCivil(texto: string, diaSeguinte: boolean) {
  const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto);
  if (!partes) return undefined;
  const [, dia, mes, ano] = partes;
  const iso = `${ano}-${mes}-${dia}`;
  const data = new Date(`${iso}T00:00:00Z`);
  if (ano === '0000' || Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== iso) return undefined;

  if (diaSeguinte) data.setUTCDate(data.getUTCDate() + 1);
  const diaCivil = data.toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(diaCivil)) return undefined;
  return `${diaCivil}T00:00:00${OFFSET_LOCAL}`;
}

export interface ResultadoPeriodo extends FiltroPeriodo {
  erros: { inicio?: string; fim?: string };
}

/** Lê as datas digitadas (ambas opcionais) e confere o formato e a ordem. */
export function periodoDosCampos(inicioTexto: string, fimTexto: string): ResultadoPeriodo {
  const erros: ResultadoPeriodo['erros'] = {};
  const inicioDigitado = inicioTexto.trim();
  const fimDigitado = fimTexto.trim();
  const inicio = inicioDigitado ? dataCivil(inicioDigitado, false) : undefined;
  const fim = fimDigitado ? dataCivil(fimDigitado, true) : undefined;

  if (inicioDigitado && !inicio) erros.inicio = 'Informe uma data válida em DD/MM/AAAA.';
  if (fimDigitado && !fim) erros.fim = 'Informe uma data válida em DD/MM/AAAA.';
  if (inicio && fim && inicio >= fim) erros.fim = 'A data final deve ser igual ou posterior à inicial.';
  return Object.keys(erros).length ? { erros } : { inicio, fim, erros };
}

/** Texto curto do período aplicado, com as datas como a pessoa as digitou. */
export function descreverPeriodo(inicioTexto: string, fimTexto: string) {
  const inicio = inicioTexto.trim();
  const fim = fimTexto.trim();
  if (inicio && fim) return `De ${inicio} a ${fim}`;
  if (inicio) return `A partir de ${inicio}`;
  if (fim) return `Até ${fim}`;
  return 'Todo o período';
}
