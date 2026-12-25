import type { NotificationDeliveryPreference } from "./models";
import type { Dashboard } from "./use-dashboard";

export function NotificationsView({
  saveNotificationPreference,
  markAllNotificationsRead,
  pendingNotifications,
  openNotification,
  notifications,
  notificationPreference,
  notificationsLoading,
  notificationPreferenceLoading,
  notificationPreferenceSaving,
}: Dashboard["notifications"]) {
  return (
    <>
      <div className="title-row">
        <div>
          <h1>Notifications for this project</h1>
          <p>Questions, discussion, protected reviews, and specification changes that need your attention.</p>
        </div>
        <button
          className="secondary"
          type="button"
          disabled={notificationsLoading || pendingNotifications === 0}
          onClick={() => void markAllNotificationsRead()}
        >
          Mark all read
        </button>
      </div>
      <div className="notification-preference-panel" aria-label="Notification preferences">
        <div>
          <strong>Email delivery</strong>
          <p>Protected review email remains immediate.</p>
        </div>
        <label>
          <span>Default preference</span>
          <select
            value={notificationPreference}
            disabled={notificationPreferenceLoading || notificationPreferenceSaving}
            onChange={(event) => void saveNotificationPreference(event.target.value as NotificationDeliveryPreference)}
          >
            <option value="immediate">Immediate</option>
            <option value="digest">Digest</option>
            <option value="muted">Muted</option>
          </select>
        </label>
      </div>
      {notificationsLoading ? <div className="empty">Loading notifications…</div> : null}
      {!notificationsLoading && notifications.length === 0 ? (
        <div className="empty">No notifications for this project yet.</div>
      ) : null}
      {!notificationsLoading && notifications.length > 0 ? (
        <div className="notification-list" aria-label="Notifications">
          {notifications.map((notification) => (
            <button
              type="button"
              key={notification.id}
              className={notification.readAt ? "notification-row" : "notification-row unread"}
              onClick={() => void openNotification(notification)}
            >
              <span className="notification-dot" aria-hidden="true" />
              <span className="notification-copy">
                <strong>{notification.title}</strong>
                <span>{notification.body}</span>
                <small>
                  {new Date(notification.createdAt).toLocaleString()} · {notification.type.replaceAll("_", " ")}
                </small>
              </span>
              <span className="notification-state">{notification.readAt ? "Read" : "Unread"}</span>
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
