import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Navigate } from '@tanstack/react-router';
import { Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAccounts,useCategories,useEntries,useEstablishments,useMe,useSettings,errorMessage } from '@/lib/acc-data';
import { dakarToday, formatFCFA, vatSplit, METHOD_LABELS } from '@/lib/money';
import { defaultPeriod,PeriodFilter,EstablishmentSelect,PageHeader,Field,NativeSelect,Stat } from './ui';
import { Ledger } from './ledger';
import { useInvalidateAll } from './actions';

export function FinancialPage({kind}:{kind:'income'|'expense'}){
 const expense=kind==='expense'; const {data:me}=useMe();
 const [period,setPeriod]=useState(defaultPeriod);const [scope,setScope]=useState(''); const [open,setOpen]=useState(false);
 const {data:est=[]}=useEstablishments();const {data:accounts=[]}=useAccounts();const {data:cats=[]}=useCategories(kind);const {data:settings}=useSettings();
 const {data:rows=[]}=useEntries({from:period.from,to:period.to,kind,...(scope?{establishmentId:scope}:{})});
 const [estId,setEstId]=useState('');const [account,setAccount]=useState('');const [date,setDate]=useState(dakarToday()); const [amount,setAmount]=useState('');const [category,setCategory]=useState('');const [method,setMethod]=useState('cash');const [description,setDescription]=useState(''); const [supplier,setSupplier]=useState('');const [rate,setRate]=useState('18');const [deductible,setDeductible]=useState(false);const [status,setStatus]=useState('paid');const [due,setDue]=useState('');const [file,setFile]=useState<File|null>(null);
 const invalidate=useInvalidateAll();
 const m=useMutation({mutationFn:async()=>{
  if(!estId)throw new Error('Choisissez un établissement');
  if(!Number.isSafeInteger(Number(amount))||Number(amount)<=0)throw new Error('Saisissez un montant entier positif');
  if(!category)throw new Error('Choisissez une catégorie');
  let path:string|null=null;
  if(file){path=`${estId==='common'?'common':estId}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;const upload=await supabase.storage.from('receipts').upload(path,file);if(upload.error)throw upload.error;}
  // Les arguments SQL acceptent NULL ; les types générés ne l'expriment pas encore.
  const result=expense
   ?await supabase.rpc('create_expense',{
    p_est:estId==='common'?null!:estId,
    p_date:date,
    p_amount:Number(amount),
    p_vat_rate:Number(rate),
    p_vat_deductible:deductible,
    p_category:category,
    p_supplier:supplier,
    p_method:method,
    p_account:account||null!,
    p_description:description,
    p_receipt_path:path!,
    p_status:status,
    p_due_date:due||null!,
   })
   :await supabase.rpc('create_income',{p_est:estId,p_account:account,p_date:date,p_amount:Number(amount),p_category:category,p_method:method,p_description:description});
  if(result.error)throw result.error;
 },onSuccess:()=>{toast.success(expense?'Dépense enregistrée':'Recette enregistrée');setOpen(false);setAmount('');setDescription('');setFile(null);invalidate()},onError:e=>toast.error(errorMessage(e))});
 function submit(e:FormEvent){e.preventDefault();m.mutate()}
 if(me&&!me.canManage)return <Navigate to="/admin/encaissements"/>;
 const vat=vatSplit(Number(amount)||0,expense?Number(rate):settings?.vat_enabled?settings.vat_rate:0);
 return <div><PageHeader title={expense?'Dépenses':'Entrées et recettes'} actions={<Button onClick={()=>setOpen(true)}><Plus/>{expense?'Nouvelle dépense':'Nouvelle recette'}</Button>}/>
 <div className="mb-6 grid gap-4 md:grid-cols-2"><PeriodFilter value={period} onChange={setPeriod}/><EstablishmentSelect establishments={est} value={scope} onChange={setScope} allowAll/></div>
 <div className="mb-6 grid grid-cols-2 gap-3"><Stat label={expense?'Dépenses TTC':'Recettes TTC'} value={formatFCFA(rows.reduce((s,e)=>s+e.amount,0))}/><Stat label={expense?'À payer':'TVA collectée'} value={formatFCFA(rows.reduce((s,e)=>s+(expense?(e.status==='due'?e.amount:0):e.vat_amount),0))}/></div>
 <Ledger rows={rows}/>
 {open&&<div className="fixed inset-0 z-50 flex justify-end bg-background/80"><section role="dialog" aria-modal="true" aria-label={expense?'Nouvelle dépense':'Nouvelle recette'} className="h-dvh w-full max-w-lg overflow-y-auto border-l border-border bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5"><div className="mb-6 flex justify-between"><h2 className="text-xl font-bold">{expense?'Nouvelle dépense':'Nouvelle recette'}</h2><Button variant="ghost" size="icon" aria-label="Fermer" onClick={()=>setOpen(false)}><X/></Button></div><form className="space-y-4" onSubmit={submit}>
 <EstablishmentSelect establishments={est} value={estId} onChange={v=>{setEstId(v);setAccount('')}} allowCommon={expense&&!!me?.isOwner}/>
 <div className="grid gap-3 min-[420px]:grid-cols-2"><Field label="Date"><Input required type="date" value={date} onChange={e=>setDate(e.target.value)}/></Field><Field label="Montant TTC (FCFA)"><Input required type="number" min="1" step="1" value={amount} onChange={e=>setAmount(e.target.value)}/></Field></div>
 <Field label="Catégorie"><NativeSelect required value={category} onChange={e=>setCategory(e.target.value)}><option value="">Choisir…</option>{cats.filter(c=>c.active).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect></Field>
 {expense&&<><Field label="Fournisseur"><Input value={supplier} onChange={e=>setSupplier(e.target.value)}/></Field><div className="grid grid-cols-2 gap-3"><Field label="Taux de TVA (%)"><Input type="number" min="0" max="99" step="0.01" value={rate} onChange={e=>setRate(e.target.value)}/></Field><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={deductible} onChange={e=>setDeductible(e.target.checked)}/>TVA déductible</label></div><Field label="Statut"><NativeSelect value={status} onChange={e=>setStatus(e.target.value)}><option value="paid">Payé</option><option value="due">À payer</option></NativeSelect></Field>{status==='due'&&<Field label="Échéance"><Input type="date" required value={due} onChange={e=>setDue(e.target.value)}/></Field>}</>}
 <div className="text-sm text-muted-foreground">HT {formatFCFA(vat.ht)} · TVA {formatFCFA(vat.vat)}</div>
 <Field label="Mode de paiement"><NativeSelect value={method} onChange={e=>setMethod(e.target.value)}>{Object.entries(METHOD_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
 {(!expense||status==='paid')&&<Field label={expense?'Compte débité':'Compte crédité'}><NativeSelect required value={account} onChange={e=>setAccount(e.target.value)}><option value="">Choisir…</option>{accounts.filter(a=>a.id&&(estId==='common'||a.establishment_id===estId)).map(a=><option key={a.id} value={a.id??''}>{a.name}</option>)}</NativeSelect></Field>}
 <Field label="Description"><Input value={description} onChange={e=>setDescription(e.target.value)}/></Field>
 {expense&&<Field label="Justificatif privé (photo ou PDF)"><Input type="file" accept="image/*,application/pdf" onChange={e=>setFile(e.target.files?.[0]??null)}/></Field>}
 <Button className="w-full" type="submit" disabled={m.isPending}>{m.isPending?'Enregistrement…':'Enregistrer'}</Button></form></section></div>}
 </div>;
}
