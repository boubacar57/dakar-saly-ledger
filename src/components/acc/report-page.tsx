import { useState } from 'react';
import { Navigate } from '@tanstack/react-router';
import { Download,Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCategories,useEntries,useEstablishments,useMe } from '@/lib/acc-data';
import { computeTotals } from '@/lib/totals';
import { formatFCFA,toCSV } from '@/lib/money';
import { PageHeader,PeriodFilter,defaultPeriod,EstablishmentSelect,Stat,downloadFile,PrintHeader } from './ui';
import { Ledger } from './ledger';
export function ReportPage({mode}:{mode:'vat'|'reports'|'journal'}){
 const [period,setPeriod]=useState(defaultPeriod);const [est,setEst]=useState(''); const {data:me}=useMe();
 const {data:establishments=[]}=useEstablishments();const {data:cats=[]}=useCategories();const {data:rows=[]}=useEntries({from:period.from,to:period.to,...(est?{establishmentId:est}:{})});
 const t=computeTotals(rows);const title=mode==='vat'?'Déclaration de TVA':mode==='journal'?'Journal comptable':'Rapports et exports';
 const scope=establishments.find(e=>e.id===est)?.name??establishments.map(e=>e.name).join(' · ');
 const summary=[['Chiffre d’affaires TTC',t.revenueTTC],['Chiffre d’affaires HT',t.revenueHT],['Dépenses TTC',t.expenses],['Résultat TTC',t.result],['TVA collectée',t.vatCollected],['TVA déductible',t.vatDeductible],['TVA à reverser',t.vatDue],['Factures à payer',t.unpaid]] as Array<[string,number]>;
 if(me&&!me.canManage)return <Navigate to="/admin/encaissements"/>;
 function exportSummary(){downloadFile(`rapport-${period.from}-${period.to}.csv`,toCSV(summary.map(([name,value])=>({'Établissement / ville':scope,'Du':period.from,'Au':period.to,'Indicateur':name,'Montant FCFA':value})),['Établissement / ville','Du','Au','Indicateur','Montant FCFA']))}
 return <div><PrintHeader title={`SOMUST / SO ICY · ${title}`} scope={scope} period={`${period.from} au ${period.to}`}/><PageHeader title={title} actions={<><Button variant="outline" onClick={exportSummary}><Download/>CSV</Button><Button variant="outline" onClick={()=>window.print()}><Printer/>PDF / Imprimer</Button></>}/><div className="mb-6 grid gap-4 md:grid-cols-2 print:hidden"><PeriodFilter value={period} onChange={setPeriod}/><EstablishmentSelect establishments={establishments} value={est} onChange={setEst} allowAll/></div>
 {mode==='vat'?<><div className="mb-6 grid gap-3 sm:grid-cols-3"><Stat label="TVA collectée" value={formatFCFA(t.vatCollected)}/><Stat label="TVA déductible" value={formatFCFA(t.vatDeductible)}/><Stat label="TVA à reverser" value={formatFCFA(t.vatDue)} tone="accent"/></div><h2 className="mb-3 font-semibold">Par établissement</h2><div className="mb-8 divide-y divide-border">{establishments.filter(e=>!est||e.id===est).map(e=>{const r=computeTotals(rows.filter(x=>x.establishment_id===e.id));return <div key={e.id} className="flex justify-between py-3 text-sm"><span>{e.name}</span><span>{formatFCFA(r.vatDue)}</span></div>})}</div></>:mode==='reports'?<><div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{summary.map(([label,value])=><Stat key={label} label={label} value={formatFCFA(value)}/>)}</div><h2 className="mb-3 font-semibold">Dépenses par catégorie</h2><div className="mb-8 divide-y divide-border">{cats.filter(c=>c.kind==='expense').map(c=><div key={c.id} className="flex justify-between py-2 text-sm"><span>{c.name}</span><span>{formatFCFA(rows.filter(e=>e.kind==='expense'&&e.category_id===c.id).reduce((s,e)=>s+e.amount,0))}</span></div>)}</div></>:null}
 <Ledger rows={rows}/></div>;
}
