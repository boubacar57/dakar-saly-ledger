import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatFCFA } from "@/lib/money";

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 10,
  color: "var(--foreground)",
  fontSize: 12,
};

export type DayDatum = { date: string; Recettes: number; Dépenses: number };
export type EstablishmentDatum = { name: string; Recettes: number; Dépenses: number };
export type BreakdownDatum = { name: string; value: number };

export function OverviewChart({ data }: { data: DayDatum[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.28} />
            <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false} />
        <YAxis stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatFCFA(Number(value))} />
        <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 12 }} />
        <Area type="monotone" dataKey="Recettes" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#revenueFill)" isAnimationActive={false} />
        <Area type="monotone" dataKey="Dépenses" stroke="var(--chart-3)" strokeWidth={2} fill="transparent" isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function EstablishmentChart({ data }: { data: EstablishmentDatum[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
        <CartesianGrid stroke="var(--border)" vertical={false} />
        <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={9} tickLine={false} interval={0} />
        <YAxis stroke="var(--muted-foreground)" fontSize={10} tickFormatter={(value: number) => `${Math.round(value / 1000)}k`} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatFCFA(Number(value))} />
        <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="Recettes" fill="var(--chart-1)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        <Bar dataKey="Dépenses" fill="var(--chart-3)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MarginGauge({ value, positive }: { value: number; positive: boolean }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={[{ name: "Marge", value }, { name: "Reste", value: 100 - value }]}
          dataKey="value"
          startAngle={210}
          endAngle={-30}
          innerRadius={54}
          outerRadius={68}
          stroke="none"
          cornerRadius={6}
          isAnimationActive={false}
        >
          <Cell fill={positive ? "var(--success)" : "var(--destructive)"} />
          <Cell fill="var(--muted)" />
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}

export function BreakdownChart({ data }: { data: BreakdownDatum[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={52} outerRadius={86} paddingAngle={2} stroke="var(--card)" isAnimationActive={false}>
          {data.map((item, index) => <Cell key={item.name} fill={COLORS[index % COLORS.length] ?? "var(--chart-1)"} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatFCFA(Number(value))} />
        <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
