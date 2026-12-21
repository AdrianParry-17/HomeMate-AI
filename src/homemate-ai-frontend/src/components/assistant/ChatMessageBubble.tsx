import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Text, View } from "react-native";
import { AI_SAFETY_DISCLAIMER } from "../../services/aiAssistantService";
import { AiChatMessage } from "../../types/domain";

interface Props {
  message: AiChatMessage;
}

export function ChatMessageBubble({ message }: Props) {
  const isUser = message.role === "user";

  if (isUser) {
    return (
      <View className="items-end">
        <View className="bg-brand-blue rounded-2xl rounded-tr-sm px-4 py-3 max-w-[88%]">
          <Text className="text-xs sm:text-sm text-white leading-relaxed">
            {message.content}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View className="items-start">
      <View className="bg-slate-50 border border-brand-border rounded-2xl rounded-tl-sm p-3.5 sm:p-4 max-w-[94%] gap-2.5">
        <View className="flex-row items-center gap-1.5">
          <View className="bg-brand-blue px-1.5 py-0.5 rounded">
            <Text className="text-[10px] font-bold text-white">HM AI</Text>
          </View>
          <Text className="text-[11px] font-bold text-brand-navy">
            HomeMate Assistant
          </Text>
          {message.isRefusal && (
            <View className="px-2 py-0.5 rounded bg-amber-100 border border-amber-200">
              <Text className="text-[10px] font-bold text-amber-900">
                Safety Refusal
              </Text>
            </View>
          )}
        </View>

        <Text className="text-xs sm:text-sm text-brand-textDark leading-relaxed">
          {message.content}
        </Text>

        {/* UC-10 A1 / TC-F04-12: records the server found missing for this
            project, so the owner sees them whatever the AI text says. */}
        {message.missingRecords && message.missingRecords.length > 0 && (
          <View className="px-2.5 py-2 rounded-lg bg-amber-50 border border-amber-200">
            <Text className="text-[11px] font-bold text-amber-900">
              Missing project records
            </Text>
            <Text className="text-[11px] text-amber-900 leading-relaxed">
              {message.missingRecords.join(" · ")}
            </Text>
          </View>
        )}

        {/* Mandatory Disclaimer on every AI response (BR-12, NFR-08, AC-09) */}
        <View className="pt-2 border-t border-slate-200/80 flex-row items-start gap-1.5">
          <Ionicons
            name="information-circle-outline"
            size={14}
            color="#64748B"
          />
          <Text className="flex-1 text-[11px] text-brand-textMuted leading-relaxed">
            {message.disclaimer || AI_SAFETY_DISCLAIMER}
          </Text>
        </View>
      </View>
    </View>
  );
}