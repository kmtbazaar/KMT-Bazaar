import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
import { api } from "./api";

const STORAGE_PREFIX = "kmt_push_subscription_id_";
const storageKey = (userId: string) => `${STORAGE_PREFIX}${userId}`;

function decodeApplicationServerKey(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  if (typeof atob !== "function") throw new Error("This browser cannot decode the push key.");
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

async function registerBrowserPush(userId: string, requestPermission: boolean) {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return { ok: false, message: "This browser does not support push notifications." };
  }

  // Chrome requires requestPermission() to be called directly from the
  // user's click gesture. Do this BEFORE any network/service-worker awaits;
  // otherwise the browser may silently suppress the permission prompt.
  let permission = Notification.permission;
  if (permission === "default" && requestPermission) {
    permission = await Notification.requestPermission();
  }
  if (permission === "denied") {
    return {
      ok: false,
      message: "Notifications are blocked for kmtbazaar.com. Open the site settings beside the address bar, set Notifications to Allow, then tap Enable again.",
    };
  }
  if (permission !== "granted") {
    return {
      ok: false,
      message: "Tap Enable and choose Allow in your browser notification prompt.",
    };
  }

  const config = await api.pushConfig();
  if (!config.web_push_enabled || !config.web_vapid_public_key) {
    return { ok: false, message: "Website push is not configured on the server yet. Please contact KMT Bazaar support." };
  }

  const registration = await navigator.serviceWorker.register("/push-service-worker.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeApplicationServerKey(config.web_vapid_public_key) as any,
    });
  }

  const saved = await api.registerPushSubscription({
    platform: "web",
    subscription: subscription.toJSON(),
  });
  try { window.localStorage.setItem(storageKey(userId), saved.id); } catch {}
  return { ok: true, message: "Website push notifications are enabled on this browser." };
}

async function registerNativePush(userId: string, requestPermission: boolean) {
  const projectId =
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId ??
    null;
  if (!projectId) {
    return {
      ok: false,
      message: "Android app push is not connected to its Expo project yet. Browser push can be enabled on kmtbazaar.com.",
    };
  }

  const Device = await import("expo-device");
  const Notifications = await import("expo-notifications");
  if (!Device.isDevice) return { ok: false, message: "Push notifications require a physical phone." };

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "KMT Bazaar order updates",
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#16A34A",
    });
  }

  let permissions = await Notifications.getPermissionsAsync();
  if (permissions.status !== "granted" && requestPermission) {
    permissions = await Notifications.requestPermissionsAsync();
  }
  if (permissions.status !== "granted") {
    return { ok: false, message: "Allow notifications in your phone settings to receive order updates." };
  }

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const saved = await api.registerPushSubscription({ platform: "expo", token });
  await AsyncStorage.setItem(storageKey(userId), saved.id);
  return { ok: true, message: "KMT Bazaar order notifications are enabled on this phone." };
}

export async function registerPushNotifications(userId: string, requestPermission = false) {
  if (!userId) return { ok: false, message: "Sign in as a customer to enable order notifications." };
  try {
    return Platform.OS === "web"
      ? await registerBrowserPush(userId, requestPermission)
      : await registerNativePush(userId, requestPermission);
  } catch (error: any) {
    console.warn("[push] Registration failed", error);
    return { ok: false, message: error?.message || "Could not enable push notifications on this device." };
  }
}

export async function unregisterPushNotifications(userId: string): Promise<void> {
  if (!userId) return;
  const key = storageKey(userId);
  try {
    const id = Platform.OS === "web"
      ? (typeof window !== "undefined" ? window.localStorage.getItem(key) : null)
      : await AsyncStorage.getItem(key);
    if (id) await api.unregisterPushSubscription(id);
  } catch (error) {
    console.warn("[push] Could not unregister this device", error);
  } finally {
    if (Platform.OS === "web") {
      try { if (typeof window !== "undefined") window.localStorage.removeItem(key); } catch {}
    } else {
      await AsyncStorage.removeItem(key).catch(() => undefined);
    }
  }
}
