import {createFileRoute,Navigate} from '@tanstack/react-router';
import {useState} from 'react';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {toast} from 'sonner';
import {supabase} from '@/integrations/supabase/client';
import {useMe,useSettings,useCategories,errorMessage} from '@/lib/acc-data';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {PageHeader,Field,NativeSelect} from '@/components/acc/ui';
export const Route=createFileRoute('/_authenticated/admin/parametres')({component:Settings});
function Settings(){
 const {data:me}=useMe();const {data:settings}=useSettings();const {data:cats=[]}=useCategories();const qc=useQueryClient();const [rate,setRate]=useState(''); const [name,setName]=useState('');const [kind,setKind]=useState('expense');
 const vat=useMutation({mutationFn:async(d:{vat_enabled?:boolean;vat_rate?:number})=>{const {error}=await supabase.from('settings').update(d).eq('id',1);if(error)throw error},onSuccess:()=>{qc.invalidateQueries({queryKey:['settings']});toast.success('Paramètres enregistrés')},onError:e=>toast.error(errorMessage(e))});
 const category=useMutation({mutationFn:async()=>{const {error}=await supabase.from('categories').insert({name:name.trim(),kind});if(error)throw error},onSuccess:()=>{setName('');qc.invalidateQueries({queryKey:['categories']});toast.success('Catégorie ajoutée')},onError:e=>toast.error(errorMessage(e))});
 if(me&&!me.isOwner)return <Navigate to="/admin"/>;
 return <div><PageHeader title="Paramètres comptables"/><section className="max-w-lg space-y-5 border-b border-border pb-8"><h2 className="text-lg font-semibold">TVA</h2><label className="flex items-center gap-3"><input type="checkbox" checked={settings?.vat_enabled??true} onChange={e=>vat.mutate({vat_enabled:e.target.checked})}/>TVA activée</label><form className="flex items-end gap-3" onSubmit={e=>{e.preventDefault();vat.mutate({vat_rate:Number(rate||settings?.vat_rate||18)})}}><Field label="Taux par défaut (%)"><Input type="number" min="0" max="99" step="0.01" value={rate||String(settings?.vat_rate??18)} onChange={e=>setRate(e.target.value)}/></Field><Button type="submit" disabled={vat.isPending}>Enregistrer</Button></form><p className="text-sm text-muted-foreground">Prix TTC · HT = TTC ÷ (1 + taux) · arrondi au FCFA.</p></section><section className="pt-8"><h2 className="mb-4 text-lg font-semibold">Catégories</h2><form onSubmit={e=>{e.preventDefault();category.mutate()}} className="mb-5 flex max-w-xl flex-wrap gap-2"><Input aria-label="Nom de catégorie" required value={name} onChange={e=>setName(e.target.value)} className="min-w-40 flex-1" placeholder="Nouvelle catégorie"/><NativeSelect className="w-36" value={kind} onChange={e=>setKind(e.target.value)}><option value="expense">Dépense</option><option value="income">Recette</option></NativeSelect><Button disabled={category.isPending} type="submit">Ajouter</Button></form><div className="grid gap-x-8 md:grid-cols-2">{cats.map(c=><div key={c.id} className="flex justify-between border-b border-border py-3 text-sm"><span>{c.name}</span><span className="text-xs text-muted-foreground">{c.kind==='expense'?'Dépense':'Recette'}</span></div>)}</div></section></div>;
}
