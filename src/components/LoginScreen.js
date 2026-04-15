import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Pressable,
  StatusBar,
} from "react-native";
import { useSignIn, useSignUp, useSSO } from "@clerk/clerk-expo";
import { useSelector } from "react-redux";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { Colors } from "../constants/colors";

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const [mode, setMode] = useState("login");
  const [step, setStep] = useState("form"); // 'form' | 'verify'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [focusedField, setFocusedField] = useState(null);

  const isDark = useSelector((s) => s.ui.isDarkMode);
  const C = isDark ? Colors.dark : Colors.light;

  const { signIn, setActive: setSignInActive } = useSignIn();
  const { signUp, setActive: setSignUpActive } = useSignUp();
  const { startSSOFlow } = useSSO();

  const handleEmailAuth = async () => {
    if (!email.trim() || !password.trim()) return;
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        const result = await signIn.create({
          identifier: email.trim(),
          password,
        });
        await setSignInActive({ session: result.createdSessionId });
      } else {
        const result = await signUp.create({
          emailAddress: email.trim(),
          password,
          firstName: name.trim().split(" ")[0] || "",
          lastName: name.trim().split(" ").slice(1).join(" ") || "",
        });
        if (result.status === "missing_requirements") {
          await signUp.prepareEmailAddressVerification({
            strategy: "email_code",
          });
          setStep("verify");
        } else {
          await setSignUpActive({ session: result.createdSessionId });
        }
      }
    } catch (e) {
      setError(
        e.errors?.[0]?.longMessage || e.message || "Something went wrong",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    const code = verifyCode.trim();
    if (!code) return;
    setError("");
    setLoading(true);
    try {
      const result = await signUp.attemptEmailAddressVerification({ code });
      if (result.status === "complete") {
        await setSignUpActive({ session: result.createdSessionId });
      } else {
        setError("Verification incomplete. Please try again.");
      }
    } catch (e) {
      setError(
        e.errors?.[0]?.longMessage ||
          e.message ||
          "Invalid code. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setError("");
      setLoading(true);
      const redirectUrl = Linking.createURL("/");
      const result = await startSSOFlow({
        strategy: "oauth_google",
        redirectUrl,
      });
      const activate = result.setActive ?? setSignInActive;
      if (result.createdSessionId) {
        await activate({ session: result.createdSessionId });
      } else if (result.signIn?.status === "complete") {
        await activate({ session: result.signIn.createdSessionId });
      } else if (result.signUp?.status === "complete") {
        await activate({ session: result.signUp.createdSessionId });
      } else if (result.signUp?.status === "missing_requirements") {
        try {
          const updated = await result.signUp.update({});
          if (updated.status === "complete" && updated.createdSessionId) {
            await activate({ session: updated.createdSessionId });
            return;
          }
        } catch (_) {}
        const missing =
          result.signUp.missingFields?.join(", ") || "unknown fields";
        setError(
          `Sign-up incomplete. Missing: ${missing}. Check Clerk dashboard settings.`,
        );
      }
    } catch (e) {
      setError(
        e.errors?.[0]?.longMessage || e.message || "Google sign-in failed",
      );
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = (field) => [
    s.input,
    {
      borderColor: focusedField === field ? C.borderFocus : C.border,
      backgroundColor: focusedField === field ? C.surface : C.surfaceAlt,
      color: C.foreground,
    },
    focusedField === field && s.inputFocused,
  ];

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: C.background }]}>
      <StatusBar
        barStyle={isDark ? "light-content" : "dark-content"}
        backgroundColor={C.background}
      />
      <KeyboardAvoidingView
        style={s.kav}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Brand */}
          <View style={s.brand}>
            <View style={[s.logoOuter, { backgroundColor: C.primaryLight }]}>
              <View style={[s.logoInner, { backgroundColor: C.primary }]}>
                <Feather name="check" size={28} color="#fff" />
              </View>
            </View>
            <Text style={[s.appName, { color: C.foreground }]}>ClearPath</Text>
            <Text style={[s.tagline, { color: C.foregroundMuted }]}>
              Organize your day, beautifully.
            </Text>
          </View>

          {/* ── Email verification step ── */}
          {step === "verify" && (
            <View
              style={[
                s.card,
                {
                  backgroundColor: C.surface,
                  borderColor: C.border,
                  shadowColor: C.foreground,
                },
              ]}
            >
              <View
                style={[s.verifyIconWrap, { backgroundColor: C.primaryLight }]}
              >
                <Feather name="mail" size={26} color={C.primary} />
              </View>
              <Text style={[s.verifyTitle, { color: C.foreground }]}>
                Check your email
              </Text>
              <Text style={[s.verifySubtitle, { color: C.foregroundMuted }]}>
                {"We sent a 6-digit code to\n"}
                <Text style={{ fontWeight: "700", color: C.foreground }}>
                  {email}
                </Text>
              </Text>

              {!!error && (
                <View
                  style={[
                    s.errorBox,
                    {
                      backgroundColor: C.dangerLight,
                      borderColor: C.danger + "55",
                    },
                  ]}
                >
                  <Feather name="alert-circle" size={14} color={C.danger} />
                  <Text style={[s.errorText, { color: C.danger }]}>
                    {error}
                  </Text>
                </View>
              )}

              <View style={s.fieldWrap}>
                <Text style={[s.label, { color: C.foregroundMuted }]}>
                  Verification code
                </Text>
                <TextInput
                  style={[
                    s.input,
                    s.codeInput,
                    {
                      borderColor:
                        focusedField === "code" ? C.borderFocus : C.border,
                      backgroundColor:
                        focusedField === "code" ? C.surface : C.surfaceAlt,
                      color: C.foreground,
                    },
                    focusedField === "code" && s.inputFocused,
                  ]}
                  placeholder="000000"
                  placeholderTextColor={C.foregroundSubtle}
                  value={verifyCode}
                  onChangeText={(v) =>
                    setVerifyCode(v.replace(/[^0-9]/g, "").slice(0, 6))
                  }
                  keyboardType="number-pad"
                  autoFocus
                  onFocus={() => setFocusedField("code")}
                  onBlur={() => setFocusedField(null)}
                />
              </View>

              <TouchableOpacity
                style={[
                  s.primaryBtn,
                  { backgroundColor: C.primary, shadowColor: C.primary },
                  (loading || verifyCode.length < 6) && s.btnDisabled,
                ]}
                onPress={handleVerify}
                disabled={loading || verifyCode.length < 6}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <View style={s.btnRow}>
                    <Text style={s.primaryBtnText}>Verify email</Text>
                    <Feather name="arrow-right" size={16} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={s.backBtn}
                onPress={() => {
                  setStep("form");
                  setVerifyCode("");
                  setError("");
                }}
                activeOpacity={0.7}
              >
                <Feather
                  name="arrow-left"
                  size={14}
                  color={C.foregroundMuted}
                />
                <Text style={[s.backBtnText, { color: C.foregroundMuted }]}>
                  Back to sign up
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── Auth form ── */}
          {step === "form" && (
            <>
              {/* Tab switcher */}
              <View style={[s.tabRow, { backgroundColor: C.surfaceAlt }]}>
                {["login", "signup"].map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[
                      s.tab,
                      mode === m && [
                        s.tabActive,
                        {
                          backgroundColor: C.surface,
                          shadowColor: C.foreground,
                        },
                      ],
                    ]}
                    onPress={() => {
                      setError("");
                      setMode(m);
                    }}
                  >
                    <Text
                      style={[
                        s.tabText,
                        { color: C.foregroundMuted },
                        mode === m && [
                          s.tabTextActive,
                          { color: C.foreground },
                        ],
                      ]}
                    >
                      {m === "login" ? "Sign in" : "Create account"}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View
                style={[
                  s.card,
                  {
                    backgroundColor: C.surface,
                    borderColor: C.border,
                    shadowColor: C.foreground,
                  },
                ]}
              >
                {!!error && (
                  <View
                    style={[
                      s.errorBox,
                      {
                        backgroundColor: C.dangerLight,
                        borderColor: C.danger + "55",
                      },
                    ]}
                  >
                    <Feather name="alert-circle" size={14} color={C.danger} />
                    <Text style={[s.errorText, { color: C.danger }]}>
                      {error}
                    </Text>
                  </View>
                )}

                {mode === "signup" && (
                  <View style={s.fieldWrap}>
                    <Text style={[s.label, { color: C.foregroundMuted }]}>
                      Full name
                    </Text>
                    <TextInput
                      style={inputStyle("name")}
                      placeholder="John Doe"
                      placeholderTextColor={C.foregroundSubtle}
                      value={name}
                      onChangeText={setName}
                      autoCapitalize="words"
                      onFocus={() => setFocusedField("name")}
                      onBlur={() => setFocusedField(null)}
                    />
                  </View>
                )}

                <View style={s.fieldWrap}>
                  <Text style={[s.label, { color: C.foregroundMuted }]}>
                    Email address
                  </Text>
                  <TextInput
                    style={inputStyle("email")}
                    placeholder="you@example.com"
                    placeholderTextColor={C.foregroundSubtle}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    onFocus={() => setFocusedField("email")}
                    onBlur={() => setFocusedField(null)}
                  />
                </View>

                <View style={s.fieldWrap}>
                  <Text style={[s.label, { color: C.foregroundMuted }]}>
                    Password
                  </Text>
                  <View style={s.pwWrap}>
                    <TextInput
                      style={[inputStyle("password"), s.pwInput]}
                      placeholder="••••••••"
                      placeholderTextColor={C.foregroundSubtle}
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPw}
                      autoCapitalize="none"
                      onFocus={() => setFocusedField("password")}
                      onBlur={() => setFocusedField(null)}
                    />
                    <Pressable
                      style={s.eyeBtn}
                      onPress={() => setShowPw(!showPw)}
                      hitSlop={8}
                    >
                      <Feather
                        name={showPw ? "eye-off" : "eye"}
                        size={17}
                        color={C.foregroundMuted}
                      />
                    </Pressable>
                  </View>
                </View>

                <TouchableOpacity
                  style={[
                    s.primaryBtn,
                    { backgroundColor: C.primary, shadowColor: C.primary },
                    loading && s.btnDisabled,
                  ]}
                  onPress={handleEmailAuth}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <View style={s.btnRow}>
                      <Text style={s.primaryBtnText}>
                        {mode === "login" ? "Sign in" : "Create account"}
                      </Text>
                      <Feather name="arrow-right" size={16} color="#fff" />
                    </View>
                  )}
                </TouchableOpacity>

                <View style={s.divider}>
                  <View style={[s.divLine, { backgroundColor: C.border }]} />
                  <Text style={[s.divText, { color: C.foregroundSubtle }]}>
                    or continue with
                  </Text>
                  <View style={[s.divLine, { backgroundColor: C.border }]} />
                </View>

                <TouchableOpacity
                  style={[
                    s.googleBtn,
                    { borderColor: C.border, backgroundColor: C.surface },
                    loading && s.btnDisabled,
                  ]}
                  onPress={handleGoogleSignIn}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  <View
                    style={[
                      s.googleIconWrap,
                      { backgroundColor: C.surfaceAlt },
                    ]}
                  >
                    <Text style={s.googleG}>G</Text>
                  </View>
                  <Text style={[s.googleText, { color: C.foreground }]}>
                    Google
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={s.switchRow}>
                <Text style={[s.switchText, { color: C.foregroundMuted }]}>
                  {mode === "login"
                    ? "Don't have an account?"
                    : "Already have an account?"}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setError("");
                    setMode(mode === "login" ? "signup" : "login");
                  }}
                  hitSlop={8}
                >
                  <Text style={[s.switchLink, { color: C.primary }]}>
                    {mode === "login" ? " Sign up" : " Sign in"}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },
  kav: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 32,
  },

  brand: { alignItems: "center", marginBottom: 32 },
  logoOuter: {
    width: 80,
    height: 80,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  logoInner: {
    width: 60,
    height: 60,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  appName: { fontSize: 30, fontWeight: "800", letterSpacing: -1 },
  tagline: { fontSize: 14, marginTop: 6, letterSpacing: 0.1 },

  tabRow: {
    flexDirection: "row",
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
  },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: "center" },
  tabActive: {
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: { fontSize: 14, fontWeight: "600" },
  tabTextActive: { fontWeight: "700" },

  card: {
    borderRadius: 24,
    padding: 24,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
    borderWidth: 1,
  },

  // Verification step
  verifyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginBottom: 14,
  },
  verifyTitle: {
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 8,
  },
  verifySubtitle: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 20,
  },
  codeInput: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 8,
    textAlign: "center",
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
    gap: 6,
  },
  backBtnText: { fontSize: 14, fontWeight: "600" },

  errorBox: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    borderWidth: 1,
  },
  errorText: { flex: 1, fontSize: 13, lineHeight: 18 },

  fieldWrap: { marginBottom: 16 },
  label: {
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 7,
    letterSpacing: 0.1,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
  },
  inputFocused: {
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  pwWrap: { position: "relative" },
  pwInput: { paddingRight: 50 },
  eyeBtn: { position: "absolute", right: 14, top: 14 },

  primaryBtn: {
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 4,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  btnDisabled: { opacity: 0.6, shadowOpacity: 0 },
  btnRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  primaryBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 0.3,
  },

  divider: { flexDirection: "row", alignItems: "center", marginVertical: 20 },
  divLine: { flex: 1, height: 1 },
  divText: { marginHorizontal: 12, fontSize: 12, fontWeight: "500" },

  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 13,
    gap: 12,
  },
  googleIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  googleG: { fontSize: 16, fontWeight: "800", color: "#4285F4" },
  googleText: { fontSize: 15, fontWeight: "600" },

  switchRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 24,
    alignItems: "center",
  },
  switchText: { fontSize: 14 },
  switchLink: { fontSize: 14, fontWeight: "700" },
});
