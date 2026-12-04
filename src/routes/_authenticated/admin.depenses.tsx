import { createFileRoute } from '@tanstack/react-router';
import { FinancialPage } from '@/components/acc/financial-page';
export const Route=createFileRoute('/_authenticated/admin/depenses')({
 head:()=>({meta:[{title:'Dépenses · SOMUST Admin'},{name:'description',content:'Gestion des dépenses SOMUST et SO ICY.'},{property:'og:title',content:'Dépenses · SOMUST Admin'},{property:'og:description',content:'Gestion comptable SOMUST et SO ICY.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),
 component:()=> <FinancialPage kind="expense"/>
});
