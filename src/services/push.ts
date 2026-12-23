import { getSupabaseClient } from '../lib/supabase';

export interface PushReadiness {
  supported: boolean;
  iosHomeScreenRequired: boolean;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
  configured: boolean;
}

function isIOS() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches
    || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}

function decodeVapidKey(value: string) {
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

export async function getPushReadiness(): Promise<PushReadiness> {
  const supported = typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window;
  const iosHomeScreenRequired = supported && isIOS() && !isStandalone();
  const permission = supported ? Notification.permission : 'unsupported';
  const configured = Boolean(import.meta.env.VITE_VAPID_PUBLIC_KEY);

  if (!supported || iosHomeScreenRequired) {
    return { supported, iosHomeScreenRequired, permission, subscribed: false, configured };
  }

  const registration = await navigator.serviceWorker.getRegistration('/');
  const subscription = await registration?.pushManager.getSubscription();

  return { supported, iosHomeScreenRequired, permission, subscribed: Boolean(subscription), configured };
}

export async function enablePushNotifications() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    throw new Error('Push notifications are not supported by this browser.');
  }
  if (isIOS() && !isStandalone()) {
    throw new Error('On iPhone or iPad, add Little Worlds to your Home Screen, then open it there to enable notifications.');
  }

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) throw new Error('Push notifications are not configured for this deployment yet.');

  const permission = Notification.permission === 'default'
    ? await Notification.requestPermission()
    : Notification.permission;
  if (permission !== 'granted') throw new Error('Notifications are blocked. Allow them for Little Worlds in your browser settings.');

  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeVapidKey(vapidPublicKey) as BufferSource,
    });
  }

  const keys = subscription.toJSON().keys;
  if (!keys?.p256dh || !keys.auth) throw new Error('The browser returned an incomplete push subscription.');

  const { data: userData, error: userError } = await getSupabaseClient().auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error('Sign in before enabling notifications.');

  const { error } = await getSupabaseClient().rpc('register_own_push_subscription', {
    p_endpoint: subscription.endpoint,
    p_p256dh_key: keys.p256dh,
    p_auth_key: keys.auth,
  });
  if (error) throw error;

  return getPushReadiness();
}

export async function disablePushNotifications() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return getPushReadiness();

  const registration = await navigator.serviceWorker.getRegistration('/');
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return getPushReadiness();

  const { error } = await getSupabaseClient().rpc('remove_own_push_subscription', {
    p_endpoint: subscription.endpoint,
  });
  if (error) throw error;
  await subscription.unsubscribe();
  return getPushReadiness();
}
