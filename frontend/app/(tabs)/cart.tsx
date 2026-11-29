import { LocalizedText as Text } from "@/src/LocalizedText";
import React, { useCallback, useEffect, useState } from "react";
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
  const [selectedDeliveryMinutes, setSelectedDeliveryMinutes] = useState<number | null>(null);

  // Fetch cart & selected delivery address when screen gets focus
  useFocusEffect(
    useCallback(() => { 
      refresh();
      loadSelectedAddress();
      api.cartDeliveryEstimate().then(setDeliveryEstimate).catch(() => setDeliveryEstimate(null));
    }, [])
  );

  const deliveryGroups = Array.isArray(deliveryEstimate?.groups) ? deliveryEstimate.groups : [];
  useEffect(() => {
    if (!deliveryGroups.length) {
      setSelectedDeliveryMinutes(null);
      return;
    }
    setSelectedDeliveryMinutes((current) =>
      deliveryGroups.some((group: any) => Number(group.delivery_time_minutes) === current)
        ? current
        : Number(deliveryGroups[0].delivery_time_minutes)
    );
  }, [deliveryEstimate?.groups]);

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
  const selectedDeliveryGroup =
    deliveryGroups.find((group: any) => Number(group.delivery_time_minutes) === selectedDeliveryMinutes)
    || deliveryGroups[0]
    || null;
  const selectedProductIds = selectedDeliveryGroup
    ? new Set((selectedDeliveryGroup.product_ids || []).map((id: any) => String(id)))
    : null;
  const visibleCartItems = selectedProductIds
    ? (cart?.items || []).filter((item: any) => selectedProductIds.has(String(item.product_id)))
    : (cart?.items || []);
  const visibleItemCount = visibleCartItems.reduce((sum: number, item: any) => sum + Number(item.quantity || 0), 0);
  const visibleSubtotal = visibleCartItems.reduce((sum: number, item: any) => sum + Number(item.line_total || 0), 0);
  const visibleDeliveryFee = visibleSubtotal >= 199 || visibleSubtotal === 0 ? 0 : 25;
  const visibleTotal = visibleSubtotal + visibleDeliveryFee;

  return (
    <SafeAreaView style={s.root} edges={["top"]} testID="cart-screen">
      <Text style={s.title}>My Cart ({visibleItemCount})</Text>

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
        {deliveryGroups.length > 1 ? (
          <View style={s.deliveryGroupSelector} testID="cart-delivery-group-selector">
            <Text style={s.deliveryGroupTitle}>Place separate orders by delivery time</Text>
            <Text style={s.deliveryGroupHint}>Choose one group for this order. Other delivery groups stay in your cart for their own orders.</Text>
            <View style={s.deliveryGroupButtons}>
              {deliveryGroups.map((group: any) => {
                const active = Number(group.delivery_time_minutes) === Number(selectedDeliveryGroup?.delivery_time_minutes);
                return (
                  <Pressable
                    key={group.delivery_time_minutes}
                    testID={"cart-delivery-group-" + group.delivery_time_minutes}
                    onPress={() => setSelectedDeliveryMinutes(Number(group.delivery_time_minutes))}
                    style={[s.deliveryGroupButton, active && s.deliveryGroupButtonActive]}
                  >
                    <Text style={[s.deliveryGroupButtonText, active && s.deliveryGroupButtonTextActive]}>
                      {group.delivery_time_label}
                    </Text>
                    <Text style={[s.deliveryGroupCount, active && s.deliveryGroupButtonTextActive]}>
                      {String(group.product_ids?.length || 0) + " products"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={s.deliveryGroupSelected}>
              {"This order: " + (selectedDeliveryGroup?.delivery_time_label || "Select a delivery time")}
            </Text>
          </View>
        ) : null}
        {visibleCartItems.map((it: any) => (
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
          <Row label="Item total" value={formatRupees(visibleSubtotal)} />
          <Row label="Delivery fee" value={visibleDeliveryFee ? formatRupees(visibleDeliveryFee) : "FREE"} valueColor={visibleDeliveryFee ? undefined : COLORS.success} />
          <View style={s.dash} />
          <Row label="To Pay" value={formatRupees(visibleTotal)} bold />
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
          {selectedDeliveryGroup?.delivery_time_label ? (
            <Text style={s.promiseEstimate} testID="cart-delivery-estimate">
              {"Estimated delivery: " + selectedDeliveryGroup.delivery_time_label}
            </Text>
          ) : deliveryEstimate?.delivery_time_label ? (
            <Text style={s.promiseEstimate} testID="cart-delivery-estimate">
              {"Estimated delivery: " + deliveryEstimate.delivery_time_label}
            </Text>
          ) : null}
        </View>
        {deliveryGroups.length > 1 ? (
          <View style={s.deliveryConflict} testID="cart-delivery-conflict">
            <MaterialCommunityIcons name="information-outline" size={22} color="#B45309" />
            <View style={{ flex: 1 }}>
              <Text style={s.deliveryConflictTitle}>Orders will be placed separately</Text>
              <Text style={s.deliveryConflictText}>
                {"Your cart has " + deliveryGroups.map((group: any) => group.delivery_time_label).join(", ") + " items. Place one group now; the other group remains in your cart for the next order."}
              </Text>
            </View>
          </View>
        ) : null}
        <BrandingFooter caption="Trusted Shopping · Fast Delivery" />
      </ScrollView>

      <View style={s.checkoutBar}>
        <View>
          <Text style={s.checkoutTotal}>{formatRupees(visibleTotal)}</Text>
          <Text style={s.checkoutSub}>Selected order · {visibleItemCount} items</Text>
        </View>
        <Pressable testID="proceed-to-checkout" onPress={() => router.push({
          pathname: "/checkout",
          params: selectedDeliveryGroup ? { deliveryGroupMinutes: String(selectedDeliveryGroup.delivery_time_minutes) } : {},
        } as any)} style={{ flex: 1, marginLeft: 12 }} disabled={busy || deliveryUnavailable || !visibleCartItems.length}>
          <LinearGradient colors={[COLORS.accent, COLORS.accentDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.checkoutBtn, (deliveryUnavailable || !visibleCartItems.length) && { opacity: 0.5 }]}>
            {busy ? <ActivityIndicator color="#fff" /> : (
              <>
                <Text style={s.checkoutBtnText}>
                  {selectedDeliveryGroup?.delivery_time_label
                    ? "Place " + selectedDeliveryGroup.delivery_time_label + " Order"
                    : "Proceed to Checkout"}
                </Text>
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
  deliveryGroupSelector: { backgroundColor: "#fff", padding: 13, borderRadius: RADIUS.md, marginBottom: SPACING.md, borderWidth: 1, borderColor: COLORS.border },
  deliveryGroupTitle: { color: COLORS.text, fontSize: 14, fontWeight: "800" },
  deliveryGroupHint: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 17, marginTop: 4 },
  deliveryGroupButtons: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  deliveryGroupButton: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingVertical: 9, paddingHorizontal: 12, minWidth: 95 },
  deliveryGroupButtonActive: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  deliveryGroupButtonText: { color: COLORS.text, fontSize: 12, fontWeight: "800" },
  deliveryGroupCount: { color: COLORS.textMuted, fontSize: 10, marginTop: 2 },
  deliveryGroupButtonTextActive: { color: "#fff" },
  deliveryGroupSelected: { color: COLORS.brand, fontSize: 12, fontWeight: "800", marginTop: 9 },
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
