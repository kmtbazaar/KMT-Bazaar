import { LocalizedText as Text } from "@/src/LocalizedText";
import React, { useCallback, useState } from "react";
import { View, StyleSheet, Pressable, ScrollView, ActivityIndicator } from "react-native";
import { Image } from "expo-image";
import { useFocusEffect, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCart } from "@/src/CartContext";
import { useAuth } from "@/src/AuthContext";
import { COLORS, RADIUS, SPACING, shadow } from "@/src/theme";
import { api, isProductDeliveryAvailableAtPincode, PRODUCT_DELIVERY_PINCODE, normalizeProductDeliveryAddress } from "@/src/api";
import AnimatedBrandLogo, { BrandingFooter } from "@/src/components/AnimatedBrandLogo";
import { formatRupees } from "@/src/utils/formatRupees";

export default function Cart() {
  const router = useRouter();
  const { cart, refresh, update } = useCart();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState<any>(null);
  const [deliveryEstimate, setDeliveryEstimate] = useState<any>(null);

  // Fetch cart & selected delivery address when screen gets focus
  useFocusEffect(
    useCallback(() => { 
      refresh();
      loadSelectedAddress();
      api.cartDeliveryEstimate().then(setDeliveryEstimate).catch(() => setDeliveryEstimate(null));
    }, [])
  );

  const loadSelectedAddress = async () => {
    try {
      const stored = await AsyncStorage.getItem("selected_address");
      if (stored) {
        const normalized = normalizeProductDeliveryAddress(JSON.parse(stored));
        setSelectedAddress(normalized);
        await AsyncStorage.setItem("selected_address", JSON.stringify(normalized));
      } else if (user?.activeAddress) {
        setSelectedAddress(normalizeProductDeliveryAddress(user.activeAddress));
      } else {
        setSelectedAddress(null);
      }
    } catch (e) {
      console.log("Failed to load address in cart", e);
    }
  };

  const onQty = async (pid: string, qty: number, variant?: string | null, color?: string | null) => {
    setBusy(true);
    await Haptics.selectionAsync();
    try {
      await update(pid, qty, variant, color);
      const estimate = await api.cartDeliveryEstimate().catch(() => null);
      if (estimate) setDeliveryEstimate(estimate);
    } finally {
      setBusy(false);
    }
  };

  if (!cart || !cart.items || cart.items.length === 0) {
    return (
      <SafeAreaView style={s.root} edges={["top"]} testID="cart-screen">
        <Text style={s.title}>My Cart</Text>
        <View style={s.empty}>
          <MaterialCommunityIcons name="cart-outline" size={80} color={COLORS.textMuted} />
          <Text style={s.emptyTitle}>Your cart is empty</Text>
          <Text style={s.emptySub}>Add items to get started</Text>
          <Pressable testID="cart-empty-shop" onPress={() => router.replace("/(tabs)/home")} style={s.shopBtn}>
            <Text style={s.shopBtnText}>Start Shopping</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const getAddressDisplay = () => {
    if (!selectedAddress) return "Select Delivery Address";
    const label = selectedAddress.label || "Home";
    const line = selectedAddress.line1 || selectedAddress.address || selectedAddress.city;
    return `${label} · ${line}`;
  };

  const selectedPincode = String(selectedAddress?.pincode || "").replace(/\D/g, "");
  const deliveryUnavailable = Boolean(selectedAddress) && !isProductDeliveryAvailableAtPincode(selectedPincode);
  const deliveryGroupLabels = Array.from(new Set(
    (deliveryEstimate?.items || [])
      .map((item: any) => String(item.delivery_time_label || "").trim())
      .filter(Boolean)
  ));

  return (
    <SafeAreaView style={s.root} edges={["top"]} testID="cart-screen">
      <Text style={s.title}>My Cart ({cart.item_count})</Text>

      {/* 📍 Active Address Header Bar */}
      <View style={s.addressCard}>
        <View style={s.addressLeft}>
          <MaterialCommunityIcons name="map-marker" size={22} color={COLORS.brand} />
          <View style={{ flex: 1 }}>
            <Text style={s.addressTitle}>Delivering To</Text>
            <Text style={s.addressSub} numberOfLines={1}>
              {getAddressDisplay()}
            </Text>
          </View>
        </View>
        <Pressable 
          style={s.changeBtn} 
          onPress={() => router.push("/addresses")}
          hitSlop={8}
        >
          <Text style={s.changeBtnText}>CHANGE</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 200 }} showsVerticalScrollIndicator={false}>
        {cart.items.map((it: any) => (
          <View key={`${it.product_id}:${it.variant || "default"}:${it.color || "default"}`} style={s.itemCard} testID={`cart-item-${it.product_id}-${it.variant || "default"}-${it.color || "default"}`}>
            <Image source={{ uri: it.image }} style={s.itemImg} contentFit="contain" />
            <View style={{ flex: 1 }}>
              <Text style={s.itemName} numberOfLines={2}>{it.name}</Text>
              <Text style={s.itemUnit}>{it.unit}{it.color ? ` · ${it.color}` : ""}</Text>
              {deliveryEstimate?.items?.find((estimate: any) => estimate.product_id === it.product_id)?.delivery_time_label ? (
                <Text style={s.itemDelivery}>
                  {"Delivery: " + deliveryEstimate.items.find((estimate: any) => estimate.product_id === it.product_id).delivery_time_label}
                </Text>
              ) : null}
              <View style={s.itemRow}>
                <Text style={s.itemPrice}>{formatRupees(it.line_total)}</Text>
                <View style={s.qtyBox}>
                  <Pressable testID={`qty-dec-${it.product_id}-${it.variant || "default"}`} onPress={() => onQty(it.product_id, it.quantity - 1, it.variant, it.color)} hitSlop={8}>
                    <MaterialCommunityIcons name="minus" size={18} color="#fff" />
                  </Pressable>
                  <Text style={s.qtyText}>{it.quantity}</Text>
                  <Pressable testID={`qty-inc-${it.product_id}-${it.variant || "default"}`} onPress={() => onQty(it.product_id, it.quantity + 1, it.variant, it.color)} hitSlop={8}>
                    <MaterialCommunityIcons name="plus" size={18} color="#fff" />
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        ))}

        <View style={s.bill} testID="cart-bill">
          <Text style={s.billTitle}>Bill Details</Text>
          <Row label="Item total" value={formatRupees(cart.subtotal)} />
          <Row label="Delivery fee" value={cart.delivery_fee ? formatRupees(cart.delivery_fee) : "FREE"} valueColor={cart.delivery_fee ? undefined : COLORS.success} />
          <View style={s.dash} />
          <Row label="To Pay" value={formatRupees(cart.total)} bold />
        </View>

        <View style={[s.promise, deliveryUnavailable && s.promiseUnavailable]}>
          <AnimatedBrandLogo size={42} />
          <Text style={[s.promiseText, deliveryUnavailable && s.promiseTextUnavailable]}>
            {!selectedAddress
              ? `Select a delivery address. Product delivery is currently available only at PIN ${PRODUCT_DELIVERY_PINCODE}.`
              : deliveryUnavailable
                ? `Service not available at PIN ${selectedPincode || "not entered"}. Products can be delivered only to PIN ${PRODUCT_DELIVERY_PINCODE}.`
                : `Product delivery is available at PIN ${PRODUCT_DELIVERY_PINCODE}.`}
          </Text>
          {deliveryEstimate?.delivery_time_label ? (
            <Text style={s.promiseEstimate} testID="cart-delivery-estimate">
              {(deliveryEstimate.is_mixed ? "Longest estimated delivery: " : "Estimated delivery: ") + deliveryEstimate.delivery_time_label}
            </Text>
          ) : null}
        </View>
        {deliveryEstimate?.is_mixed ? (
          <View style={s.deliveryConflict} testID="cart-delivery-conflict">
            <MaterialCommunityIcons name="alert-circle-outline" size={22} color="#B45309" />
            <View style={{ flex: 1 }}>
              <Text style={s.deliveryConflictTitle}>Separate orders required</Text>
              <Text style={s.deliveryConflictText}>
                {"This cart contains " + deliveryGroupLabels.join(", ") + " items. Remove items from the other delivery-time groups to place an order. Each order can contain only one delivery time."}
              </Text>
            </View>
          </View>
        ) : null}
        <BrandingFooter caption="Trusted Shopping · Fast Delivery" />
      </ScrollView>

      <View style={s.checkoutBar}>
        <View>
          <Text style={s.checkoutTotal}>{formatRupees(cart.total)}</Text>
          <Text style={s.checkoutSub}>Total · {cart.item_count} items</Text>
        </View>
        <Pressable testID="proceed-to-checkout" onPress={() => router.push("/checkout" as any)} style={{ flex: 1, marginLeft: 12 }} disabled={busy || deliveryUnavailable || Boolean(deliveryEstimate?.is_mixed)}>
          <LinearGradient colors={[COLORS.accent, COLORS.accentDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.checkoutBtn, (deliveryUnavailable || deliveryEstimate?.is_mixed) && { opacity: 0.5 }]}>
            {busy ? <ActivityIndicator color="#fff" /> : (
              <>
                <Text style={s.checkoutBtnText}>Proceed to Checkout</Text>
                <MaterialCommunityIcons name="arrow-right" color="#fff" size={20} />
              </>
            )}
          </LinearGradient>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function Row({ label, value, bold, valueColor }: any) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", marginVertical: 4 }}>
      <Text style={{ color: COLORS.textSecondary, fontSize: bold ? 16 : 14, fontWeight: bold ? "800" : "500" }}>{label}</Text>
      <Text style={{ color: valueColor || COLORS.text, fontSize: bold ? 18 : 14, fontWeight: bold ? "800" : "700" }}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.surfaceSecondary },
  title: { fontSize: 22, fontWeight: "800", color: COLORS.text, paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm, backgroundColor: COLORS.surface },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: SPACING.xl, gap: 10 },
  emptyTitle: { fontSize: 18, fontWeight: "700", color: COLORS.text, marginTop: 16 },
  emptySub: { color: COLORS.textMuted },
  shopBtn: { marginTop: 20, backgroundColor: COLORS.accent, paddingHorizontal: 28, paddingVertical: 14, borderRadius: RADIUS.pill },
  shopBtnText: { color: "#fff", fontWeight: "800" },

  // 📍 Address Box Styles
  addressCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#fff", paddingHorizontal: SPACING.lg, paddingVertical: 10, borderBottomWidth: 1, borderColor: COLORS.border },
  addressLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1, marginRight: 10 },
  addressTitle: { fontSize: 11, fontWeight: "700", color: COLORS.textMuted, textTransform: "uppercase" },
  addressSub: { fontSize: 13, fontWeight: "700", color: COLORS.text },
  changeBtn: { paddingHorizontal: 10, paddingVertical: 6, backgroundColor: COLORS.brandLight, borderRadius: RADIUS.sm },
  changeBtnText: { color: COLORS.brand, fontSize: 12, fontWeight: "800" },

  itemCard: { flexDirection: "row", gap: SPACING.md, backgroundColor: "#fff", padding: SPACING.md, borderRadius: RADIUS.md, marginBottom: SPACING.sm, borderWidth: 1, borderColor: COLORS.border },
  itemImg: { width: 80, height: 80, borderRadius: RADIUS.sm, backgroundColor: COLORS.surfaceTertiary },
  itemName: { fontWeight: "700", color: COLORS.text, fontSize: 14 },
  itemUnit: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  itemDelivery: { color: COLORS.brand, fontSize: 11, fontWeight: "700", marginTop: 3 },
  promiseEstimate: { color: COLORS.brand, fontSize: 12, fontWeight: "800", marginTop: 6 },
  deliveryConflict: { flexDirection: "row", alignItems: "flex-start", gap: 9, padding: 12, marginTop: 10, backgroundColor: "#FFFBEB", borderWidth: 1, borderColor: "#FCD34D", borderRadius: RADIUS.md },
  deliveryConflictTitle: { color: "#92400E", fontWeight: "800", fontSize: 13, marginBottom: 3 },
  deliveryConflictText: { color: "#78350F", fontSize: 12, lineHeight: 17 },
  itemRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10 },
  itemPrice: { fontWeight: "800", color: COLORS.text, fontSize: 16 },
  qtyBox: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.brand, paddingHorizontal: 8, paddingVertical: 6, borderRadius: RADIUS.sm, gap: 12 },
  qtyText: { color: "#fff", fontWeight: "800", minWidth: 20, textAlign: "center" },

  bill: { backgroundColor: "#fff", padding: SPACING.lg, borderRadius: RADIUS.md, marginTop: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  billTitle: { fontWeight: "800", color: COLORS.text, marginBottom: 8, fontSize: 15 },
  dash: { height: 1, backgroundColor: COLORS.border, marginVertical: 8 },

  promise: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, marginTop: 12, backgroundColor: COLORS.brandLight, borderRadius: RADIUS.md },
  promiseText: { color: COLORS.brandDark, fontWeight: "600", fontSize: 13, flex: 1 },
  promiseUnavailable: { backgroundColor: "#FEF2F2" },
  promiseTextUnavailable: { color: "#B91C1C" },

  checkoutBar: { position: "absolute", left: 0, right: 0, bottom: 70, backgroundColor: "#fff", padding: SPACING.md, flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderColor: COLORS.border },
  checkoutTotal: { fontWeight: "800", fontSize: 18, color: COLORS.text },
  checkoutSub: { fontSize: 11, color: COLORS.textMuted },
  checkoutBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", paddingVertical: 14, borderRadius: RADIUS.pill, gap: 8 },
  checkoutBtnText: { color: "#fff", fontWeight: "800" },
});
