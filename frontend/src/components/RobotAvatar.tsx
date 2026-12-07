import React, { useEffect } from "react";
import { View, StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

type RobotAvatarProps = {
  size?: number;
  talking?: boolean;
  showOrbit?: boolean;
  style?: StyleProp<ViewStyle>;
};

export default function RobotAvatar({
  size = 96,
  talking = false,
  showOrbit = true,
  style,
}: RobotAvatarProps) {
  const lightPulse = useSharedValue(0.55);
  const orbitRotation = useSharedValue(0);
  const floatOffset = useSharedValue(0);
  const mouthPulse = useSharedValue(0.25);
  const blinkScale = useSharedValue(1);

  useEffect(() => {
    lightPulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.5, { duration: 900, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    orbitRotation.value = withRepeat(
      withTiming(360, { duration: 11000, easing: Easing.linear }),
      -1,
      false
    );
    floatOffset.value = withRepeat(
      withSequence(
        withTiming(-size * 0.018, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(size * 0.018, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    mouthPulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 170, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.2, { duration: 210, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
    blinkScale.value = withRepeat(
      withSequence(
        withTiming(0.08, { duration: 85, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 125, easing: Easing.out(Easing.quad) }),
        withTiming(1, { duration: 2900 })
      ),
      -1,
      false
    );

    return () => {
      cancelAnimation(lightPulse);
      cancelAnimation(orbitRotation);
      cancelAnimation(floatOffset);
      cancelAnimation(mouthPulse);
      cancelAnimation(blinkScale);
    };
  }, [size]);

  const orbitStyle = useAnimatedStyle(() => ({
    opacity: 0.36 + lightPulse.value * 0.45,
    transform: [{ rotate: String(orbitRotation.value) + "deg" }],
  }));

  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatOffset.value }],
  }));

  const eyeStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: blinkScale.value }],
  }));

  const mouthStyle = useAnimatedStyle(() => ({
    opacity: talking ? 0.55 + mouthPulse.value * 0.45 : 0.78,
    transform: [{ scaleX: talking ? 0.6 + mouthPulse.value * 0.58 : 1 }],
  }), [talking]);

  const unit = size;
  const headWidth = unit * 0.53;
  const headHeight = unit * 0.55;

  return (
    <View style={[{ width: unit, height: unit }, styles.container, style]}>
      {showOrbit && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.orbit,
            {
              width: unit * 0.94,
              height: unit * 0.94,
              borderRadius: unit * 0.47,
              borderWidth: Math.max(1, unit * 0.012),
            },
            orbitStyle,
          ]}
        >
          <View style={[styles.orbitGreen, { width: unit * 0.05, height: unit * 0.05, borderRadius: unit * 0.03, top: unit * 0.12, right: unit * 0.16 }]} />
          <View style={[styles.orbitOrange, { width: unit * 0.043, height: unit * 0.043, borderRadius: unit * 0.025, bottom: unit * 0.15, left: unit * 0.13 }]} />
        </Animated.View>
      )}

      <Animated.View pointerEvents="none" style={[styles.character, floatStyle]}>
        <View style={[styles.body, { width: unit * 0.48, height: unit * 0.36, bottom: unit * 0.07, borderRadius: unit * 0.17 }]}>
          <LinearGradient
            colors={["#1A9B65", "#0F6846", "#0A4935"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.bodyFace, { borderRadius: unit * 0.17 }]}
          >
            <View style={[styles.shirtCollar, { width: unit * 0.18, height: unit * 0.07, borderRadius: unit * 0.04 }]} />
            <View style={[styles.shirtMark, { width: unit * 0.09, height: unit * 0.055, borderRadius: unit * 0.02 }]} />
          </LinearGradient>
        </View>

        <View style={[styles.neck, { width: unit * 0.13, height: unit * 0.13, top: unit * 0.48, borderRadius: unit * 0.055 }]} />

        <View
          style={[
            styles.head,
            {
              width: headWidth,
              height: headHeight,
              borderRadius: unit * 0.24,
              top: unit * 0.13,
            },
          ]}
        >
          <View style={[styles.ear, { width: unit * 0.075, height: unit * 0.12, left: -unit * 0.027, top: unit * 0.23 }]} />
          <View style={[styles.ear, { width: unit * 0.075, height: unit * 0.12, right: -unit * 0.027, top: unit * 0.23 }]} />
          <View style={[styles.face, { borderRadius: unit * 0.21 }]}>
            <View style={[styles.hairCap, { height: headHeight * 0.34, borderTopLeftRadius: unit * 0.24, borderTopRightRadius: unit * 0.24 }]} />
            <View style={styles.fringeOne} />
            <View style={styles.fringeTwo} />
            <View style={styles.eyes}>
              <Animated.View style={[styles.eye, eyeStyle]}>
                <View style={styles.pupil} />
                <View style={styles.eyeGlint} />
              </Animated.View>
              <Animated.View style={[styles.eye, eyeStyle]}>
                <View style={styles.pupil} />
                <View style={styles.eyeGlint} />
              </Animated.View>
            </View>
            <View style={styles.nose} />
            <Animated.View style={[styles.smile, mouthStyle]} />
            <View style={styles.cheekLeft} />
            <View style={styles.cheekRight} />
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: "center", justifyContent: "center" },
  character: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
  orbit: {
    position: "absolute",
    borderColor: "rgba(34,197,94,0.16)",
    borderTopColor: "#6EE7B7",
    borderBottomColor: "#FB923C",
    shadowColor: "#16A34A",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.62,
    shadowRadius: 10,
    elevation: 7,
  },
  orbitGreen: { position: "absolute", backgroundColor: "#6EE7B7", shadowColor: "#22C55E", shadowOpacity: 0.9, shadowRadius: 7, elevation: 5 },
  orbitOrange: { position: "absolute", backgroundColor: "#FDBA74", shadowColor: "#F97316", shadowOpacity: 0.9, shadowRadius: 6, elevation: 5 },
  body: { position: "absolute", alignItems: "center", justifyContent: "center", overflow: "hidden", elevation: 5 },
  bodyFace: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center" },
  shirtCollar: { position: "absolute", top: "10%", borderWidth: 2, borderColor: "#F8A052", backgroundColor: "#0D4D36" },
  shirtMark: { position: "absolute", right: "20%", top: "42%", borderWidth: 1, borderColor: "#FDBA74", backgroundColor: "#F47B28" },
  neck: { position: "absolute", backgroundColor: "#C98D68", zIndex: 1 },
  head: { position: "absolute", alignItems: "center", justifyContent: "center", backgroundColor: "#211A18", zIndex: 2, elevation: 7 },
  face: { width: "94%", height: "94%", alignItems: "center", justifyContent: "center", backgroundColor: "#C98D68", overflow: "hidden" },
  ear: { position: "absolute", backgroundColor: "#C98D68", borderRadius: 9, zIndex: -1 },
  hairCap: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: "#211A18" },
  fringeOne: { position: "absolute", top: "14%", left: "16%", width: "34%", height: "20%", borderRadius: 18, backgroundColor: "#38251E", transform: [{ rotate: "-12deg" }] },
  fringeTwo: { position: "absolute", top: "10%", right: "18%", width: "30%", height: "19%", borderRadius: 18, backgroundColor: "#211A18", transform: [{ rotate: "12deg" }] },
  eyes: { width: "64%", flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: "12%" },
  eye: { width: "31%", height: "23%", minHeight: 6, borderRadius: 20, backgroundColor: "#FFFEF9", alignItems: "center", justifyContent: "center" },
  pupil: { width: "48%", height: "72%", borderRadius: 20, backgroundColor: "#3F281C" },
  eyeGlint: { position: "absolute", width: 3, height: 3, borderRadius: 2, backgroundColor: "#FFFFFF", top: "20%", right: "25%" },
  nose: { width: "8%", height: "8%", borderRadius: 10, backgroundColor: "#DDA27E", marginTop: "1%" },
  smile: { width: "22%", height: 4, borderBottomWidth: 2, borderBottomColor: "#75433B", borderRadius: 8, marginTop: "4%" },
  cheekLeft: { position: "absolute", left: "10%", bottom: "25%", width: "14%", height: "7%", borderRadius: 10, backgroundColor: "rgba(233,137,131,0.34)" },
  cheekRight: { position: "absolute", right: "10%", bottom: "25%", width: "14%", height: "7%", borderRadius: 10, backgroundColor: "rgba(233,137,131,0.34)" },
});
