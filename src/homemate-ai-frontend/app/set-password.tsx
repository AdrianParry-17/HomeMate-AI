import { Redirect, useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppStore } from "../src/store/useAppStore";
import { PASSWORD_MIN_LENGTH } from "../src/utils/password";

// FR-02 / UC-01 A1 and TC-ACC-05 step 3: shown after a password reset link or a
// crew invitation link has signed the user in. The user chooses a password
// (supabase.auth.updateUser) before using the workspace.
export default function SetPasswordScreen() {
  const { currentUser, passwordSetupReason, updatePassword, signOut } = useAppStore();
  const router = useRouter();
  const confirmRef = useRef<TextInput>(null);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // The link was invalid or expired (no session): back to sign in.
  if (!currentUser) return <Redirect href="/(auth)/login" />;

  const isInvite = passwordSetupReason === "invite";

  const handleSave = async () => {
    if (saving) return;
    setErrorMsg(null);
    setSaving(true);
    const res = await updatePassword(password, confirmPassword);
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error ?? "Could not save the new password.");
      return;
    }
    router.replace("/(app)/dashboard");
  };

  const handleCancel = async () => {
    await signOut();
    router.replace("/(auth)/login");
  };

  const inputClass =
    "w-full px-3.5 py-3 rounded-lg border border-brand-border bg-slate-50 text-sm text-brand-textDark";
  const labelClass = "text-[11px] font-bold tracking-wider text-brand-textMuted uppercase mb-1.5";

  return (
    <SafeAreaView className="flex-1 bg-brand-bg" edges={["top", "bottom"]}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} className="flex-1">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 16 }}
        >
          <View className="bg-white rounded-2xl border border-brand-border p-5 sm:p-9 w-full max-w-[440px] shadow-sm">
            <View className="items-center mb-6">
              <View className="flex-row items-center gap-2 mb-2">
                <View className="bg-brand-blue px-2.5 py-1 rounded-lg">
                  <Text className="text-white font-bold text-sm tracking-wider">HM</Text>
                </View>
                <Text className="text-2xl font-bold text-brand-textDark tracking-tight">
                  HomeMate <Text className="text-brand-blue">AI</Text>
                </Text>
              </View>
              <Text className="text-base font-bold text-brand-navy">
                {isInvite ? "Set up your password" : "Choose a new password"}
              </Text>
              <Text className="text-xs text-brand-textMuted text-center mt-1 leading-relaxed">
                {isInvite
                  ? `Welcome${currentUser.fullName ? `, ${currentUser.fullName}` : ""}. Choose a password for ${currentUser.email} to sign in next time. You can accept the project invitation after this.`
                  : `Enter a new password for ${currentUser.email}.`}
              </Text>
            </View>

            {errorMsg
              ? (
                <View className="p-3 rounded-xl bg-red-50 border border-red-200 mb-4">
                  <Text className="text-xs font-semibold text-red-700">{errorMsg}</Text>
                </View>
              )
              : null}

            <View className="gap-4">
              <View>
                <Text className={labelClass}>NEW PASSWORD</Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  returnKeyType="next"
                  onSubmitEditing={() => confirmRef.current?.focus()}
                  placeholder={`Minimum ${PASSWORD_MIN_LENGTH} characters`}
                  className={inputClass}
                />
              </View>
              <View>
                <Text className={labelClass}>CONFIRM NEW PASSWORD</Text>
                <TextInput
                  ref={confirmRef}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry
                  returnKeyType="done"
                  onSubmitEditing={handleSave}
                  placeholder="Enter the password again"
                  className={inputClass}
                />
              </View>

              <Pressable
                onPress={handleSave}
                disabled={saving}
                className={`w-full py-3.5 px-4 rounded-lg items-center mt-1 ${saving ? "bg-slate-300" : "bg-brand-blue"}`}
              >
                <Text className="text-white font-bold text-xs tracking-wider uppercase">
                  {saving ? "SAVING…" : "SAVE PASSWORD"}
                </Text>
              </Pressable>
              <Pressable onPress={handleCancel} className="items-center">
                <Text className="text-xs font-semibold text-brand-textMuted">Cancel and sign out</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
