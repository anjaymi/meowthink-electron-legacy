import React from 'react';
import { Check } from 'lucide-react';

interface StatusBadgeProps {
  icon: React.ReactNode;
  label: string;
  status: string;
  color: 'green' | 'blue' | 'purple';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ icon, label, status, color }) => {
  const colorStyles = {
    green: "bg-green-50 text-green-700 border-green-100",
    blue: "bg-blue-50 text-blue-700 border-blue-100",
    purple: "bg-purple-50 text-purple-700 border-purple-100",
  };

  return (
    <div className="flex items-center justify-between p-3 bg-white border border-slate-100 rounded-lg shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-md ${colorStyles[color]} bg-opacity-50`}>
          {icon}
        </div>
        <span className="font-medium text-slate-700 text-sm">{label}</span>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-xs font-semibold text-slate-500">{status}</span>
        <Check className="w-3.5 h-3.5 text-emerald-500" />
      </div>
    </div>
  );
};