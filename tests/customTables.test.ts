import assert from 'node:assert/strict';
import {generateReports} from '../src/notas/utils/parser';
import {applyCustomizations, buildCustomTable, CustomTableDef, emptyCustomizations, listNotes, parseCodes} from '../src/notas/customTables';
import {AccountingBalance} from '../src/notas/types';

const bal=(conta:string,nomeConta:string,saldoAtual:number,saldoAnterior:number):AccountingBalance=>({conta,nomeConta,saldoAtual,saldoAnterior});
const balances=[
  bal('111110100','Moeda nacional',1000,800),
  bal('113110100','Adiantamentos concedidos',500,400),
  bal('113119901','Ajuste adiantamentos',-50,-40),
  bal('115110100','Material de consumo',300,250),
  bal('123110100','Bens móveis',9000,8000),
];
const result={balances,currentPeriod:'SET/2026',previousPeriod:'DEZ/2025',currentDate:'30/09/2026',previousDate:'31/12/2025'};
const base=generateReports(result);
const tableTitles=(r:{title:string;textOnly?:boolean}[])=>r.filter(t=>!t.textOnly).map(t=>t.title);

// Sem customizações: ids estáveis e numeração sequencial das tabelas.
const plain=applyCustomizations(base,emptyCustomizations(),balances).reports;
tableTitles(plain).forEach((t,i)=>assert.match(t,new RegExp(`^Tabela ${i+1}\\b`)));
assert(plain.some(t=>t.id==='Caixa e Equivalentes de Caixa – Composição'));

// parseCodes
assert.deepEqual(parseCodes('1212, -121219902; 1.1.3'),{incluir:['1212','113'],excluir:['121219902'],invalidos:[]});
assert.deepEqual(parseCodes('abc').invalidos,['abc']);

const notas=listNotes(plain);
assert.equal(notas[0].key,'Caixa e Equivalente de Caixa');
const def=(p:Partial<CustomTableDef>):CustomTableDef=>({id:'x1',nome:'Adiantamentos – composição',nota:'Créditos a Curto Prazo',textoAcima:'Texto acima.',textoAbaixo:'Texto abaixo.',posicao:'final',trecho:'',analises:'ambas',rubricas:[{nome:'Adiantamentos',contas:'1131, -113119901'},{nome:'Ajuste',contas:'113119901'}],...p});

// Conta inexistente: recusa.
const bad=buildCustomTable(def({rubricas:[{nome:'X',contas:'999'}]}),balances);
assert.equal(typeof bad,'string');
assert.match(bad as string,/Não é possível elaborar a tabela.*999/);

// Tabela válida: valores, total e exclusão de conta.
const ok=buildCustomTable(def({}),balances);
assert(typeof ok!=='string');
assert.equal(ok.rows.find(r=>r.rubrica==='Adiantamentos')!.atual,500);
assert.equal(ok.total.atual,450);

// Inclusão no final da nota de Créditos a CP: fica logo antes da nota de Estoques e é renumerada.
const fim=applyCustomizations(base,{removed:[],added:[def({})]},balances);
assert.deepEqual(fim.errors,{});
const iFim=fim.reports.findIndex(t=>t.custom);
assert.match(fim.reports[iFim+1].noteTitle||'',/Estoques/);
assert.equal(tableTitles(fim.reports).length,tableTitles(plain).length+1);
tableTitles(fim.reports).forEach((t,i)=>assert.match(t,new RegExp(`^Tabela ${i+1}\\b`)));

// Inclusão no início: recebe o título da nota.
const ini=applyCustomizations(base,{removed:[],added:[def({posicao:'inicio'})]},balances).reports;
const ci=ini.find(t=>t.custom)!;
assert.match(ci.noteTitle||'',/^Nota Explicativa 2: Créditos a Curto Prazo/);

// Após um trecho do texto.
const apos=applyCustomizations(base,{removed:[],added:[def({posicao:'apos',trecho:'rendimentos pré-fixados'})]},balances);
assert.deepEqual(apos.errors,{});
const ia=apos.reports.findIndex(t=>t.custom);
assert.match(apos.reports[ia-1].commentary||'',/pré-fixados\.?$/);
assert.match(apos.reports[ia+1].preCommentary||'',/saldo líquido de empréstimos/);
const naoAchou=applyCustomizations(base,{removed:[],added:[def({posicao:'apos',trecho:'texto inexistente'})]},balances);
assert.match(naoAchou.errors.x1,/não foi encontrado/);

// Exclusão de tabela com título de nota: título passa ao bloco seguinte; nº de notas inalterado.
const notesCount=(r:{noteTitle?:string}[])=>new Set(r.map(t=>t.noteTitle?.match(/^Nota Explicativa (\d+)/)?.[1]).filter(Boolean)).size;
const rem=applyCustomizations(base,{removed:['Caixa e Equivalentes de Caixa – Composição'],added:[]},balances).reports;
assert(!rem.some(t=>t.id==='Caixa e Equivalentes de Caixa – Composição'));
assert.match(rem[0].noteTitle||'',/^Nota Explicativa 1: Caixa/);
assert.match(rem[0].title,/^Tabela 1:/);
assert.equal(notesCount(rem),notesCount(plain));
// Única tabela da nota (Estoques): título fica sozinho.
const rem2=applyCustomizations(base,{removed:['Estoques - composição'],added:[]},balances).reports;
const est=rem2.find(t=>/Estoques$/.test(t.noteTitle||''))!;
assert(est.textOnly);
assert.equal(notesCount(rem2),notesCount(plain));

// Edições de texto aplicadas por id.
const ed=applyCustomizations(base,emptyCustomizations(),balances,{'Estoques - composição':{commentary:'Novo comentário.'}}).reports;
assert.equal(ed.find(t=>t.id==='Estoques - composição')!.commentary,'Novo comentário.');

// AH/AV
assert.equal((buildCustomTable(def({analises:'ah'}),balances) as any).hideAV,true);
assert.equal((buildCustomTable(def({analises:'av'}),balances) as any).hideAH,true);
console.log('OK: inclusão/exclusão de tabelas, numeração, posições e validação de contas.');
