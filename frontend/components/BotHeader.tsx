import { safeGoBack } from "@/src/navigation";
import { LocalizedText as Text } from "@/src/LocalizedText";
import React from "react";
import { View, StyleSheet, TouchableOpacity, Pressable } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import RobotCompanion3D from "../src/components/RobotCompanion3D";

type RobotGesture = "idle" | "namaste" | "hello" | "bye";

type BotHeaderProps = {
  talking?: boolean;
  gesture?: RobotGesture;
  onGesture?: (gesture: RobotGesture) => void;
  onRobotPress?: () => void;
};

export default function BotHeader({
  talking = false,
  gesture = "idle",
  onGesture,
  onRobotPress,
}: BotHeaderProps) {
  return (
    <View style={styles.container}>
      <BlurView intensity={42} tint="dark" style={StyleSheet.absoluteFillObject} />
      <View style={styles.topRow}>
        <TouchableOpacity
          onPress={() => safeGoBack(router, "/(tabs)/home")}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>

        <View style={styles.avatarWrap} testID="assistant-live-robot">
          <RobotCompanion3D
            size={62}
            talking={talking}
            gesture={gesture}
            idleGesture
            onActivate={onRobotPress}
          />
        </View>

        <View style={styles.info}>
          <Text style={styles.title}>KMT Bazaar Live AI</Text>
          <View style={styles.statusRow}>
            <View style={styles.dot} />
            <Text style={styles.status}>
              {talking ? "Listening / Speaking" : "Online · Drag to rotate"}
            </Text>
          </View>
          <Text style={styles.hint}>Touch the 3D guide to interact</Text>
        </View>
      </View>

      <View style={styles.gestureRow} accessibilityLabel="Character hand gestures">
        <Text style={styles.gestureCaption}>GESTURES</Text>
        <Pressable
          testID="assistant-gesture-namaste"
          accessibilityRole="button"
          accessibilityLabel="Show Namaste gesture"
          onPress={() => onGesture?.("namaste")}
          style={[styles.gestureButton, gesture === "namaste" && styles.gestureButtonActive]}
        >
          <Text style={styles.gestureEmoji}>🙏</Text>
          <Text style={[styles.gestureText, gesture === "namaste" && styles.gestureTextActive]}>Namaste</Text>
        </Pressable>
        <Pressable
          testID="assistant-gesture-hello"
          accessibilityRole="button"
          accessibilityLabel="Show Hello gesture"
          onPress={() => onGesture?.("hello")}
          style={[styles.gestureButton, gesture === "hello" && styles.gestureButtonActive]}
        >
          <Text style={styles.gestureEmoji}>👋</Text>
          <Text style={[styles.gestureText, gesture === "hello" && styles.gestureTextActive]}>Hello</Text>
        </Pressable>
        <Pressable
          testID="assistant-gesture-bye"
          accessibilityRole="button"
          accessibilityLabel="Show Bye gesture"
          onPress={() => onGesture?.("bye")}
          style={[styles.gestureButton, gesture === "bye" && styles.gestureButtonActive]}
        >
          <Text style={styles.gestureEmoji}>👋</Text>
          <Text style={[styles.gestureText, gesture === "bye" && styles.gestureTextActive]}>Bye</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "relative",
    paddingHorizontal: 12,
    paddingTop: 9,
    paddingBottom: 10,
    gap: 10,
    backgroundColor: "rgba(224,242,254,0.075)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(224,242,254,0.24)",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 66,
  },
  backButton: {
    width: 34,
    height: 34,
    marginRight: 8,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.11)",
    borderWidth: 1,
    borderColor: "rgba(240,252,255,0.36)",
  },
  avatarWrap: {
    width: 68,
    height: 74,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
    backgroundColor: "rgba(4,24,40,0.42)",
    borderWidth: 1,
    borderColor: "rgba(34,211,238,0.42)",
    shadowColor: "#22D3EE",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 3,
    overflow: "hidden",
  },
  info: {
    flex: 1,
    minWidth: 0,
    marginLeft: 10,
    justifyContent: "center",
  },
  title: {
    color: "#F0FDFF",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 0.55,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#A7F3D0",
    marginRight: 6,
    shadowColor: "#A7F3D0",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 5,
  },
  status: {
    color: "#C8E4F2",
    fontSize: 10,
    fontWeight: "600",
  },
  hint: {
    color: "rgba(165,243,252,0.74)",
    fontSize: 9,
    marginTop: 3,
  },
  gestureRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  gestureCaption: {
    color: "rgba(165,243,252,0.68)",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.8,
    marginRight: 2,
  },
  gestureButton: {
    flex: 1,
    minHeight: 34,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(103,232,249,0.3)",
    backgroundColor: "rgba(6,32,48,0.56)",
    paddingHorizontal: 5,
  },
  gestureButtonActive: {
    borderColor: "#FDBA74",
    backgroundColor: "rgba(194,65,12,0.24)",
  },
  gestureEmoji: {
    fontSize: 13,
  },
  gestureText: {
    color: "#C8E4F2",
    fontSize: 10,
    fontWeight: "800",
  },
  gestureTextActive: {
    color: "#FFDEB8",
  },
});
