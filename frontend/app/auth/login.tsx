import { LocalizedText as Text, LocalizedTextInput as TextInput } from "@/src/LocalizedText";
import AIAssistant from "../../components/AIAssistant";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Pressable,
  StyleSheet,
  Keyboard,
  Platform,
  ActivityIndicator,
  Dimensions,
  useWindowDimensions,
} from "react-native";
import AnimatedBrandLogo from "@/src/components/AnimatedBrandLogo";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import Animated, {
  FadeInDown,
  ZoomIn,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { useAuth } from "@/src/AuthContext";
import { api } from "@/src/api";
import { RADIUS, SPACING } from "@/src/theme";

const { width } = Dimensions.get("window");

const GOOGLE_CUSTOMER_ONLY_MESSAGE =
  "Google sign-in is only for existing customer accounts. Please enter your KMT Bazaar login details manually.";

export default function Login() {
  const router = useRouter();
  const params = useLocalSearchParams<{ source?: string }>();
  const fromCart = params.source === "cart";
  const { login, requestEmailLoginOtp, verifyEmailLoginOtp, googleLogin, sessionExpired } = useAuth();
  const insets = useSafeAreaInsets();
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const isWideScreen = viewportWidth >= 1180;

  const goToDashboard = (user: any) => {
    if (user?.role === "customer") return router.replace("/(tabs)/home" as any);
    if (user?.role === "vendor" && user?.vendor_type === "service") return router.replace("/service-vendor" as any);
    return router.replace(`/${user?.role}` as any);
  };

  const [loginType, setLoginType] = useState<"email" | "mobile">("email");
  const [identifier, setIdentifier] = useState("");
  const [accountChecked, setAccountChecked] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [password, setPassword] = useState("");
  const [credentialMode, setCredentialMode] = useState<"pin" | "legacy">("pin");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleClientId, setGoogleClientId] = useState("");
  const [googleConfigLoading, setGoogleConfigLoading] = useState(Platform.OS === "web");
  const [googleButtonReady, setGoogleButtonReady] = useState(false);
  const [googleConfigError, setGoogleConfigError] = useState<string | null>(null);
  const googleButtonContainerRef = useRef<any>(null);
  const [emailOtpStep, setEmailOtpStep] = useState(false);
  const [emailOtp, setEmailOtp] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const keyboardShift = useSharedValue(0);

  // Returning from registration must restore the initial login form.
  // This prevents the previous "account not found" state from hiding Continue.
  useFocusEffect(
    useCallback(() => {
      setLoginType("email");
      setIdentifier("");
      setAccountChecked(false);
      setRegistered(false);
      setPassword("");
      setCredentialMode("pin");
      setEmailOtpStep(false);
      setEmailOtp("");
      setShowPassword(false);
      setError(null);
      setLoading(false);
      setOtpLoading(false);
    }, [])
  );

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (event) => {
      const height = event.endCoordinates?.height || 280;
      const shift = Math.min(Math.max(height * 0.42, 95), 150);
      keyboardShift.value = withTiming(-shift, { duration: 220 });
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      keyboardShift.value = withTiming(0, { duration: 180 });
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const keyboardContentStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: keyboardShift.value }],
  }));

  const switchLoginType = (type: "email" | "mobile") => {
    setLoginType(type);
    setIdentifier("");
    setAccountChecked(false);
    setRegistered(false);
    setPassword("");
    setEmailOtpStep(false);
    setEmailOtp("");
    setError(null);
  };

  const onContinue = async () => {
    const value =
      loginType === "email"
        ? identifier.trim().toLowerCase()
        : identifier.replace(/[^0-9]/g, "");

    if (loginType === "email") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        setError("Enter a valid email address");
        return;
      }
    } else if (!/^[0-9]{10}$/.test(value)) {
      setError("Enter a valid 10-digit mobile number");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const result = await api.checkIdentifier(value);
      setAccountChecked(true);
      setRegistered(result.exists);

      if (!result.exists) {
        const param =
          loginType === "email"
            ? `email=${encodeURIComponent(value)}`
            : `phone=${encodeURIComponent(value)}`;

        router.push(`/auth/register?${param}${fromCart ? "&returnTo=cart" : ""}` as any);
      }
    } catch (e: any) {
      setError(e?.message || "Could not check account");
    } finally {
      setLoading(false);
    }
  };

  const finishGoogleLogin = async (credential: string) => {
    if (!credential) {
      setError("Google sign-in did not return an ID token");
      return;
    }

    setGoogleLoading(true);
    setError(null);

    try {
      const result = await googleLogin(credential);
      if (result.signup_required) {
        router.replace({
          pathname: "/auth/register",
          params: {
            email: result.email,
            name: result.name,
            source: "google",
            returnTo: fromCart ? "cart" : undefined,
          },
        } as any);
        return;
      }
      if (!result.user?.role) throw new Error("Google login failed");

      goToDashboard(result.user);
    } catch (e: any) {
      const detail = String(e?.message || "");
      setError(
        /Please use your KMT account login for this account/i.test(detail)
          ? GOOGLE_CUSTOMER_ONLY_MESSAGE
          : detail || "Google sign-in failed"
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const finishGoogleLoginRef = useRef(finishGoogleLogin);

  useEffect(() => {
    finishGoogleLoginRef.current = finishGoogleLogin;
  }, [finishGoogleLogin]);

  useEffect(() => {
    if (Platform.OS !== "web") return;

    let cancelled = false;

    api.googleConfig()
      .then((config) => {
        if (cancelled) return;
        const clientId = String(config?.client_id || "").trim();
        if (config?.configured && clientId) {
          setGoogleClientId(clientId);
          setGoogleConfigError(null);
        } else {
          setGoogleConfigError("Google sign-in is not configured on the KMT Bazaar server.");
        }
      })
      .catch((configError: any) => {
        if (!cancelled) {
          setGoogleConfigError(
            configError?.message || "Could not load Google sign-in settings. Please refresh and try again."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setGoogleConfigLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    // The Google button container is conditionally removed after account lookup.
    // Re-render the embedded button whenever the fresh login form becomes visible again.
    if (Platform.OS !== "web" || !googleClientId || accountChecked) return;

    let cancelled = false;
    let scriptElement: HTMLScriptElement | null = null;
    setGoogleButtonReady(false);

    const initializeGoogle = () => {
      if (cancelled) return;

      const google = (globalThis as any).google;
      const container =
        googleButtonContainerRef.current ||
        document.getElementById("google-signin-container");
      if (!google?.accounts?.id || !container) {
        setGoogleConfigError("Google sign-in could not initialize. Please refresh and try again.");
        return;
      }

      try {
        container.innerHTML = "";
        google.accounts.id.initialize({
          client_id: googleClientId,
          auto_select: false,
          // Use Chrome's browser-mediated account chooser instead of opening a separate tab.
          // Keep automatic selection disabled so the customer explicitly picks an account.
          use_fedcm_for_button: true,
          button_auto_select: false,
          ux_mode: "popup",
          callback: (response: any) => {
            if (response?.error) {
              setGoogleLoading(false);
              setError("Google sign-in was not completed. Please try again.");
              return;
            }
            if (!response?.credential) {
              setGoogleLoading(false);
              setError("Google did not return a sign-in token. Please try again.");
              return;
            }
            void finishGoogleLoginRef.current(response.credential);
          },
        });
        google.accounts.id.renderButton(container, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "pill",
          logo_alignment: "left",
          width: Math.min(
            Math.max(
              Math.floor(container.getBoundingClientRect?.().width || width - 64),
              240
            ),
            360
          ),
        });
        setGoogleButtonReady(true);
        setGoogleConfigError(null);
      } catch {
        setGoogleButtonReady(false);
        setGoogleConfigError(
          "Google sign-in could not initialize. Check the Google OAuth authorized website origins."
        );
      }
    };

    const handleScriptError = () => {
      if (!cancelled) {
        setGoogleButtonReady(false);
        setGoogleConfigError("Google sign-in could not load. Check your connection and try again.");
      }
    };

    if ((globalThis as any).google?.accounts?.id) {
      initializeGoogle();
    } else {
      const existing = document.getElementById("google-gsi-script") as HTMLScriptElement | null;
      if (existing) {
        scriptElement = existing;
        existing.addEventListener("load", initializeGoogle);
        existing.addEventListener("error", handleScriptError);
      } else {
        const script = document.createElement("script");
        script.id = "google-gsi-script";
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        script.addEventListener("load", initializeGoogle, { once: true });
        script.addEventListener("error", handleScriptError, { once: true });
        scriptElement = script;
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      scriptElement?.removeEventListener("load", initializeGoogle);
      scriptElement?.removeEventListener("error", handleScriptError);
    };
  }, [googleClientId, accountChecked]);

  const onGoogleLogin = () => {
    setError("Google sign-in is currently available on the KMT Bazaar website. Native Android/iOS sign-in needs separate platform client IDs.");
  };

  const onLogin = async () => {
    if (credentialMode === "pin" && !/^[0-9]{6}$/.test(password)) {
      setError("Please enter your 6-digit login PIN");
      return;
    }
    if (credentialMode === "legacy" && !password) {
      setError("Please enter your existing password");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const value =
        loginType === "email"
          ? identifier.trim().toLowerCase()
          : identifier.replace(/[^0-9]/g, "");

      if (loginType === "email") {
        await requestEmailLoginOtp(value, password);
        setEmailOtpStep(true);
        setError(null);
        return;
      }

      const user = await login(value, password);

      if (!user || !user.role) {
        throw new Error("Login failed, no user role returned");
      }

      goToDashboard(user);
    } catch (e: any) {
      setError(e?.message || "Login failed");
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setLoading(false);
    }
  };

  const onResendEmailOtp = async () => {
    if (!password) {
      setError("Please enter your password again");
      setEmailOtpStep(false);
      setEmailOtp("");
      return;
    }

    setError(null);
    setOtpLoading(true);

    try {
      await requestEmailLoginOtp(identifier.trim().toLowerCase(), password);
      setEmailOtp("");
      setError(null);
    } catch (e: any) {
      setError(e?.message || "Unable to resend OTP");
    } finally {
      setOtpLoading(false);
    }
  };

  const onVerifyEmailOtp = async () => {
    if (!/^\d{6}$/.test(emailOtp)) {
      setError("Enter the 6-digit OTP sent to your email");
      return;
    }

    setError(null);
    setOtpLoading(true);

    try {
      const user = await verifyEmailLoginOtp(identifier.trim().toLowerCase(), emailOtp);
      if (!user?.role) throw new Error("Login verification failed");
      goToDashboard(user);
    } catch (e: any) {
      setError(e?.message || "Invalid or expired OTP");
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <SafeAreaView
      style={[s.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}
      edges={[]}
      testID="login-screen"
    >
      <LinearGradient
        colors={["#050B14", "#0A1224", "#000000"]}
        style={s.headerBg}
      />

      <Animated.ScrollView
        style={[s.loginScroll, keyboardContentStyle]}
        contentContainerStyle={[s.loginContent, isWideScreen && s.loginContentWide]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[s.topContent, isWideScreen && s.topContentWide]}>
          <Animated.View
            entering={ZoomIn.duration(700).springify()}
            style={[s.topLogoContainer, isWideScreen && s.topLogoContainerWide]}
          >
            <AnimatedBrandLogo
              size={isWideScreen ? Math.min(380, Math.max(280, viewportHeight * 0.44)) : 260}
              intensity="hero"
              testID="login-animated-brand-logo"
            />
          </Animated.View>
        </View>

        <View style={[s.rightColumn, isWideScreen && s.rightColumnWide]}>
        <View
          style={[s.stationSketch, isWideScreen && s.stationSketchWide]}
          testID="login-vidyasagar-station-sketch"
          accessibilityLabel="Warm white neon vector sketch of the real Karmatar Vidyasagar Railway Station entrance arch, ramp and stairs"
        >
          <View style={s.stationCanopyLeft} />
          <View style={s.stationCanopyRight} />
          <View style={s.stationWingLeft}>
            <View style={s.stationWingPost} />
            <View style={[s.stationWingPost, s.stationWingPostMid]} />
          </View>
          <View style={s.stationWingRight}>
            <View style={s.stationWingPost} />
            <View style={[s.stationWingPost, s.stationWingPostMid]} />
          </View>
          <View style={s.stationEntranceGate}>
            <View style={s.stationArchOuter} />
            <View style={s.stationArchInner} />
            <View style={s.stationGateSign}>
              <Text numberOfLines={1} style={s.stationGateLabel}>
                VIDYA SAGAR RAILWAY STATION
              </Text>
            </View>
            <View style={s.stationGateOpening}>
              <View style={s.stationPlatformGlow} />
              <View style={s.stationStepTop} />
              <View style={s.stationStepMiddle} />
              <View style={s.stationStepBottom} />
            </View>
            <View style={s.stationGatePillarLeft} />
            <View style={s.stationGatePillarRight} />
          </View>
          <View style={s.stationRampRailLeft} />
          <View style={s.stationRampRailRight} />
          <View style={s.stationGroundLine} />
        </View>
        <View style={[s.cardWrapper, isWideScreen && s.cardWrapperWide]}>
          <View style={s.cardAssistant} testID="login-card-assistant">
            <AIAssistant compact />
          </View>
          <View style={s.card}>
            <LinearGradient
              colors={["#00B4D8", "#FF6E00"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={s.cardTopBorder}
            />

            {sessionExpired && (
              <View style={s.sessionExpiredBanner} accessibilityRole="alert" testID="session-expired-notice">
                <MaterialCommunityIcons name="alert-circle-outline" size={18} color="#9A3412" />
                <Text style={s.sessionExpiredText}>Session expired. Please log in again.</Text>
              </View>
            )}

            <Animated.Text
              entering={FadeInDown.delay(280).springify()}
              style={s.loginWelcome}
              testID="login-signup-heading"
            >
              Login or Sign up
            </Animated.Text>
            <View style={s.tabsRow}>
              <Pressable
                testID="login-type-email"
                onPress={() => switchLoginType("email")}
                style={[s.tab, loginType === "email" && s.tabActive]}
              >
                <MaterialCommunityIcons
                  name="email-outline"
                  size={18}
                  color={loginType === "email" ? "#FF6E00" : "#64748B"}
                />
                <Text style={[s.tabText, loginType === "email" && s.tabTextActive]}>
                  Email
                </Text>
              </Pressable>

              <Pressable
                testID="login-type-mobile"
                onPress={() => switchLoginType("mobile")}
                style={[s.tab, loginType === "mobile" && s.tabActive]}
              >
                <MaterialCommunityIcons
                  name="cellphone"
                  size={18}
                  color={loginType === "mobile" ? "#FF6E00" : "#64748B"}
                />
                <Text style={[s.tabText, loginType === "mobile" && s.tabTextActive]}>
                  Mobile
                </Text>
              </Pressable>
            </View>

            <Field
              icon={loginType === "email" ? "email-outline" : "cellphone"}
              placeholder={
                loginType === "email" ? "Email address" : "10-digit mobile number"
              }
              value={identifier}
              onChangeText={(value: string) => {
                setIdentifier(
                  loginType === "mobile"
                    ? value.replace(/[^0-9]/g, "").slice(0, 10)
                    : value
                );
                setAccountChecked(false);
                setRegistered(false);
                setPassword("");
                setError(null);
              }}
              keyboardType={loginType === "email" ? "email-address" : "phone-pad"}
              maxLength={loginType === "mobile" ? 10 : undefined}
              testID="login-identifier-input"
            />

            {!accountChecked ? (
              <Pressable
                testID="login-continue-button"
                onPress={onContinue}
                disabled={loading}
                style={[s.cta, loading && { opacity: 0.7 }]}
              >
                <LinearGradient
                  colors={["#FF6E00", "#E05E00"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={s.ctaGrad}
                >
                  {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.ctaText}>Continue</Text>}
                </LinearGradient>
              </Pressable>
            ) : registered ? (
              <>
                {!emailOtpStep ? (
                  <>
                    <View style={s.tabsRow}>
                      <Pressable
                        testID="login-credential-pin"
                        onPress={() => { setCredentialMode("pin"); setPassword(""); setError(null); }}
                        style={[s.tab, credentialMode === "pin" && s.tabActive]}
                      >
                        <MaterialCommunityIcons name="dialpad" size={18} color={credentialMode === "pin" ? "#FF6E00" : "#64748B"} />
                        <Text style={[s.tabText, credentialMode === "pin" && s.tabTextActive]}>6-digit PIN</Text>
                      </Pressable>
                      <Pressable
                        testID="login-credential-existing-password"
                        onPress={() => { setCredentialMode("legacy"); setPassword(""); setError(null); }}
                        style={[s.tab, credentialMode === "legacy" && s.tabActive]}
                      >
                        <MaterialCommunityIcons name="lock-outline" size={18} color={credentialMode === "legacy" ? "#FF6E00" : "#64748B"} />
                        <Text style={[s.tabText, credentialMode === "legacy" && s.tabTextActive]}>Existing password</Text>
                      </Pressable>
                    </View>
                    <View style={s.fieldWrap}>
                      <MaterialCommunityIcons name="lock-outline" size={22} color="#64748B" />
                      <TextInput
                        testID="login-password-input"
                        placeholder={credentialMode === "pin" ? "6-digit login PIN" : "Existing password"}
                        value={password}
                        onChangeText={(value) => setPassword(credentialMode === "pin" ? value.replace(/[^0-9]/g, "").slice(0, 6) : value)}
                        keyboardType={credentialMode === "pin" ? "number-pad" : "default"}
                        maxLength={credentialMode === "pin" ? 6 : undefined}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        placeholderTextColor="#94A3B8"
                        style={s.input}
                      />
                      <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={10}>
                        <MaterialCommunityIcons
                          name={showPassword ? "eye-off-outline" : "eye-outline"}
                          size={22}
                          color="#64748B"
                        />
                      </Pressable>
                    </View>

                    {error && <Text style={s.err} testID="login-error">{error}</Text>}

                    <Pressable
                      testID="login-submit-button"
                      onPress={onLogin}
                      disabled={loading}
                      style={({ pressed }) => [
                        s.cta,
                        pressed && { opacity: 0.85 },
                        loading && { opacity: 0.7 },
                      ]}
                    >
                      <LinearGradient
                        colors={["#FF6E00", "#E05E00"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={s.ctaGrad}
                      >
                        {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.ctaText}>Send Login OTP</Text>}
                      </LinearGradient>
                    </Pressable>

                    <Pressable
                      onPress={() => router.push(`/auth/forgot-password?email=${encodeURIComponent(identifier.trim().toLowerCase())}` as any)}
                      testID="forgot-password"
                    >
                      <Text style={s.forgotPassword}>Forgot PIN / Password?</Text>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <Text style={s.otpTitle}>Enter 6-digit OTP</Text>
                    <Text style={s.otpSub}>Code sent to {identifier.trim().toLowerCase()}</Text>
                    <View style={s.otpInputRow}>
                      <View style={[s.fieldWrap, s.otpFieldWrap]}>
                        <MaterialCommunityIcons name="shield-key-outline" size={20} color="#64748B" />
                        <TextInput
                          testID="login-email-otp-input"
                          placeholder="6-digit OTP"
                          value={emailOtp}
                          onChangeText={(value) => setEmailOtp(value.replace(/[^0-9]/g, "").slice(0, 6))}
                          keyboardType="number-pad"
                          autoComplete="one-time-code"
                          textContentType="oneTimeCode"
                          maxLength={6}
                          style={s.input}
                        />
                      </View>
                    </View>
                    <View style={s.otpResendRow}>
                      <Pressable
                        onPress={onResendEmailOtp}
                        disabled={otpLoading}
                        testID="login-resend-otp"
                        hitSlop={8}
                      >
                        <Text style={s.otpResendText}>{otpLoading ? "Please wait…" : "Resend OTP"}</Text>
                      </Pressable>
                    </View>
                    {error && <Text style={s.err} testID="login-error">{error}</Text>}
                    <Pressable
                      testID="login-verify-otp-button"
                      onPress={onVerifyEmailOtp}
                      disabled={otpLoading}
                      style={[s.cta, s.otpCta, otpLoading && { opacity: 0.7 }]}
                    >
                      <LinearGradient
                        colors={["#FF6E00", "#E05E00"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={[s.ctaGrad, s.otpCtaGrad]}
                      >
                        {otpLoading ? <ActivityIndicator color="#fff" /> : <Text style={s.ctaText}>Verify & Login</Text>}
                      </LinearGradient>
                    </Pressable>
                    <Pressable onPress={() => { setEmailOtpStep(false); setEmailOtp(""); setError(null); }}>
                      <Text style={s.otpBackText}>Back to password</Text>
                    </Pressable>
                  </>
                )}
              </>
            ) : null}

            {accountChecked && !registered && (
              <Text style={s.alt}>
                Account not found. Opening sign up...
              </Text>
            )}

            {!accountChecked && (
              <>
                <Text style={s.alt}>
                  Login with your registered email or mobile number.
                </Text>

                <View style={s.googleDivider}>
                <View style={s.googleLine} />
                <Text style={s.googleOr}>OR</Text>
                <View style={s.googleLine} />
              </View>

{Platform.OS === "web" ? (
                <>
                  <View
                    ref={googleButtonContainerRef}
                    nativeID="google-signin-container"
                    testID="google-login-button"
                    style={s.googleButtonContainer}
                  />
                  {(googleConfigLoading || (googleClientId && !googleButtonReady && !googleConfigError)) && (
                    <View style={s.googleLoadingRow}>
                      <ActivityIndicator size="small" color="#4285F4" />
                      <Text style={s.googleLoadingText}>Loading Google sign-in…</Text>
                    </View>
                  )}
                  {!googleConfigLoading && !googleClientId && (
                    <Text style={s.googleUnavailable} testID="google-login-unavailable">
                      Google sign-in is temporarily unavailable.
                    </Text>
                  )}
                </>
              ) : (
                <Pressable
                  testID="google-login-button"
                  onPress={onGoogleLogin}
                  disabled={googleLoading}
                  style={[s.googleButton, googleLoading && { opacity: 0.7 }]}
                >
                  <MaterialCommunityIcons name="google" size={20} color="#4285F4" />
                  <Text style={s.googleText}>{googleLoading ? "Connecting..." : "Continue with Google"}</Text>
                </Pressable>
              )}
              {googleConfigError && <Text style={s.err} testID="google-login-error">{googleConfigError}</Text>}
              {error && <Text style={s.err} testID="login-error">{error}</Text>}
              </>
            )}
          </View>

          <View style={s.skyBlueBanner}>
            <LinearGradient
              colors={["transparent", "#00B4D8", "transparent"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={s.skyBlueLine}
            />
          </View>
        </View>
        </View>
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

function Field({ icon, secure, testID, ...rest }: any) {
  return (
    <View style={s.fieldWrap}>
      {icon ? <MaterialCommunityIcons name={icon} size={22} color="#64748B" /> : null}
      <TextInput
        {...rest}
        testID={testID}
        secureTextEntry={secure}
        autoCapitalize="none"
        placeholderTextColor="#94A3B8"
        style={s.input}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#050B14" },
  headerBg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  loginScroll: { flex: 1 },

  loginContent: {
    flexGrow: 1,
    zIndex: 2,
    paddingTop: 0,
    paddingBottom: 16,
    alignItems: "center",
  },
  loginContentWide: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingVertical: 12,
    gap: 18,
  },

  topContent: {
    width: "100%",
    alignItems: "center",
    paddingTop: 0,
    paddingBottom: 0,
    zIndex: 2,
  },
  topContentWide: {
    flex: 1,
    minWidth: 280,
    minHeight: 420,
    justifyContent: "center",
  },

  topLogoContainer: {
    width: 280,
    height: 280,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 0,
  },
  topLogoContainerWide: {
    width: 420,
    height: 420,
  },

  stationSketch: {
    position: "relative",
    alignSelf: "stretch",
    height: 42,
    marginHorizontal: SPACING.lg,
    marginBottom: 2,
    overflow: "visible",
  },
  stationSketchWide: {
    marginHorizontal: 0,
  },
  stationCanopyLeft: {
    position: "absolute",
    left: 7,
    top: 12,
    width: "24%",
    height: 1,
    backgroundColor: "#FFF7E7",
    opacity: 0.82,
    transform: [{ rotate: "-5deg" }],
    shadowColor: "#FFF0CE",
    shadowOpacity: 1,
    shadowRadius: 5,
  },
  stationCanopyRight: {
    position: "absolute",
    right: 7,
    top: 13,
    width: "22%",
    height: 1,
    backgroundColor: "#FFF7E7",
    opacity: 0.82,
    transform: [{ rotate: "4deg" }],
    shadowColor: "#FFF0CE",
    shadowOpacity: 1,
    shadowRadius: 5,
  },
  stationWingLeft: {
    position: "absolute",
    left: 5,
    bottom: 5,
    width: "26%",
    height: 10,
    borderTopWidth: 1,
    borderColor: "#E8C58E",
    opacity: 0.88,
  },
  stationWingRight: {
    position: "absolute",
    right: 5,
    bottom: 5,
    width: "24%",
    height: 10,
    borderTopWidth: 1,
    borderColor: "#E8C58E",
    opacity: 0.88,
  },
  stationWingPost: {
    position: "absolute",
    left: "22%",
    top: 0,
    width: 1,
    height: 9,
    backgroundColor: "#FFF5DF",
    shadowColor: "#FFF0D2",
    shadowOpacity: 0.9,
    shadowRadius: 4,
  },
  stationWingPostMid: {
    left: "76%",
    height: 7,
  },
  stationEntranceGate: {
    position: "absolute",
    alignSelf: "center",
    bottom: 1,
    width: 146,
    height: 40,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  stationArchOuter: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderTopLeftRadius: 74,
    borderTopRightRadius: 74,
    borderColor: "#FFFEF4",
    shadowColor: "#FFF0CE",
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 5,
  },
  stationArchInner: {
    position: "absolute",
    left: 6,
    right: 6,
    top: 5,
    bottom: 0,
    borderTopWidth: 1.2,
    borderLeftWidth: 1.2,
    borderRightWidth: 1.2,
    borderTopLeftRadius: 67,
    borderTopRightRadius: 67,
    borderColor: "#EBCB98",
    shadowColor: "#F8DDB1",
    shadowOpacity: 0.85,
    shadowRadius: 5,
  },
  stationGateSign: {
    position: "absolute",
    top: 6,
    width: 92,
    height: 7,
    alignItems: "center",
    justifyContent: "center",
    borderTopWidth: 0.6,
    borderBottomWidth: 0.6,
    borderColor: "rgba(255,242,216,0.8)",
    backgroundColor: "rgba(255,246,228,0.08)",
  },
  stationGateLabel: {
    color: "#FFFEF6",
    fontSize: 4.8,
    lineHeight: 5.4,
    fontWeight: "800",
    letterSpacing: 0.36,
    textAlign: "center",
    textShadowColor: "#FFF0CE",
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  stationGateOpening: {
    position: "absolute",
    bottom: 0,
    left: 43,
    width: 60,
    height: 18,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  stationPlatformGlow: {
    position: "absolute",
    top: 1,
    width: 42,
    height: 1,
    backgroundColor: "#FFF8E8",
    opacity: 0.8,
    shadowColor: "#FFF1D4",
    shadowOpacity: 1,
    shadowRadius: 4,
  },
  stationStepTop: {
    width: 34,
    height: 1,
    marginBottom: 2,
    backgroundColor: "#FFF7E8",
    shadowColor: "#FFF0D2",
    shadowOpacity: 1,
    shadowRadius: 3,
  },
  stationStepMiddle: {
    width: 43,
    height: 1,
    marginBottom: 2,
    backgroundColor: "#EBCB98",
  },
  stationStepBottom: {
    width: 53,
    height: 1,
    marginBottom: 1,
    backgroundColor: "#FFF7E8",
  },
  stationGatePillarLeft: {
    position: "absolute",
    left: 3,
    bottom: 0,
    width: 2,
    height: 12,
    backgroundColor: "#FFF8EA",
    shadowColor: "#FFF0CE",
    shadowOpacity: 1,
    shadowRadius: 4,
  },
  stationGatePillarRight: {
    position: "absolute",
    right: 3,
    bottom: 0,
    width: 2,
    height: 12,
    backgroundColor: "#FFF8EA",
    shadowColor: "#FFF0CE",
    shadowOpacity: 1,
    shadowRadius: 4,
  },
  stationRampRailLeft: {
    position: "absolute",
    left: "29%",
    bottom: 10,
    width: "18%",
    height: 1,
    backgroundColor: "#FFF7E7",
    opacity: 0.9,
    transform: [{ rotate: "-9deg" }],
    shadowColor: "#FFF0CE",
    shadowOpacity: 0.9,
    shadowRadius: 4,
  },
  stationRampRailRight: {
    position: "absolute",
    right: "29%",
    bottom: 10,
    width: "18%",
    height: 1,
    backgroundColor: "#FFF7E7",
    opacity: 0.9,
    transform: [{ rotate: "9deg" }],
    shadowColor: "#FFF0CE",
    shadowOpacity: 0.9,
    shadowRadius: 4,
  },
  stationGroundLine: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 2,
    height: 1,
    backgroundColor: "rgba(255,248,230,0.72)",
    shadowColor: "#FFF0CE",
    shadowOpacity: 0.9,
    shadowRadius: 4,
  },

  rightColumn: {
    width: "100%",
    alignItems: "center",
  },
  rightColumnWide: {
    width: 420,
    maxWidth: 420,
    flexShrink: 0,
    alignItems: "stretch",
    justifyContent: "flex-start",
    paddingTop: 10,
    paddingRight: 8,
  },
  cardWrapper: {
    position: "relative",
    zIndex: 4,
    overflow: "visible",
    width: "100%",
    alignSelf: "stretch",
    paddingHorizontal: SPACING.lg,
    paddingTop: 0,
    paddingBottom: 8,
  },
  cardWrapperWide: {
    paddingHorizontal: 0,
    paddingTop: 0,
  },
  cardAssistant: {
    position: "absolute",
    top: -94,
    right: 0,
    width: 132,
    height: 138,
    zIndex: 40,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },


  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 18,
    paddingBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
    overflow: "hidden",
    position: "relative",
  },

  cardTopBorder: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 5,
  },

  sessionExpiredBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FDBA74",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: SPACING.md,
  },
  sessionExpiredText: {
    flex: 1,
    color: "#9A3412",
    fontSize: 13,
    fontWeight: "700",
  },

  tabsRow: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    borderRadius: RADIUS.pill,
    padding: 4,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },

  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },

  tabActive: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },

  tabText: {
    color: "#64748B",
    fontWeight: "700",
    fontSize: 13,
  },

  tabTextActive: {
    color: "#FF6E00",
    fontWeight: "800",
  },

  fieldWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F8FAFC",
    borderRadius: RADIUS.lg,
    paddingHorizontal: 16,
    marginBottom: SPACING.md,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
  },

  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 15,
    color: "#0F172A",
    fontWeight: "500",
  },

  cta: {
    marginTop: SPACING.xs,
    borderRadius: RADIUS.pill,
    overflow: "hidden",
    shadowColor: "#FF6E00",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 5,
  },

  ctaGrad: {
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
  },

  ctaText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
  },

  googleDivider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: SPACING.sm,
  },

  googleLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E2E8F0",
  },

  googleOr: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "800",
  },

  googleButtonContainer: {
    marginTop: SPACING.md,
    width: "100%",
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  googleLoadingRow: {
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },

  googleLoadingText: {
    color: "#64748B",
    fontSize: 12,
    fontWeight: "600",
  },

  googleUnavailable: {
    color: "#B45309",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 8,
  },

  googleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: SPACING.md,
    paddingVertical: 13,
    borderRadius: RADIUS.pill,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
  },

  googleText: {
    color: "#334155",
    fontSize: 14,
    fontWeight: "800",
  },

  alt: {
    textAlign: "center",
    marginTop: SPACING.sm,
    color: "#64748B",
    fontSize: 13,
    lineHeight: 18,
  },

  otpTitle: { textAlign: "center", fontSize: 16, fontWeight: "800", color: "#0F172A", marginBottom: 3 },
  otpSub: { textAlign: "center", color: "#64748B", fontSize: 10, lineHeight: 14, marginBottom: 6 },
  otpInputRow: { width: "100%" },
  otpFieldWrap: { marginBottom: 0, paddingHorizontal: 12, minHeight: 46 },
  otpResendRow: { width: "100%", alignItems: "flex-end", marginTop: -2, marginBottom: 4 },
  otpResendText: { color: "#0284C7", fontSize: 11, fontWeight: "800" },
  otpCta: { marginTop: 2 },
  otpCtaGrad: { paddingVertical: 11 },
  otpBackText: { textAlign: "center", marginTop: 6, color: "#0284C7", fontSize: 11, fontWeight: "800" },

  forgotPassword: {
    textAlign: "center",
    marginTop: 10,
    color: "#0284C7",
    fontSize: 13,
    fontWeight: "800",
  },

  err: {
    color: "#EF4444",
    marginTop: 4,
    marginBottom: 12,
    fontSize: 13,
    fontWeight: "600",
    marginLeft: 4,
  },

  skyBlueBanner: {
    width: "100%",
    height: 2,
    marginTop: SPACING.sm,
    alignItems: "center",
  },

  skyBlueLine: {
    width: "80%",
    height: "100%",
    shadowColor: "#00B4D8",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 10,
  },

  logoGlowContainer: {
    padding: 4,
    borderRadius: 60,
    shadowColor: "#00B4D8",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },

  logo: {
    width: 56,
    height: 56,
  },

  loginWelcome: {
    color: "#00B4D8",
    marginTop: 0,
    marginBottom: SPACING.md,
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: 0.35,
  },
});