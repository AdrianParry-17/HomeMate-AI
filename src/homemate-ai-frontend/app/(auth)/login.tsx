import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { initialAuthLinkError } from "../../src/lib/supabase";
import { useAppStore } from "../../src/store/useAppStore";
import { AccountRolePreference } from "../../src/types/domain";

// An email link (password reset or invitation) that is expired or already used
// comes back with an error instead of a session (TC-ACC-05 step 5).
const LINK_ERROR_MESSAGE = initialAuthLinkError
  ? "This link is invalid or has expired. Request a new password reset link, or ask the project owner to send the invitation again."
  : null;

type AuthMode = "signin" | "signup" | "forgot";

export default function AuthScreen() {
  const router = useRouter();
  const { signIn, signUp, verifyEmail, resetPassword } = useAppStore();

  const [mode, setMode] = useState<AuthMode>("signin");
  const [role, setRole] = useState<AccountRolePreference>("owner");
  const [fullName, setFullName] = useState("");
  const [identifier, setIdentifier] = useState("owner1@test.local");
  const [password, setPassword] = useState("Test@12345");
  const [errorMsg, setErrorMsg] = useState<string | null>(LINK_ERROR_MESSAGE);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  const identifierRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const handleRoleChange = (nextRole: AccountRolePreference) => {
    setRole(nextRole);
    setErrorMsg(null);
    if (mode === "signin") {
      if (
        nextRole === "crew_leader" &&
        (!identifier.trim() ||
          identifier.trim().toLowerCase() === "owner1@test.local")
      ) {
        setIdentifier("crew1@test.local");
      } else if (
        nextRole === "owner" &&
        (!identifier.trim() ||
          identifier.trim().toLowerCase() === "crew1@test.local")
      ) {
        setIdentifier("owner1@test.local");
      }
    }
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
    setUnverifiedEmail(null);

    if (next === "signup") {
      setFullName("");
      setIdentifier("");
      setPassword("");
    } else if (next === "signin" && !identifier.trim()) {
      setIdentifier(
        role === "crew_leader" ? "crew1@test.local" : "owner1@test.local"
      );
      setPassword("Test@12345");
    }
  };

  const handleSubmit = async () => {
    setErrorMsg(null);
    setInfoMsg(null);

    if (mode === "signin") {
      const res = await signIn(identifier, password, role);
      if (!res.ok) {
        setErrorMsg(res.error ?? "Sign in failed.");
        return;
      }
      router.replace("/(app)/dashboard");
      return;
    }

    if (mode === "signup") {
      const res = await signUp({
        fullName,
        email: identifier,
        password,
        role,
      });
      if (!res.ok) {
        setErrorMsg(res.error ?? "Sign up failed.");
        return;
      }
      setUnverifiedEmail(res.pendingVerificationEmail ?? identifier.trim());
      setInfoMsg(res.info ?? "Please verify your email.");
      return;
    }

    if (mode === "forgot") {
      // FR-02: only the email is needed here; the new password is set on the
      // screen that opens from the emailed link (app/set-password.tsx).
      const res = await resetPassword(identifier);
      if (!res.ok) {
        setErrorMsg(res.error ?? "Password reset failed.");
        return;
      }
      setInfoMsg(
        `${res.info ?? "A password reset link has been sent."} Open the link in the email to choose a new password.`
      );
      setPassword("");
      setMode("signin");
    }
  };

  const handleVerifyEmail = async () => {
    if (!unverifiedEmail) return;
    const res = await verifyEmail(unverifiedEmail);
    if (res.ok) {
      setUnverifiedEmail(null);
      setMode("signin");
      setInfoMsg(res.info ?? "Email verified.");
    } else if (res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-brand-bg" edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: 16,
          }}
        >
          <View className="bg-white rounded-2xl border border-brand-border p-5 sm:p-9 w-full max-w-[440px] shadow-sm">
            {/* Logo & Subtitle */}
            <View className="items-center mb-6">
              <View className="flex-row items-center gap-2 mb-2">
                <View className="bg-brand-blue px-2.5 py-1 rounded-lg">
                  <Text className="text-white font-bold text-sm tracking-wider">
                    HM
                  </Text>
                </View>
                <Text className="text-2xl font-bold text-brand-textDark tracking-tight">
                  HomeMate <Text className="text-brand-blue">AI</Text>
                </Text>
              </View>
              <Text className="text-xs text-brand-textMuted text-center max-w-[280px] leading-relaxed">
                AI-assisted coordination for self-managed construction
              </Text>
            </View>

            {/* Navigation Tabs */}
            {mode !== "forgot" ? (
              <View className="flex-row border-b border-brand-border mb-6">
                <Pressable
                  onPress={() => switchMode("signin")}
                  className={`w-1/2 pb-3 items-center border-b-2 ${
                    mode === "signin"
                      ? "border-brand-blue"
                      : "border-transparent"
                  }`}
                >
                  <Text
                    className={`text-sm font-semibold ${
                      mode === "signin"
                        ? "text-brand-blue"
                        : "text-brand-textMuted"
                    }`}
                  >
                    Sign In
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => switchMode("signup")}
                  className={`w-1/2 pb-3 items-center border-b-2 ${
                    mode === "signup"
                      ? "border-brand-blue"
                      : "border-transparent"
                  }`}
                >
                  <Text
                    className={`text-sm font-semibold ${
                      mode === "signup"
                        ? "text-brand-blue"
                        : "text-brand-textMuted"
                    }`}
                  >
                    Sign Up
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View className="mb-5 pb-3 border-b border-brand-border flex-row items-center justify-between">
                <Text className="text-sm font-bold text-brand-navy">
                  Reset Password
                </Text>
                <Pressable onPress={() => switchMode("signin")}>
                  <Text className="text-xs font-semibold text-brand-blue">
                    Back to Sign In
                  </Text>
                </Pressable>
              </View>
            )}

            {/* Feedback Banners */}
            {errorMsg && (
              <View className="p-3 rounded-xl bg-red-50 border border-red-200 mb-4">
                <Text className="text-xs font-semibold text-red-700">
                  {errorMsg}
                </Text>
              </View>
            )}

            {infoMsg && (
              <View className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 mb-4">
                <Text className="text-xs font-semibold text-emerald-800">
                  {infoMsg}
                </Text>
                {unverifiedEmail && (
                  <Pressable
                    onPress={handleVerifyEmail}
                    className="mt-2 py-2 px-3 rounded-lg bg-emerald-600 self-start"
                  >
                    <Text className="text-[11px] font-bold text-white">
                      Verify Email ({unverifiedEmail})
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            {/* Form Fields */}
            <View className="gap-4">
              {mode !== "forgot" && (
                <View>
                  <Text className="text-[11px] font-bold tracking-wider text-brand-textMuted uppercase mb-2">
                    {mode === "signup" ? "I AM A" : "DEFAULT WORKSPACE VIEW"}
                  </Text>
                  <View className="flex-row gap-2.5">
                    <Pressable
                      onPress={() => handleRoleChange("owner")}
                      className={`flex-1 py-2.5 px-2.5 rounded-lg border items-center ${
                        role === "owner"
                          ? "border-brand-blue bg-blue-50/40"
                          : "border-brand-border bg-white"
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          role === "owner"
                            ? "text-brand-blue"
                            : "text-brand-textMuted"
                        }`}
                      >
                        Household Owner
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => handleRoleChange("crew_leader")}
                      className={`flex-1 py-2.5 px-2.5 rounded-lg border items-center ${
                        role === "crew_leader"
                          ? "border-brand-blue bg-blue-50/40"
                          : "border-brand-border bg-white"
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          role === "crew_leader"
                            ? "text-brand-blue"
                            : "text-brand-textMuted"
                        }`}
                      >
                        Crew Leader
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {mode === "signup" && (
                <View>
                  <Text className="text-[11px] font-bold tracking-wider text-brand-textMuted uppercase mb-1.5">
                    FULL NAME
                  </Text>
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="Enter your full name"
                    returnKeyType="next"
                    onSubmitEditing={() => identifierRef.current?.focus()}
                    className="w-full px-3.5 py-3 rounded-lg border border-brand-border bg-slate-50 text-sm text-brand-textDark"
                  />
                </View>
              )}

              <View>
                <Text className="text-[11px] font-bold tracking-wider text-brand-textMuted uppercase mb-1.5">
                  {mode === "signin" ? "EMAIL OR PHONE" : "EMAIL"}
                </Text>
                <TextInput
                  ref={identifierRef}
                  value={identifier}
                  onChangeText={setIdentifier}
                  autoCapitalize="none"
                  keyboardType={mode === "signin" ? "default" : "email-address"}
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  placeholder={
                    mode === "signin"
                      ? "Enter your email or phone"
                      : "Enter your email address"
                  }
                  className="w-full px-3.5 py-3 rounded-lg border border-brand-border bg-slate-50 text-sm text-brand-textDark"
                />
              </View>

              {mode !== "forgot" ? (
                <View>
                  <Text className="text-[11px] font-bold tracking-wider text-brand-textMuted uppercase mb-1.5">
                    PASSWORD
                  </Text>
                  <TextInput
                    ref={passwordRef}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    returnKeyType="done"
                    onSubmitEditing={handleSubmit}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-3 rounded-lg border border-brand-border bg-slate-50 text-sm text-brand-textDark"
                  />

                  {mode === "signin" && (
                    <View className="items-end mt-2">
                      <Pressable onPress={() => switchMode("forgot")}>
                        <Text className="text-xs font-semibold text-brand-blue">
                          Forgot Password?
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ) : (
                <Text className="text-xs text-brand-textMuted leading-relaxed">
                  Enter your registered email. We will send a link; open it to choose a new password.
                </Text>
              )}

              <Pressable
                onPress={handleSubmit}
                className="w-full py-3.5 px-4 bg-brand-blue rounded-lg items-center mt-1"
              >
                <Text className="text-white font-bold text-xs tracking-wider uppercase">
                  {mode === "signin"
                    ? "LOG IN"
                    : mode === "signup"
                    ? "CREATE ACCOUNT"
                    : "RESET PASSWORD"}
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}