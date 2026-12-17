import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../constants';
import ChartEmptyState from './ChartEmptyState';

export default function SpendingTrendChart({ data = [], loading }) {
  const hasValues = data.some((item) => Number(item.spent) > 0 || Number(item.total) > 0);

  return (
    <section className="panel chart-panel chart-panel-wide">
      <div className="panel-head">
        <div>
          <h2>Monthly spending trend</h2>
          <p className="panel-sub">Paid amount over time (with total due for context)</p>
        </div>
      </div>

      {loading ? (
        <p className="muted">Loading chart…</p>
      ) : !hasValues ? (
        <ChartEmptyState
          title="No spending trend yet"
          message="Once you have bills across months, the trend line will appear here."
        />
      ) : (
        <div className="chart-box chart-box-tall">
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="spentFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1f4e79" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#1f4e79" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="totalFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#5aa3c7" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#5aa3c7" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#d5deea" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: '#5a6b82', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fill: '#5a6b82', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
              />
              <Tooltip
                formatter={(value, name) => [
                  formatCurrency(value),
                  name === 'spent' ? 'Paid / spent' : 'Total due',
                ]}
                contentStyle={{
                  borderRadius: 10,
                  border: '1px solid #c5d0e0',
                  boxShadow: '0 8px 20px rgba(20,32,51,0.08)',
                }}
              />
              <Area
                type="monotone"
                dataKey="total"
                stroke="#5aa3c7"
                fill="url(#totalFill)"
                strokeWidth={2}
                activeDot={{ r: 5 }}
              />
              <Area
                type="monotone"
                dataKey="spent"
                stroke="#1f4e79"
                fill="url(#spentFill)"
                strokeWidth={2.5}
                activeDot={{ r: 6 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
