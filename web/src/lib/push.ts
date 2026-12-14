"use client";

import { api } from "@/lib/api";

/**
 * Web Push through Firebase Cloud Messaging (WEB-05). Everything here is optional: without the
 * NEXT_PUBLIC_FIREBASE_* values, or when the browser denies permission, the inbox keeps working by
 * refreshing on its own.
 */
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};
const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY ?? "";
const TOKEN_KEY = "pf_push_token";

export type PushState = "unavailable" | "default" | "denied" | "granted";

export function pushState(): PushState {
  const configured = Object.values(firebaseConfig).every(Boolean) && Boolean(vapidKey);
  if (!configured || typeof window === "undefined" || !("Notification" in window) || !("serviceWorker" in navigator)) {
    return "unavailable";
  }
  return Notification.permission;
}

/**
 * Registers (or renews) this browser's FCM token for the signed-in account. Call after permission
 * is granted, on every dashboard load, so a rotated token replaces the old one.
 */
export async function registerPush(onMessage: () => void): Promise<boolean> {
  if (pushState() !== "granted") return false;
  const [{ initializeApp, getApps }, messaging] = await Promise.all([import("firebase/app"), import("firebase/messaging")]);
  if (!(await messaging.isSupported())) return false;
  const app = getApps()[0] ?? initializeApp(firebaseConfig);
  const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  const client = messaging.getMessaging(app);
  const token = await messaging.getToken(client, { vapidKey, serviceWorkerRegistration: registration });
  if (!token) return false;
  const previous = localStorage.getItem(TOKEN_KEY);
  if (previous && previous !== token) await api.removeDevice(previous).catch(() => undefined);
  await api.registerDevice(token);
  localStorage.setItem(TOKEN_KEY, token);
  messaging.onMessage(client, onMessage);
  return true;
}

export async function enablePush(onMessage: () => void): Promise<PushState> {
  if (pushState() === "unavailable") return "unavailable";
  const permission = await Notification.requestPermission();
  if (permission === "granted") await registerPush(onMessage);
  return permission;
}

/** Removes this browser's token before sign-out so the next account on the device gets no alerts. */
export async function unregisterPush() {
  const token = typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY);
  if (!token) return;
  localStorage.removeItem(TOKEN_KEY);
  await api.removeDevice(token).catch(() => undefined);
}
