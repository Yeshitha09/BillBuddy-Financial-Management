import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCurrency } from '../constants';

export default function MonthlyExpenseChart({ data = [], loading }) {
  return (
    <section className="panel chart-panel">
      <div className="panel-head">
        <div>
          <h2>Monthly expenses</h2>
          <p className="panel-sub">Last 6 months by due date</p>
        </div>
      </div>

      {loading ? (
        <p className="muted">Loading chart…</p>
      ) : data.length === 0 ? (
        <p className="muted">No bill data yet for the chart.</p>
      ) : (
        <div className="chart-box">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#d5deea" vertical={false} />
              <XAxis dataKey="month" tick={{ fill: '#5a6b82', fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fill: '#5a6b82', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
              />
              <Tooltip
                formatter={(value) => [formatCurrency(value), 'Expenses']}
                contentStyle={{
                  borderRadius: 10,
                  border: '1px solid #c5d0e0',
                  boxShadow: '0 8px 20px rgba(20,32,51,0.08)',
                }}
              />
              <Bar dataKey="total" fill="#1f4e79" radius={[8, 8, 0, 0]} maxBarSize={42} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
