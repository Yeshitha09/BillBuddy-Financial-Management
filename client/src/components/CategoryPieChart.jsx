import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { formatCurrency } from '../constants';

const COLORS = ['#1f4e79', '#2f6f9f', '#3d8bb8', '#5aa3c7', '#7bb8d4', '#9cc9de', '#b45309', '#1f7a4c'];

export default function CategoryPieChart({ data = [], loading }) {
  const chartData = data.map((item) => ({
    name: item.category,
    value: item.total,
  }));

  return (
    <section className="panel chart-panel">
      <div className="panel-head">
        <div>
          <h2>Category spending</h2>
          <p className="panel-sub">Share of bills by category</p>
        </div>
      </div>

      {loading ? (
        <p className="muted">Loading chart…</p>
      ) : chartData.length === 0 ? (
        <p className="muted">No category data yet.</p>
      ) : (
        <div className="chart-box">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="48%"
                innerRadius={55}
                outerRadius={90}
                paddingAngle={2}
              >
                {chartData.map((entry, index) => (
                  <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => formatCurrency(value)} />
              <Legend verticalAlign="bottom" height={36} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
