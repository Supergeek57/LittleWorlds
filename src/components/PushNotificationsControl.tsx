import { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { disablePushNotifications, enablePushNotifications, getPushReadiness, type PushReadiness } from '../services/push';

export function PushNotificationsControl() {
  const [readiness, setReadiness] = useState<PushReadiness | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function refresh() {
    try {
      setReadiness(await getPushReadiness());
    } catch (readinessError) {
      setError(readinessError instanceof Error ? readinessError.message : 'Could not check notification settings.');
    }
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function handleToggle() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const nextState = readiness?.subscribed
        ? await disablePushNotifications()
        : await enablePushNotifications();
      setReadiness(nextState);
      setMessage(nextState.subscribed ? 'Notifications are enabled on this device.' : 'Notifications are turned off on this device.');
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : 'Could not update notification settings.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="push-settings-panel" aria-labelledby="push-settings-title">
      <span className="push-settings-icon"><Bell size={20} /></span>
      <div className="push-settings-copy">
        <h2 id="push-settings-title">Push notifications</h2>
        <p>Get quest updates and scheduled Little Moments when the app is closed.</p>
        {readiness?.iosHomeScreenRequired && <p className="push-settings-note">On iPhone or iPad, add Little Worlds to your Home Screen, then open it there to enable notifications.</p>}
        {readiness && !readiness.supported && <p className="push-settings-note">This browser does not support web push notifications.</p>}
        {readiness?.permission === 'denied' && <p className="push-settings-note">Notifications are blocked for this site. Change this in your browser’s site settings.</p>}
        {readiness?.supported && !readiness.configured && <p className="push-settings-note">Push delivery has not been configured for this deployment yet.</p>}
        {message && <p className="push-settings-success" role="status">{message}</p>}
        {error && <p className="auth-error" role="alert">{error}</p>}
      </div>
      {readiness?.supported && readiness.configured && !readiness.iosHomeScreenRequired && readiness.permission !== 'denied' && (
        <button className="push-settings-toggle" type="button" disabled={busy || !readiness} onClick={() => void handleToggle()} aria-label={readiness.subscribed ? 'Turn off push notifications' : 'Enable push notifications'}>
          {readiness.subscribed ? <BellOff size={18} /> : <Bell size={18} />}
          <span>{busy ? 'Saving…' : readiness.subscribed ? 'Turn off' : 'Enable'}</span>
        </button>
      )}
      {!readiness && <span className="push-settings-loading" aria-live="polite">Checking…</span>}
    </section>
  );
}
