import {AccountingBalance, TableData} from './types';
import {calculateTableData, noteKey, renumberNotes} from './utils/parser';

export type Posicao = 'inicio' | 'final' | 'apos';
export type Analises = 'ambas' | 'ah' | 'av';

export interface CustomRubrica {
  nome: string;
  /** Códigos separados por vírgula; prefixo "-" exclui a conta. */
  contas: string;
}

export interface CustomTableDef {
  id: string;
  nome: string;
  /** Chave da nota de destino (nome da nota sem o número). */
  nota: string;
  textoAcima: string;
  textoAbaixo: string;
  posicao: Posicao;
  /** Trecho de texto da nota após o qual a tabela é inserida (posicao = 'apos'). */
  trecho: string;
  rubricas: CustomRubrica[];
  analises: Analises;
}

export interface Customizations {
  /** Ids das tabelas originais excluídas. */
  removed: string[];
  added: CustomTableDef[];
}

export type TextEdits = Record<string, Partial<Pick<TableData, 'noteTitle' | 'preCommentary' | 'commentary'>>>;

export interface ApplyResult {
  reports: TableData[];
  /** Problemas por tabela incluída (id da definição → mensagem). */
  errors: Record<string, string>;
}

export const emptyCustomizations = (): Customizations => ({removed: [], added: []});

const STORAGE_KEY = 'bp-comaer-notas-customizacoes-v1';

export const loadCustomizations = (): Customizations => {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return emptyCustomizations();
    const v = JSON.parse(raw);
    return {removed: Array.isArray(v.removed) ? v.removed : [], added: Array.isArray(v.added) ? v.added : []};
  } catch {
    return emptyCustomizations();
  }
};

export const saveCustomizations = (c: Customizations) => {
  try { globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(c)); } catch { /* armazenamento indisponível */ }
};

const TABLE_PREFIX = /^Tabela\s+\d+\s*[:—–-]?\s*/;

/** Nome da tabela sem o número. */
export const tableName = (title: string) => title.replace(TABLE_PREFIX, '').trim();

/** Atribui ids estáveis aos blocos gerados pelo parser. */
export const withIds = (tables: TableData[]): TableData[] => {
  const seen = new Map<string, number>();
  return tables.map(t => {
    if (t.id) return t;
    const base = tableName(t.title) || t.noteTitle || 'bloco';
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return {...t, id: n === 1 ? base : `${base} (${n})`};
  });
};

/** Renumera as tabelas pela ordem no documento (blocos só de texto não contam). */
export const renumberTables = (tables: TableData[]): TableData[] => {
  let n = 0;
  return tables.map(t => {
    if (t.textOnly) return t;
    n++;
    const title = /^Tabela\s+\d+/.test(t.title) ? t.title.replace(/^Tabela\s+\d+/, `Tabela ${n}`) : `Tabela ${n}: ${t.title}`;
    return {...t, title};
  });
};

export interface NoteOption { key: string; label: string; }

/** Notas existentes, na ordem do documento. */
export const listNotes = (tables: TableData[]): NoteOption[] => {
  const out: NoteOption[] = [];
  tables.forEach(t => {
    const key = noteKey(t.noteTitle);
    if (key !== null && !out.some(o => o.key === key)) out.push({key, label: t.noteTitle!.split(' – ')[0]});
  });
  return out;
};

export interface ParsedCodes { incluir: string[]; excluir: string[]; invalidos: string[]; }

export const parseCodes = (text: string): ParsedCodes => {
  const res: ParsedCodes = {incluir: [], excluir: [], invalidos: []};
  text.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean).forEach(token => {
    const exclude = token.startsWith('-');
    const digits = token.replace(/^-/, '').replace(/[.\s]/g, '');
    if (!/^\d+$/.test(digits)) { res.invalidos.push(token); return; }
    (exclude ? res.excluir : res.incluir).push(digits);
  });
  return res;
};

const blankRow = {rubrica: '', atual: 0, anterior: 0, variacao: 0, av: 0};
const textBlock = (id: string, preCommentary: string, noteTitle?: string): TableData => ({
  id, title: '', rows: [], total: {...blankRow}, textOnly: true, preCommentary, ...(noteTitle ? {noteTitle} : {})
});

/** Monta a tabela a partir dos saldos. Retorna mensagem de erro quando os critérios não são atendidos. */
export const buildCustomTable = (
  def: CustomTableDef,
  balances: AccountingBalance[],
  currentPeriod = '',
  previousPeriod = ''
): TableData | string => {
  const prefixo = 'Não é possível elaborar a tabela com os critérios definidos';
  if (!def.nome.trim()) return `${prefixo}: informe o nome da tabela.`;
  if (!def.nota) return `${prefixo}: escolha a nota em que a tabela será incluída.`;
  if (def.posicao === 'apos' && !def.trecho.trim()) return `${prefixo}: informe o trecho do texto após o qual a tabela será inserida.`;
  const rubricas = def.rubricas.filter(r => r.nome.trim() || r.contas.trim());
  if (!rubricas.length) return `${prefixo}: informe ao menos uma rubrica.`;
  const ausentes: string[] = [];
  const rules: {label: string; matcher: (b: AccountingBalance) => boolean}[] = [];
  for (const r of rubricas) {
    if (!r.nome.trim()) return `${prefixo}: há rubrica sem nome.`;
    const c = parseCodes(r.contas);
    if (c.invalidos.length) return `${prefixo}: códigos inválidos na rubrica "${r.nome}": ${c.invalidos.join(', ')}.`;
    if (!c.incluir.length) return `${prefixo}: a rubrica "${r.nome}" não tem contas.`;
    c.incluir.forEach(code => { if (!balances.some(b => b.conta.startsWith(code))) ausentes.push(code); });
    rules.push({
      label: r.nome.trim(),
      matcher: b => c.incluir.some(code => b.conta.startsWith(code)) && !c.excluir.some(code => b.conta.startsWith(code))
    });
  }
  if (ausentes.length) {
    const lista = [...new Set(ausentes)].join(', ');
    return `${prefixo}: ${ausentes.length > 1 ? 'as contas' : 'a conta'} ${lista} não ${ausentes.length > 1 ? 'constam' : 'consta'} no arquivo de saldos analíticos (Tesouro Gerencial).`;
  }
  const table = calculateTableData(`Tabela 0: ${def.nome.trim()}`, balances, rules, currentPeriod, previousPeriod, true);
  return {
    ...table,
    id: `custom-${def.id}`,
    custom: true,
    ...(def.textoAcima.trim() ? {preCommentary: def.textoAcima.trim()} : {}),
    ...(def.textoAbaixo.trim() ? {commentary: def.textoAbaixo.trim()} : {}),
    ...(def.analises === 'ah' ? {hideAV: true} : {}),
    ...(def.analises === 'av' ? {hideAH: true} : {})
  };
};

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Intervalo [início, fim) dos blocos da nota. */
const noteRange = (blocks: TableData[], key: string): [number, number] | null => {
  let start = -1;
  let current: string | null = null;
  for (let i = 0; i < blocks.length; i++) {
    const k = noteKey(blocks[i].noteTitle);
    if (k !== null) {
      if (start >= 0 && k !== key) return [start, i];
      current = k;
    }
    if (start < 0 && current === key) start = i;
  }
  return start < 0 ? null : [start, blocks.length];
};

/** Remove a tabela do bloco i, preservando o título da nota. */
export const removeBlock = (blocks: TableData[], i: number) => {
  const b = blocks[i];
  if (!b.noteTitle) { blocks.splice(i, 1); return; }
  const next = blocks[i + 1];
  if (next && !next.noteTitle) {
    blocks.splice(i, 2, {...next, noteTitle: b.noteTitle});
  } else {
    blocks.splice(i, 1, textBlock(`${b.id}#titulo`, '', b.noteTitle));
  }
};

/** Insere a tabela na nota, conforme a posição definida. Retorna mensagem de erro, se houver. */
const insertTable = (blocks: TableData[], def: CustomTableDef, table: TableData): string | null => {
  const range = noteRange(blocks, def.nota);
  if (!range) return `Não é possível incluir a tabela "${def.nome}": a nota "${def.nota}" não existe.`;
  const [start, end] = range;
  if (def.posicao === 'final') { blocks.splice(end, 0, table); return null; }
  if (def.posicao === 'inicio') {
    const first = blocks[start];
    const rest = {...first, noteTitle: undefined};
    const keepRest = !(rest.textOnly && !(rest.preCommentary || '').trim());
    blocks.splice(start, 1, {...table, noteTitle: first.noteTitle}, ...(keepRest ? [rest] : []));
    return null;
  }
  const alvo = norm(def.trecho);
  for (let i = start; i < end; i++) {
    const b = blocks[i];
    const pre = (b.preCommentary || '').split('\n');
    const j = pre.findIndex(l => norm(l).includes(alvo));
    if (b.preCommentary && j >= 0) {
      const antes = pre.slice(0, j + 1).join('\n');
      const depois = pre.slice(j + 1).filter(l => l.trim()).join('\n');
      const pieces: TableData[] = [];
      if (b.textOnly) {
        pieces.push({...b, preCommentary: antes}, table);
        if (depois) pieces.push(textBlock(`${b.id}#depois`, depois));
      } else {
        pieces.push(textBlock(`${b.id}#antes`, antes, b.noteTitle), table, {...b, noteTitle: undefined, preCommentary: depois || undefined});
      }
      blocks.splice(i, 1, ...pieces);
      return null;
    }
    const com = (b.commentary || '').split('\n');
    const k = com.findIndex(l => norm(l).includes(alvo));
    if (b.commentary && k >= 0) {
      const depois = com.slice(k + 1).filter(l => l.trim()).join('\n');
      blocks.splice(i, 1, {...b, commentary: com.slice(0, k + 1).join('\n')}, table, ...(depois ? [textBlock(`${b.id}#depois`, depois)] : []));
      return null;
    }
  }
  return `Não é possível incluir a tabela "${def.nome}": o trecho "${def.trecho}" não foi encontrado no texto da nota.`;
};

/**
 * Aplica, sobre as tabelas geradas a partir do arquivo: exclusões, inclusões, edições de texto e,
 * por fim, a renumeração de tabelas e notas.
 */
export const applyCustomizations = (
  base: TableData[],
  custom: Customizations,
  balances: AccountingBalance[],
  edits: TextEdits = {}
): ApplyResult => {
  const blocks = withIds(base).map(b => ({...b}));
  const errors: Record<string, string> = {};
  custom.removed.forEach(id => {
    const i = blocks.findIndex(b => b.id === id && !b.textOnly);
    if (i >= 0) removeBlock(blocks, i);
  });
  const ref = base[0];
  custom.added.forEach(def => {
    const table = buildCustomTable(def, balances, ref?.currentPeriod, ref?.previousPeriod);
    if (typeof table === 'string') { errors[def.id] = table; return; }
    const withDates = {...table, currentDate: ref?.currentDate, previousDate: ref?.previousDate};
    const err = insertTable(blocks, def, withDates);
    if (err) errors[def.id] = err;
  });
  const edited = blocks.map(b => (b.id && edits[b.id] ? {...b, ...edits[b.id]} : b));
  return {reports: renumberNotes(renumberTables(edited)), errors};
};
