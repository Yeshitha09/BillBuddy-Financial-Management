import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../constants';
import ChartEmptyState from './ChartEmptyState';

const COLORS = {
  Paid: '#1f7a4c',
  Unpaid: '#b45309',
};

export default function PaidVsUnpaidChart({ data = [], loading }) {
  const hasValues = data.some((item) => Number(item.value) > 0);

  return (
    <section className="panel chart-panel">
      <div className="panel-head">
        <div>
          <h2>Paid vs unpaid</h2>
          <p className="panel-sub">Comparison for the selected period</p>
        </div>
      </div>

      {loading ? (
        <p className="muted">Loading chart…</p>
      ) : !hasValues ? (
        <ChartEmptyState
          title="Nothing to compare yet"
          message="Mark bills as paid or add unpaid bills to see this split."
        />
      ) : (
        <div className="chart-box">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#d5deea" vertical={false} />
              <XAxis dataKey="name" tick={{ fill: '#5a6b82', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fill: '#5a6b82', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
              />
              <Tooltip
                formatter={(value, _name, props) => [
                  formatCurrency(value),
                  `${props?.payload?.count ?? 0} bill(s)`,
                ]}
                contentStyle={{
                  borderRadius: 10,
                  border: '1px solid #c5d0e0',
                  boxShadow: '0 8px 20px rgba(20,32,51,0.08)',
                }}
              />
              <Bar dataKey="value" radius={[8, 8, 0, 0]} maxBarSize={64}>
                {data.map((entry) => (
                  <Cell key={entry.name} fill={COLORS[entry.name] || '#1f4e79'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
