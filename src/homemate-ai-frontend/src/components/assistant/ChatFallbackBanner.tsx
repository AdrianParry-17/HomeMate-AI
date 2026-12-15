import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Pressable, Text, View } from "react-native";

interface Props {
  errorMessage: string;
  failedQuestion: string;
  onRetry: () => void;
  onDismiss: () => void;
  disabled?: boolean;
}

export function ChatFallbackBanner({
  errorMessage,
  failedQuestion,
  onRetry,
  onDismiss,
  disabled,
}: Props) {
  return (
    <View className="p-3.5 rounded-2xl bg-red-50 border border-red-200 gap-2.5">
      <View className="flex-row items-start gap-2">
        <Ionicons name="alert-circle-outline" size={18} color="#DC2626" />
        <View className="flex-1">
          <Text className="text-xs font-bold text-red-900">
            AI Assistant Unavailable
          </Text>
          <Text className="text-[11px] text-red-800 mt-0.5 leading-relaxed">
            {errorMessage} Your saved project records remain intact.
          </Text>
          <Text
            numberOfLines={2}
            className="text-[11px] text-red-700 mt-1 italic"
          >
            Pending question: "{failedQuestion}"
          </Text>
        </View>
      </View>

      <View className="flex-row items-center justify-end gap-2">
        <Pressable
          onPress={onDismiss}
          disabled={disabled}
          className="px-3 py-1.5 rounded-lg bg-white border border-red-200"
        >
          <Text className="text-xs font-bold text-red-700">Dismiss</Text>
        </Pressable>

        <Pressable
          onPress={onRetry}
          disabled={disabled}
          className="flex-row items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand-blue"
        >
          <Ionicons name="refresh-outline" size={14} color="#FFFFFF" />
          <Text className="text-xs font-bold text-white">Retry</Text>
        </Pressable>
      </View>
    </View>
  );
}