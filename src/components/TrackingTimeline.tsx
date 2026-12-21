import {
  CheckCircle2,
  Clock,
  CalendarClock,
  UserCheck,
  Truck,
  XCircle,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import { PickupRequest, StatusHistory } from '../types/models';
import { formatShortDate } from '../lib/scheduling';

const TIMELINE_STEPS = [
  { key: 'Submitted', label: 'Request Submitted', icon: Clock },
  { key: 'Approved', label: 'Request Approved', icon: ShieldCheck },
  { key: 'Scheduled', label: 'Pickup Scheduled', icon: CalendarClock },
  { key: 'Assigned', label: 'Worker Assigned', icon: UserCheck },
  { key: 'In Progress', label: 'Collection In Progress', icon: Truck },
  { key: 'Completed', label: 'Collection Completed', icon: CheckCircle2 },
] as const;

const STEP_INDEX: Record<string, number> = {
  Submitted: 0,
  Approved: 1,
  Scheduled: 2,
  Assigned: 3,
  'In Progress': 4,
  Completed: 5,
  Rejected: 1,
  Unsuccessful: 4,
};

export function TrackingTimeline({
  request,
  history,
}: {
  request: PickupRequest;
  history: StatusHistory[];
}) {
  const isRejected = request.status === 'Rejected';
  const isUnsuccessful = request.status === 'Unsuccessful';
  const activeIndex = STEP_INDEX[request.status] ?? 0;

  return (
    <div className="space-y-6">
      {/* 6-step visual progress track */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {TIMELINE_STEPS.map((step, idx) => {
          const completed = !isRejected && !isUnsuccessful && idx <= activeIndex;
          const isCurrent = idx === activeIndex && !isRejected && !isUnsuccessful;
          const stoppedHere = (isRejected && idx === 1) || (isUnsuccessful && idx === 4);
          const Icon = stoppedHere ? (isRejected ? XCircle : AlertTriangle) : step.icon;

          let cardCls = 'border-slate-200 bg-slate-50 text-slate-500';
          let iconCls = 'bg-slate-200 text-slate-500';
          if (stoppedHere) {
            cardCls = 'border-red-200 bg-red-50 text-red-900';
            iconCls = 'bg-red-600 text-white';
          } else if (completed) {
            cardCls = isCurrent
              ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
              : 'border-emerald-200 bg-white text-slate-900';
            iconCls = 'bg-emerald-700 text-white';
          }

          return (
            <div
              key={step.key}
              className={`rounded-lg border p-3.5 flex flex-col gap-2 transition-colors ${cardCls}`}
            >
              <div className="flex items-center justify-between">
                <div className={`w-7 h-7 rounded-md flex items-center justify-center ${iconCls}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[11px] font-mono tabular-nums opacity-70">
                  0{idx + 1}
                </span>
              </div>
              <p className="text-xs font-semibold leading-snug">
                {stoppedHere ? request.status : step.label}
              </p>
            </div>
          );
        })}
      </div>

      {/* Rejection / Unsuccessful notice */}
      {(isRejected || isUnsuccessful) && request.rejectionReason && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 flex items-start gap-3">
          {isRejected ? (
            <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="text-sm font-semibold text-red-900">
              {isRejected ? 'Request Rejected' : 'Collection Attempt Unsuccessful'}
            </p>
            <p className="text-sm text-red-800 mt-1">{request.rejectionReason}</p>
          </div>
        </div>
      )}

      {/* Detailed Audit History */}
      <div>
        <h4 className="text-sm font-semibold text-slate-900 mb-3">Status History</h4>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 border border-dashed border-slate-200 rounded-lg text-center">
            Initial request submitted on {formatShortDate(request.createdAt)}.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white overflow-hidden">
            {history.map((item) => (
              <div key={item.historyId} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                    <span>{item.newStatus}</span>
                    {item.previousStatus && (
                      <span className="text-xs font-normal text-slate-500">
                        from {item.previousStatus}
                      </span>
                    )}
                  </div>
                  {item.remarks && (
                    <p className="text-xs text-slate-600 mt-0.5">{item.remarks}</p>
                  )}
                </div>
                <div className="text-xs text-slate-500 tabular-nums shrink-0 sm:text-right">
                  <div>{item.updatedByName}</div>
                  <div>{formatShortDate(item.updatedAt)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
