export interface AccountingBalance {
  conta: string;
  nomeConta: string;
  entidadeCCor?: string;
  saldoAtual: number;
  saldoAnterior: number;
}

export interface TableRow {
  rubrica: string;
  atual: number;
  anterior: number;
  variacao: number;
  av: number;
  nota?: string;
  isSubtotal?: boolean;
  /** Exibe "-" na coluna AV (%). */
  avDash?: boolean;
}

export interface TableData {
  /** Identificador estável do bloco (nome da tabela sem o número). */
  id?: string;
  /** Tabela incluída pelo usuário. */
  custom?: boolean;
  title: string;
  rows: TableRow[];
  total: TableRow;
  subtotals?: TableRow[];
  currentPeriod?: string;
  previousPeriod?: string;
  currentDate?: string;
  previousDate?: string;
  commentary?: string;
  noteTitle?: string;
  preCommentary?: string;
  hideAV?: boolean;
  hideAH?: boolean;
  onlyAV?: boolean;
  /** Nota apenas com texto (sem tabela). O corpo fica em preCommentary, um parágrafo por linha. */
  textOnly?: boolean;
  /** Quadro de movimentação com valores em branco, a serem preenchidos pelo contador. */
  movimentacao?: { colunas: string[]; linhas: string[]; total: string };
}

