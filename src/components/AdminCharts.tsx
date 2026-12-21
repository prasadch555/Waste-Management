import { useMemo } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Line, Doughnut } from 'react-chartjs-2';
import { PickupRequest } from '../types/models';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const BASE_OPTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom' as const,
      labels: {
        boxWidth: 12,
        padding: 12,
        font: { family: 'DM Sans, sans-serif', size: 11 },
      },
    },
  },
};

export function AdminCharts({ requests }: { requests: PickupRequest[] }) {
  const analytics = useMemo(() => {
    // 1. Waste by category (kg)
    const catMap = new Map<string, number>();
    // 2. Monthly waste trends
    const monthMap = new Map<string, number>();
    // 3. Urban vs Rural
    let urbanKg = 0;
    let ruralKg = 0;
    // 4. Status distribution
    const statusMap = new Map<string, number>();
    // 5. Area-wise locality (kg)
    const locMap = new Map<string, number>();
    // 6. Weekly / day-of-week distribution
    const dayOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const dayCompleted = new Map<string, number>(dayOrder.map((d) => [d, 0]));
    const dayActive = new Map<string, number>(dayOrder.map((d) => [d, 0]));

    for (const r of requests) {
      catMap.set(r.categoryName, (catMap.get(r.categoryName) || 0) + r.wasteQuantity);

      const mKey = r.createdAt.toLocaleDateString('en-US', {
        month: 'short',
        year: '2-digit',
      });
      monthMap.set(mKey, (monthMap.get(mKey) || 0) + r.wasteQuantity);

      if (r.areaType === 'Urban') urbanKg += r.wasteQuantity;
      else ruralKg += r.wasteQuantity;

      statusMap.set(r.status, (statusMap.get(r.status) || 0) + 1);
      locMap.set(r.locality, (locMap.get(r.locality) || 0) + r.wasteQuantity);

      const dayLabel = r.createdAt.toLocaleDateString('en-US', { weekday: 'short' });
      if (r.status === 'Completed') {
        dayCompleted.set(dayLabel, (dayCompleted.get(dayLabel) || 0) + 1);
      } else if (r.status !== 'Rejected') {
        dayActive.set(dayLabel, (dayActive.get(dayLabel) || 0) + 1);
      }
    }

    const catEntries = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1]);
    const locEntries = Array.from(locMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const statusEntries = Array.from(statusMap.entries());

    // Chronological months
    const monthSorted = Array.from(monthMap.entries()).sort((a, b) => {
      const da = new Date(`01 ${a[0]}`).getTime();
      const db = new Date(`01 ${b[0]}`).getTime();
      return da - db;
    });

    return {
      catEntries,
      monthSorted,
      urbanKg,
      ruralKg,
      statusEntries,
      locEntries,
      dayOrder,
      dayCompleted,
      dayActive,
    };
  }, [requests]);

  if (requests.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
        No collection records available yet. Charts will populate automatically from live database records.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 1. Waste by Category */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">Waste Collection by Category (kg)</h3>
        <div className="h-[270px]">
          <Bar
            data={{
              labels: analytics.catEntries.map(([k]) => k.replace(' Waste', '')),
              datasets: [
                {
                  label: 'Total Weight (kg)',
                  data: analytics.catEntries.map(([, v]) => Number(v.toFixed(1))),
                  backgroundColor: [
                    '#16a34a',
                    '#0d9488',
                    '#0284c7',
                    '#d97706',
                    '#7c3aed',
                    '#475569',
                    '#64748b',
                  ],
                  borderRadius: 6,
                },
              ],
            }}
            options={{
              ...BASE_OPTS,
              plugins: { ...BASE_OPTS.plugins, legend: { display: false } },
              scales: {
                y: { beginAtZero: true, grid: { color: '#f1f5f9' } },
                x: { grid: { display: false } },
              },
            }}
          />
        </div>
      </div>

      {/* 2. Monthly Collection Trend */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">Monthly Waste Collection Trends (kg)</h3>
        <div className="h-[270px]">
          <Line
            data={{
              labels: analytics.monthSorted.map(([m]) => m),
              datasets: [
                {
                  label: 'Collected & Requested (kg)',
                  data: analytics.monthSorted.map(([, v]) => Number(v.toFixed(1))),
                  borderColor: '#0d9488',
                  backgroundColor: 'rgba(13, 148, 136, 0.12)',
                  tension: 0.35,
                  fill: true,
                  pointRadius: 4,
                  pointBackgroundColor: '#0f766e',
                },
              ],
            }}
            options={{
              ...BASE_OPTS,
              scales: {
                y: { beginAtZero: true, grid: { color: '#f1f5f9' } },
                x: { grid: { display: false } },
              },
            }}
          />
        </div>
      </div>

      {/* 3. Urban vs Rural */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">Urban vs Rural Collection (kg)</h3>
        <div className="h-[270px]">
          <Doughnut
            data={{
              labels: ['Urban Wards', 'Rural Panchayats'],
              datasets: [
                {
                  data: [Number(analytics.urbanKg.toFixed(1)), Number(analytics.ruralKg.toFixed(1))],
                  backgroundColor: ['#15803d', '#0d9488'],
                  borderWidth: 2,
                  borderColor: '#ffffff',
                },
              ],
            }}
            options={BASE_OPTS}
          />
        </div>
      </div>

      {/* 4. Pickup Status Distribution */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">Pickup Status Distribution</h3>
        <div className="h-[270px]">
          <Doughnut
            data={{
              labels: analytics.statusEntries.map(([s]) => s),
              datasets: [
                {
                  data: analytics.statusEntries.map(([, c]) => c),
                  backgroundColor: [
                    '#16a34a',
                    '#d97706',
                    '#4f46e5',
                    '#0d9488',
                    '#0284c7',
                    '#64748b',
                    '#dc2626',
                    '#ea580c',
                  ],
                  borderWidth: 2,
                  borderColor: '#ffffff',
                },
              ],
            }}
            options={BASE_OPTS}
          />
        </div>
      </div>

      {/* 5. Area-wise Waste Collection */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">Area-Wise Waste Collection (Top Localities, kg)</h3>
        <div className="h-[270px]">
          <Bar
            data={{
              labels: analytics.locEntries.map(([l]) => l),
              datasets: [
                {
                  label: 'Total kg',
                  data: analytics.locEntries.map(([, v]) => Number(v.toFixed(1))),
                  backgroundColor: '#0284c7',
                  borderRadius: 5,
                },
              ],
            }}
            options={{
              ...BASE_OPTS,
              indexAxis: 'y' as const,
              plugins: { ...BASE_OPTS.plugins, legend: { display: false } },
              scales: {
                x: { beginAtZero: true, grid: { color: '#f1f5f9' } },
                y: { grid: { display: false } },
              },
            }}
          />
        </div>
      </div>

      {/* 6. Daily / Weekly Collection Performance */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">Weekly Collection Performance (Pickups by Day)</h3>
        <div className="h-[270px]">
          <Bar
            data={{
              labels: analytics.dayOrder,
              datasets: [
                {
                  label: 'Completed',
                  data: analytics.dayOrder.map((d) => analytics.dayCompleted.get(d) || 0),
                  backgroundColor: '#16a34a',
                  borderRadius: 4,
                },
                {
                  label: 'Active / Pending',
                  data: analytics.dayOrder.map((d) => analytics.dayActive.get(d) || 0),
                  backgroundColor: '#eab308',
                  borderRadius: 4,
                },
              ],
            }}
            options={{
              ...BASE_OPTS,
              scales: {
                y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: '#f1f5f9' } },
                x: { grid: { display: false } },
              },
            }}
          />
        </div>
      </div>
    </div>
  );
}
