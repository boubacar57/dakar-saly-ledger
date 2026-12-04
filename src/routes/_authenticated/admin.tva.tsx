import {createFileRoute} from '@tanstack/react-router';
import {ReportPage} from '@/components/acc/report-page';
export const Route=createFileRoute('/_authenticated/admin/tva')({component:()=> <ReportPage mode="vat"/>});
