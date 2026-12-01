
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Clock } from 'lucide-react';
import { formatNumber, getMetricLabel, getMetricColor } from '@/utils/accountUtils';

interface MetricChartProps {
  chartData: any[];
  selectedMetric: string;
  platform: string;
}

export const MetricChart = ({ chartData, selectedMetric, platform }: MetricChartProps) => {
  if (chartData.length <= 1) {
    return (
      <div className="h-64 flex items-center justify-center bg-muted border-2 border-foreground">
        <div className="text-center">
          <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-foreground text-lg font-bold mb-2">Insufficient Data for Trend Analysis</p>
          <p className="text-muted-foreground text-sm">
            We need multiple data points over time to show trends for {getMetricLabel(selectedMetric, platform).toLowerCase()}.
            {chartData.length === 1 && (
              <span className="block mt-1">
                Current {getMetricLabel(selectedMetric, platform).toLowerCase()}: {
                  selectedMetric === 'engagement' 
                    ? `${chartData[0]?.value}%` 
                    : formatNumber(chartData[0]?.value)
                }
              </span>
            )}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" />
          <YAxis stroke="hsl(var(--muted-foreground))" />
          <Tooltip 
            contentStyle={{ 
              backgroundColor: 'hsl(var(--card))', 
              border: '2px solid hsl(var(--foreground))',
              borderRadius: '0px'
            }}
            labelFormatter={(label) => `Date: ${label}`}
            formatter={(value) => [
              selectedMetric === 'engagement' 
                ? `${value}%` 
                : Number(value).toLocaleString(), 
              getMetricLabel(selectedMetric, platform)
            ]}
          />
          <Line 
            type="monotone" 
            dataKey="value" 
            stroke={getMetricColor(selectedMetric)} 
            strokeWidth={2}
            dot={{ fill: getMetricColor(selectedMetric), strokeWidth: 2, r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
