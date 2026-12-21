import React from 'react';
import {
  Clock,
  CheckCircle2,
  CalendarClock,
  UserCheck,
  Truck,
  ShieldCheck,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { PriorityLevel, RequestStatus, WorkerAvailability } from '../types/models';

const STATUS_STYLES: Record<
  RequestStatus,
  { color: string; bg: string; border: string; icon: React.ComponentType<{ className?: string }> }
> = {
  Submitted: { color: 'text-slate-700', bg: 'bg-slate-100', border: 'border-slate-200', icon: Clock },
  Approved: { color: 'text-sky-800', bg: 'bg-sky-50', border: 'border-sky-200', icon: ShieldCheck },
  Scheduled: { color: 'text-teal-800', bg: 'bg-teal-50', border: 'border-teal-200', icon: CalendarClock },
  Assigned: { color: 'text-indigo-800', bg: 'bg-indigo-50', border: 'border-indigo-200', icon: UserCheck },
  'In Progress': { color: 'text-amber-800', bg: 'bg-amber-50', border: 'border-amber-200', icon: Truck },
  Completed: { color: 'text-emerald-800', bg: 'bg-emerald-50', border: 'border-emerald-200', icon: CheckCircle2 },
  Rejected: { color: 'text-red-800', bg: 'bg-red-50', border: 'border-red-200', icon: XCircle },
  Unsuccessful: { color: 'text-orange-800', bg: 'bg-orange-50', border: 'border-orange-200', icon: AlertTriangle },
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  const cfg = STATUS_STYLES[status] || STATUS_STYLES.Submitted;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 ${cfg.bg} ${cfg.color} ${cfg.border}`}
    >
      <Icon className="w-3.5 h-3.5" />
      {status}
    </span>
  );
}

export function PriorityLabel({ priority }: { priority: PriorityLevel }) {
  const color =
    priority === 'High'
      ? 'text-red-700 font-semibold'
      : priority === 'Medium'
      ? 'text-amber-700 font-medium'
      : 'text-slate-600 font-normal';
  return (
    <span className={`text-xs whitespace-nowrap ${color}`}>
      {priority} Priority
    </span>
  );
}

export function AvailabilityBadge({ availability }: { availability: WorkerAvailability }) {
  const cls =
    availability === 'Available'
      ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
      : availability === 'Assigned'
      ? 'text-amber-800 bg-amber-50 border-amber-200'
      : 'text-slate-700 bg-slate-100 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap ${cls}`}>
      {availability}
    </span>
  );
}
