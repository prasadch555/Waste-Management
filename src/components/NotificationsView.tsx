import { Bell, CheckCheck, Trash2, Inbox } from 'lucide-react';
import { AppNotification } from '../types/models';
import {
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
} from '../lib/dbService';
import { formatShortDate } from '../lib/scheduling';
import { useToast } from './Toast';

export function NotificationsView({
  notifications,
}: {
  notifications: AppNotification[];
}) {
  const { showToast } = useToast();
  const unread = notifications.filter((n) => !n.isRead).length;

  const handleMarkRead = async (id: string) => {
    try {
      await markNotificationRead(id);
    } catch {
      showToast('Could not mark notification as read.', 'error');
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead(notifications);
      showToast('All notifications marked as read.');
    } catch {
      showToast('Could not update notifications.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteNotification(id);
      showToast('Notification removed.', 'info');
    } catch {
      showToast('Could not delete notification.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Notifications</h2>
          <p className="text-sm text-slate-600 mt-0.5 tabular-nums">
            {unread} unread · {notifications.length} total updates
          </p>
        </div>
        {unread > 0 && (
          <button
            onClick={handleMarkAll}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4" />
            Mark All Read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <Inbox className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900 mb-1">No notifications yet</h3>
          <p className="text-sm text-slate-500">
            Status updates for pickup submissions, scheduling, worker assignments, and completions will appear here automatically.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
          {notifications.map((n) => (
            <div
              key={n.notificationId}
              className={`p-4 sm:p-5 flex items-start justify-between gap-4 transition-colors ${
                n.isRead ? 'bg-white' : 'bg-emerald-50/40'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    n.isRead
                      ? 'bg-slate-100 text-slate-500'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className={`text-sm leading-snug ${n.isRead ? 'text-slate-700' : 'text-slate-900 font-medium'}`}>
                    {n.message}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 tabular-nums">
                    {n.trackingCode && <span className="font-mono">{n.trackingCode}</span>}
                    {n.trackingCode && <span aria-hidden="true">·</span>}
                    <span>{formatShortDate(n.createdAt)}</span>
                    {!n.isRead && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-700 font-medium">Unread</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!n.isRead && (
                  <button
                    onClick={() => handleMarkRead(n.notificationId)}
                    className="px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-white border border-emerald-200 rounded-md hover:bg-emerald-50 cursor-pointer whitespace-nowrap"
                  >
                    Mark Read
                  </button>
                )}
                <button
                  onClick={() => handleDelete(n.notificationId)}
                  className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                  aria-label="Delete notification"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
