import { createFileRoute } from '@tanstack/react-router';
import { FinancialPage } from '@/components/acc/financial-page';
export const Route=createFileRoute('/_authenticated/admin/entrees')({
 head:()=>({meta:[{title:'Entrées et recettes · SOMUST Admin'},{name:'description',content:'Gestion des entrées et recettes SOMUST et SO ICY.'},{property:'og:title',content:'Entrées et recettes · SOMUST Admin'},{property:'og:description',content:'Gestion comptable SOMUST et SO ICY.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),
 component:()=> <FinancialPage kind="income"/>
});
