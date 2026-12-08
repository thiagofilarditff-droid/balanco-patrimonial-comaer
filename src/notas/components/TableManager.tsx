import React, {useMemo, useState} from 'react';
import {Plus, Trash2, RotateCcw, X} from 'lucide-react';
import {TableData} from '../types';
import {Analises, CustomRubrica, CustomTableDef, Customizations, Posicao, listNotes} from '../customTables';

interface Props {
  reports: TableData[];
  custom: Customizations;
  errors: Record<string, string>;
  onRemove: (id: string) => void;
  onRestore: (id: string) => void;
  onRemoveCustom: (defId: string) => void;
  /** Retorna a mensagem de erro, ou null se a tabela foi incluída. */
  onAdd: (def: CustomTableDef) => string | null;
}

const novaRubrica = (): CustomRubrica => ({nome: '', contas: ''});
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const vazio = () => ({nome: '', nota: '', textoAcima: '', textoAbaixo: '', posicao: 'final' as Posicao, trecho: '', analises: 'ambas' as Analises, rubricas: [novaRubrica(), novaRubrica()]});

export function TableManager({reports, custom, errors, onRemove, onRestore, onRemoveCustom, onAdd}: Props) {
  const tabelas = useMemo(() => reports.filter(r => !r.textOnly), [reports]);
  const notas = useMemo(() => listNotes(reports), [reports]);
  const [selecionada, setSelecionada] = useState('');
  const [form, setForm] = useState(vazio);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const set = (patch: Partial<ReturnType<typeof vazio>>) => { setForm(f => ({...f, ...patch})); setErro(''); setOk(''); };
  const setRubrica = (i: number, patch: Partial<CustomRubrica>) => set({rubricas: form.rubricas.map((r, j) => (i === j ? {...r, ...patch} : r))});

  const excluir = () => {
    const t = tabelas.find(t => t.id === selecionada);
    if (!t) return;
    if (!window.confirm(`Excluir "${t.title}" e os textos acima e abaixo dela?`)) return;
    if (t.custom) onRemoveCustom(t.id!.replace(/^custom-/, ''));
    else onRemove(t.id!);
    setSelecionada('');
  };

  const incluir = () => {
    const def: CustomTableDef = {id: novoId(), ...form, nota: form.nota || notas[0]?.key || ''};
    const msg = onAdd(def);
    if (msg) { setErro(msg); return; }
    setForm(vazio());
    setOk(`Tabela "${def.nome}" incluída.`);
  };

  const falhas = custom.added.filter(d => errors[d.id]);
  const campo = 'w-full border border-slate-300 rounded-lg p-2 text-sm bg-white';

  return <details className="card no-print mb-6" open>
    <summary className="font-semibold cursor-pointer">Gerenciar tabelas</summary>
    <div className="grid lg:grid-cols-[1fr_1.6fr] gap-8 mt-5">
      <section>
        <p className="label">Excluir tabela</p>
        <select className={`${campo} mt-2`} value={selecionada} onChange={e => setSelecionada(e.target.value)}>
          <option value="">Selecione a tabela…</option>
          {tabelas.map(t => <option key={t.id} value={t.id}>{t.title}{t.custom ? ' (incluída)' : ''}</option>)}
        </select>
        <button className="action secondary mt-3" disabled={!selecionada} onClick={excluir}><Trash2 size={16}/>Excluir tabela</button>
        {custom.removed.length > 0 && <div className="mt-6">
          <p className="text-sm font-semibold">Tabelas excluídas</p>
          <ul className="mt-2 space-y-2 text-sm">{custom.removed.map(id => <li key={id} className="flex justify-between gap-3 items-center border-b border-slate-100 pb-2">
            <span>{id}</span><button className="text-[#174f7a] flex gap-1 items-center shrink-0" onClick={() => onRestore(id)}><RotateCcw size={14}/>Restaurar</button>
          </li>)}</ul>
        </div>}
        {falhas.length > 0 && <div className="mt-6 bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm">
          <p className="font-semibold text-amber-900">Tabelas incluídas que não puderam ser aplicadas a este arquivo</p>
          <ul className="mt-2 space-y-2">{falhas.map(d => <li key={d.id} className="flex justify-between gap-3">
            <span><strong>{d.nome}</strong>: {errors[d.id]}</span>
            <button className="text-red-700 flex gap-1 items-start shrink-0" onClick={() => onRemoveCustom(d.id)}><Trash2 size={14}/>Remover</button>
          </li>)}</ul>
        </div>}
        <p className="text-xs text-slate-500 mt-6">As inclusões e exclusões ficam salvas neste navegador e são reaplicadas quando um novo arquivo de saldos é importado. As tabelas são renumeradas automaticamente pela ordem no documento.</p>
      </section>

      <section>
        <p className="label">Incluir tabela</p>
        <div className="grid md:grid-cols-2 gap-3 mt-2 text-sm">
          <label className="md:col-span-2">Nome da tabela<input className={campo} value={form.nome} onChange={e => set({nome: e.target.value})} placeholder="Ex.: Adiantamentos Concedidos – composição"/></label>
          <label>Nota em que será incluída<select className={campo} value={form.nota || notas[0]?.key || ''} onChange={e => set({nota: e.target.value})}>
            {notas.map(n => <option key={n.key} value={n.key}>{n.label}</option>)}
          </select></label>
          <label>Posição na nota<select className={campo} value={form.posicao} onChange={e => set({posicao: e.target.value as Posicao})}>
            <option value="inicio">Parte inicial (logo após o título)</option>
            <option value="final">Parte final</option>
            <option value="apos">Após o texto…</option>
          </select></label>
          {form.posicao === 'apos' && <label className="md:col-span-2">Trecho do texto da nota (a tabela entra logo após o parágrafo que o contém)<input className={campo} value={form.trecho} onChange={e => set({trecho: e.target.value})} placeholder="Cole um trecho do parágrafo"/></label>}
          <label className="md:col-span-2">Texto acima da tabela<textarea className={campo} rows={3} value={form.textoAcima} onChange={e => set({textoAcima: e.target.value})}/></label>
          <label className="md:col-span-2">Texto abaixo da tabela<textarea className={campo} rows={3} value={form.textoAbaixo} onChange={e => set({textoAbaixo: e.target.value})}/></label>
          <label>Análises<select className={campo} value={form.analises} onChange={e => set({analises: e.target.value as Analises})}>
            <option value="ambas">AH e AV</option>
            <option value="ah">Somente AH</option>
            <option value="av">Somente AV</option>
          </select></label>
        </div>
        <p className="text-sm font-semibold mt-5">Rubricas</p>
        <p className="text-xs text-slate-500 mb-2">Contas separadas por vírgula. Cada código inclui suas subcontas; use "-" para excluir (ex.: 1212, -121219902). Cada conta entra só na primeira rubrica que a reconhece.</p>
        <div className="space-y-2">{form.rubricas.map((r, i) => <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
          <input className={campo} value={r.nome} onChange={e => setRubrica(i, {nome: e.target.value})} placeholder="Nome da rubrica"/>
          <input className={campo} value={r.contas} onChange={e => setRubrica(i, {contas: e.target.value})} placeholder="Contas (ex.: 1131, -113119901)"/>
          <button className="text-slate-500 px-2" title="Remover rubrica" disabled={form.rubricas.length === 1} onClick={() => set({rubricas: form.rubricas.filter((_, j) => j !== i)})}><X size={16}/></button>
        </div>)}</div>
        <button className="text-[#174f7a] text-sm flex gap-1 items-center mt-2" onClick={() => set({rubricas: [...form.rubricas, novaRubrica()]})}><Plus size={14}/>Adicionar rubrica</button>
        {erro && <p role="alert" className="mt-4 bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 text-sm">{erro}</p>}
        {ok && <p className="mt-4 text-emerald-700 text-sm">{ok}</p>}
        <button className="action mt-4" onClick={incluir}><Plus size={16}/>Incluir tabela</button>
      </section>
    </div>
  </details>;
}
