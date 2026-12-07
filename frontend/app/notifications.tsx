import { safeGoBack } from "@/src/navigation";
import { LocalizedText as Text, LocalizedTextInput as TextInput } from "@/src/LocalizedText";
import React, { useCallback, useState } from "react";
import { View, StyleSheet, Pressable, FlatList } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import Animated, { FadeInUp } from "react-native-reanimated";
import { api } from "@/src/api";
import { useAuth } from "@/src/AuthContext";
import { registerPushNotifications } from "@/src/pushNotifications";
import { COLORS, RADIUS, SPACING } from "@/src/theme";

const ICON: Record<string, string> = { order: "package-variant", promo: "tag-outline", delivery: "moped" };

export default function Notifications() {
  const router = useRouter();
  const { user } = useAuth();
  const [list, setList] = useState<any[]>([]);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState("");
  const [pushEnabled, setPushEnabled] = useState(false);

  useFocusEffect(useCallback(() => {
    (async () => { try { setList(await api.notifications()); } catch {} })();
  }, []));

  const onEnablePush = async () => {
    if (!user?.id || user.role !== "customer") return;
    setPushBusy(true);
    setPushMessage("");
    try {
      const result = await registerPushNotifications(user.id, true);
      setPushEnabled(result.ok);
      setPushMessage(result.message);
    } finally {
      setPushBusy(false);
    }
  };

  const onTap = async (n: any) => {
    if (!n.read) { await api.markNotifRead(n.id); setList((p) => p.map((x) => x.id === n.id ? { ...x, read: true } : x)); }
  };

  return (
    <SafeAreaView style={s.root} edges={["top"]} testID="notifications-screen">
      <View style={s.header}>
        <Pressable onPress={() => safeGoBack(router, "/(tabs)/home")} hitSlop={10}><MaterialCommunityIcons name="arrow-left" size={22} color={COLORS.text} /></Pressable>
        <Text style={s.title}>Notifications</Text>
        <View style={{ width: 22 }} />
      </View>
      {user?.role === "customer" && (
        <View style={s.pushCard} testID="enable-push-notifications-card">
          <View style={s.pushIcon}>
            <MaterialCommunityIcons name={pushEnabled ? "bell-check" : "bell-ring-outline"} size={22} color="#15803D" />
          </View>
          <View style={s.pushCopy}>
            <Text style={s.pushTitle}>Order updates on this device</Text>
            <Text style={s.pushSub}>Get an alert when your order is confirmed or out for delivery.</Text>
            {pushMessage ? <Text style={s.pushMessage}>{pushMessage}</Text> : null}
          </View>
          <Pressable testID="enable-push-notifications" accessibilityRole="button"
            disabled={pushBusy || pushEnabled} onPress={onEnablePush}
            style={[s.pushButton, (pushBusy || pushEnabled) && s.pushButtonDisabled]}>
            <Text style={s.pushButtonText}>{pushBusy ? "Enabling…" : pushEnabled ? "Enabled" : "Enable"}</Text>
          </Pressable>
        </View>
      )}
      <FlatList
        data={list}
        keyExtractor={(it) => it.id}
        contentContainerStyle={{ padding: SPACING.lg }}
        ListEmptyComponent={<View style={s.empty}><MaterialCommunityIcons name="bell-off-outline" size={64} color={COLORS.textMuted} /><Text style={s.emptyT}>No notifications yet</Text></View>}
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInUp.delay(index * 50)}>
            <Pressable testID={`notif-${item.id}`} onPress={() => onTap(item)} style={[s.card, !item.read && s.cardUnread]}>
              <View style={[s.iconWrap, { backgroundColor: item.read ? COLORS.surfaceTertiary : COLORS.brandLight }]}>
                <MaterialCommunityIcons name={(ICON[item.type] || "bell") as any} size={20} color={COLORS.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.cardTitle}>{item.title}</Text>
                <Text style={s.cardBody}>{item.body}</Text>
                <Text style={s.cardTime}>{new Date(item.created_at).toLocaleString()}</Text>
              </View>
              {!item.read && <View style={s.dot} />}
            </Pressable>
          </Animated.View>
        )}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surfaceSecondary },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, backgroundColor: "#fff" },
  title: { fontSize: 18, fontWeight: "800", color: COLORS.text },
  pushCard: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: SPACING.lg, marginTop: SPACING.md, padding: 12, borderRadius: RADIUS.md, borderWidth: 1, borderColor: "#BBF7D0", backgroundColor: "#F0FDF4" },
  pushIcon: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: "#DCFCE7" },
  pushCopy: { flex: 1, minWidth: 0 },
  pushTitle: { color: "#14532D", fontWeight: "800", fontSize: 13 },
  pushSub: { color: "#166534", fontSize: 11, marginTop: 2 },
  pushMessage: { color: "#166534", fontSize: 11, marginTop: 4 },
  pushButton: { backgroundColor: "#15803D", paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10 },
  pushButtonDisabled: { opacity: 0.65 },
  pushButtonText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  card: { flexDirection: "row", gap: 12, backgroundColor: "#fff", padding: 14, marginBottom: 8, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, alignItems: "flex-start" },
  cardUnread: { backgroundColor: COLORS.brandLight, borderColor: COLORS.brand },
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontWeight: "800", color: COLORS.text },
  cardBody: { color: COLORS.textSecondary, marginTop: 2, fontSize: 13 },
  cardTime: { color: COLORS.textMuted, marginTop: 4, fontSize: 11 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.accent, marginTop: 6 },
  empty: { alignItems: "center", marginTop: 80, gap: 10 },
  emptyT: { color: COLORS.textMuted, fontWeight: "600" },
});
