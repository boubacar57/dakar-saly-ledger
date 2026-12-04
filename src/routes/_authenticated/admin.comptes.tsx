import { createFileRoute,Navigate } from '@tanstack/react-router';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeftRight,Wallet } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field,NativeSelect,PageHeader,Stat } from '@/components/acc/ui';
import { useAccounts,useEstablishments,useMe,errorMessage } from '@/lib/acc-data';
import { useInvalidateAll } from '@/components/acc/actions';
import { formatFCFA,dakarToday } from '@/lib/money';
export const Route=createFileRoute('/_authenticated/admin/comptes')({component:Accounts});
function Accounts(){
 const {data:accounts=[]}=useAccounts();const {data:est=[]}=useEstablishments();const {data:me}=useMe();
 const [from,setFrom]=useState(''),[to,setTo]=useState(''),[amount,setAmount]=useState(''),[note,setNote]=useState('');
 const invalidate=useInvalidateAll();
 const transfer=useMutation({mutationFn:async()=>{const {error}=await supabase.rpc('create_transfer',{p_from:from,p_to:to,p_amount:Number(amount),p_date:dakarToday(),p_description:note});if(error)throw error},onSuccess:()=>{toast.success('Transfert enregistré');setAmount('');setNote('');invalidate()},onError:e=>toast.error(errorMessage(e))});
 const opening=useMutation({mutationFn:async(d:{id:string;amount:number})=>{const {error}=await supabase.rpc('set_opening_balance',{p_account:d.id,p_amount:d.amount});if(error)throw error},onSuccess:()=>{toast.success('Solde d’ouverture enregistré');invalidate()},onError:e=>toast.error(errorMessage(e))});
 if(me&&!me.canManage)return <Navigate to="/admin/encaissements"/>;
 const src=accounts.find(a=>a.id===from);const city=est.find(e=>e.id===src?.establishment_id)?.city;
 return <div><PageHeader title="Caisses et comptes"/><div className="mb-6"><Stat label="Trésorerie totale" value={formatFCFA(accounts.reduce((s,a)=>s+(a.balance??0),0))}/></div>
 {est.map(e=><section key={e.id} className="mb-8"><h2 className="mb-3 font-semibold">{e.name}</h2><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{accounts.filter(a=>a.establishment_id===e.id).map(a=><div key={a.id} className="rounded-lg border border-border bg-card p-4"><Wallet className="mb-2 size-5 text-primary"/><div className="text-sm text-muted-foreground">{a.type==='cash'?'Caisse espèces':a.type==='orange_money'?'Orange Money':a.type==='bank'?'Banque':'Wave'}</div><div className="mt-1 text-xl font-bold">{formatFCFA(a.balance)}</div>{me?.isOwner&&<Button variant="ghost" size="sm" className="mt-2" onClick={()=>{const v=prompt('Solde d’ouverture en FCFA',String(a.opening_balance??0));if(v!==null&&Number.isSafeInteger(Number(v))&&a.id)opening.mutate({id:a.id,amount:Number(v)})}}>Solde d’ouverture</Button>}</div>)}</div></section>)}
 <section className="border-t border-border pt-6"><h2 className="mb-4 flex items-center gap-2 font-semibold"><ArrowLeftRight className="size-5 text-primary"/>Transfert entre comptes</h2><form onSubmit={e=>{e.preventDefault();transfer.mutate()}} className="grid max-w-3xl gap-4 sm:grid-cols-2"><Field label="Compte source"><NativeSelect required value={from} onChange={e=>{setFrom(e.target.value);setTo('')}}><option value="">Choisir…</option>{accounts.map(a=><option key={a.id} value={a.id??''}>{a.name}</option>)}</NativeSelect></Field><Field label="Compte destinataire"><NativeSelect required value={to} onChange={e=>setTo(e.target.value)}><option value="">Choisir…</option>{accounts.filter(a=>a.id!==from&&est.find(e=>e.id===a.establishment_id)?.city===city).map(a=><option key={a.id} value={a.id??''}>{a.name}</option>)}</NativeSelect></Field><Field label="Montant (FCFA)"><Input required type="number" min="1" step="1" value={amount} onChange={e=>setAmount(e.target.value)}/></Field><Field label="Motif"><Input value={note} onChange={e=>setNote(e.target.value)}/></Field><Button disabled={transfer.isPending} type="submit">Enregistrer le transfert</Button></form></section>
 </div>;
}
