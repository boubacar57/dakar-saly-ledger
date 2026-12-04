import { useState } from 'react';
import { Paperclip, Download, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useEstablishments, useCategories, useMe, type Entry } from '@/lib/acc-data';
import { formatFCFA, entryNumber, KIND_LABELS, METHOD_LABELS, toCSV } from '@/lib/money';
import { ReverseButton, reversedSet } from './actions';
import { downloadFile, Empty, NativeSelect } from './ui';

export function Ledger({rows}: {rows: Entry[]}) {
 const [search,setSearch]=useState(''); const [page,setPage]=useState(0); const [kind,setKind]=useState('');
 const {data:est=[]}=useEstablishments(); const {data:cats=[]}=useCategories(); const {data:me}=useMe();
 const names=new Map(est.map(e=>[e.id,e.name])); const category=new Map(cats.map(c=>[c.id,c.name]));
 const reversed=reversedSet(rows);
 const filtered=rows.filter(e=>(!kind||e.kind===kind)&&`${entryNumber(e.seq)} ${e.description??''} ${e.supplier??''} ${e.order_ref??''} ${e.transaction_ref??''}`.toLowerCase().includes(search.toLowerCase()));
 const max=Math.max(0,Math.ceil(filtered.length/20)-1); const current=Math.min(page,max);
 async function receipt(path:string) {
  const {data,error}=await supabase.storage.from('receipts').download(path);
  if(error){toast.error('Accès au justificatif refusé');return;}
  const url=URL.createObjectURL(data); const a=document.createElement('a'); a.href=url;a.download=path.split('/').at(-1)??'justificatif';a.click();URL.revokeObjectURL(url);
 }
 function exportCSV(){
  const header=['Numéro','Date','Établissement','Type','Description','Montant TTC','HT','TVA','Paiement','Statut'];
  downloadFile('journal-comptable.csv',toCSV(filtered.map(e=>({'Numéro':entryNumber(e.seq),'Date':e.entry_date,'Établissement':names.get(e.establishment_id??'')??'Commun','Type':KIND_LABELS[e.kind]??e.kind,'Description':e.description??'','Montant TTC':e.amount,'HT':e.amount_ht,'TVA':e.vat_amount,'Paiement':METHOD_LABELS[e.payment_method??'']??'','Statut':e.status==='due'?'À payer':'Payé'})),header));
 }
 return <div className="min-w-0">
  <div className="mb-3 flex flex-wrap gap-2 print:hidden"><div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/><Input aria-label="Rechercher dans le journal" className="pl-9" value={search} onChange={e=>{setSearch(e.target.value);setPage(0)}} placeholder="Rechercher une écriture…"/></div><NativeSelect className="w-40" value={kind} onChange={e=>{setKind(e.target.value);setPage(0)}}><option value="">Tous les types</option>{Object.entries(KIND_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</NativeSelect><Button variant="outline" onClick={exportCSV}><Download/>CSV</Button></div>
  {!filtered.length?<Empty>Aucune écriture pour cette sélection.</Empty>:<div className="overflow-x-auto border-y border-border"><table className="w-full text-left text-sm"><thead className="text-xs text-muted-foreground"><tr>{['Écriture','Établissement','Description','TTC','TVA','Statut',''].map((h,i)=><th key={i} className="whitespace-nowrap px-3 py-3 font-medium">{h}</th>)}</tr></thead><tbody className="divide-y divide-border">{filtered.slice(current*20,current*20+20).map(e=><tr key={e.id} className="hover:bg-muted/40"><td className="whitespace-nowrap px-3 py-3"><div className="font-medium">{entryNumber(e.seq)}</div><div className="text-xs text-muted-foreground">{e.entry_date} · {KIND_LABELS[e.kind]}</div></td><td className="px-3 py-3 whitespace-nowrap">{names.get(e.establishment_id??'')??'Commun'}</td><td className="min-w-44 px-3 py-3"><div>{e.description??(e.order_ref?`Commande ${e.order_ref}`:'—')}</div><div className="text-xs text-muted-foreground">{e.supplier??category.get(e.category_id??'')??''}</div></td><td className="whitespace-nowrap px-3 py-3 font-semibold">{formatFCFA(e.amount)}</td><td className="whitespace-nowrap px-3 py-3 text-muted-foreground">{formatFCFA(e.vat_amount)}</td><td className="px-3 py-3 text-xs">{e.status==='due'?<span className="text-destructive">À payer {e.due_date}</span>:<span className="text-success">Payé</span>}{e.to_remit&&!e.remitted_at&&<div className="text-destructive">À reverser</div>}</td><td className="px-2 py-3 print:hidden"><div className="flex items-center">{e.receipt_path&&<Button variant="ghost" size="icon" title="Télécharger le justificatif" onClick={()=>receipt(e.receipt_path??'')}><Paperclip/></Button>}{me?.canManage&&<ReverseButton entry={e} reversedIds={reversed}/>}</div></td></tr>)}</tbody></table></div>}
  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground print:hidden"><span>{filtered.length} écriture(s) · Page {current+1}/{max+1}</span><div className="flex gap-1"><Button variant="outline" size="icon" aria-label="Page précédente" disabled={!current} onClick={()=>setPage(current-1)}><ChevronLeft/></Button><Button variant="outline" size="icon" aria-label="Page suivante" disabled={current>=max} onClick={()=>setPage(current+1)}><ChevronRight/></Button></div></div>
 </div>;
}
