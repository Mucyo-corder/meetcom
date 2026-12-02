import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout.tsx';
import { api, extractErrorMessage } from '../services/api.ts';
import { NotificationItem } from '../types/meetcom.ts';
import { formatKigaliTimestamp } from '../utils/dateFormat.ts';

export function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update notification.'));
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to mark notifications as read.'));
    }
  };

  const visible = filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  return (
    <DashboardLayout>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Notifications</h1>
          <p className="page-subheading">
            Booking confirmations, schedule updates, and cancellation alerts.
          </p>
        </div>
        {unreadCount > 0 && (
          <button type="button" className="btn btn-secondary" onClick={markAllRead}>
            <CheckCheck size={16} />
            Mark All as Read ({unreadCount})
          </button>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="card">
        <div className="card-header">
          <div className="segmented-control">
            <button
              type="button"
              className={`segmented-btn ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              className={`segmented-btn ${filter === 'unread' ? 'active' : ''}`}
              onClick={() => setFilter('unread')}
            >
              Unread ({unreadCount})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="card-body">Loading notifications...</div>
        ) : visible.length === 0 ? (
          <div className="empty-state">
            <Bell size={28} />
            <p>You are all caught up.</p>
          </div>
        ) : (
          <div>
            {visible.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: '16px 20px',
                  borderBottom: '1px solid var(--color-border)',
                  backgroundColor: n.isRead ? 'var(--color-surface)' : '#EFF6FF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                }}
              >
                <div>
                  <div className="meta-line" style={{ marginBottom: '4px' }}>
                    <strong style={{ color: 'var(--color-navy)', fontSize: '14px' }}>{n.title}</strong>
                    <span aria-hidden="true">·</span>
                    <span className="mono">{formatKigaliTimestamp(n.createdAt)}</span>
                  </div>
                  <p style={{ fontSize: '13.5px', color: 'var(--color-text-secondary)' }}>{n.message}</p>
                </div>
                {!n.isRead && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => markRead(n.id)}>
                    <Check size={14} />
                    Mark Read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </DashboardLayout>
  );
}
