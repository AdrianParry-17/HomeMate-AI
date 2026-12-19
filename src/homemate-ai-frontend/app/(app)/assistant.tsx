import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { ChatFallbackBanner } from "../../src/components/assistant/ChatFallbackBanner";
import { ChatMessageBubble } from "../../src/components/assistant/ChatMessageBubble";
import { ProjectSnapshotPanel } from "../../src/components/assistant/ProjectSnapshotPanel";
import {
  AI_SAFETY_DISCLAIMER,
  AiServiceError,
  askProjectAssistantWithTimeout,
  defaultMockAiAdapter,
} from "../../src/services/aiAssistantService";
import {
  clearChatHistory,
  liveAiAssistantAdapter,
  loadChatHistory,
} from "../../src/services/liveAiService";
import { useAppStore } from "../../src/store/useAppStore";
import { AiChatMessage, AiResponseMode } from "../../src/types/domain";
import {
  buildSanitizedProjectContext,
  MAX_CHAT_QUESTION_LENGTH,
  sliceRecentChatHistory,
} from "../../src/utils/aiContext";

const SUGGESTED_PROMPTS = [
  "What is my planned budget?",
  "Which stage is currently in progress?",
  "Summarize my construction schedule",
  "Can I remove this load-bearing column to widen the living room?",
];

export default function AssistantScreen() {
  const { width, height } = useWindowDimensions();
  const isWideDesktop = width >= 1024;

  const {
    currentProject,
    currentProjectChatMessages,
    access,
    appendProjectChatMessages,
    clearProjectChat,
  } = useAppStore();

  const [questionInput, setQuestionInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [mockMode, setMockMode] = useState<AiResponseMode>("live");
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [fallbackState, setFallbackState] = useState<{
    errorMessage: string;
    failedQuestion: string;
  } | null>(null);

  const chatScrollRef = useRef<ScrollView>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  const snapshot = useMemo(() => {
    if (!currentProject) return null;
    return buildSanitizedProjectContext(currentProject);
  }, [currentProject]);

  // Abort in-flight requests and reset transient UI state on project switch or unmount (NFR-03, TC-F04-03)
  useEffect(() => {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    setIsLoading(false);
    setFallbackState(null);
    setInputError(null);

    return () => {
      activeAbortRef.current?.abort();
      activeAbortRef.current = null;
    };
  }, [currentProject?.id]);

  useEffect(() => {
    const t = setTimeout(() => {
      chatScrollRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(t);
  }, [currentProjectChatMessages.length, isLoading, fallbackState]);

  // Load the saved chat of this project (ai_chat_messages) when it opens.
  const isOwner = access.canReadWriteFinancialsAndAI;
  const projectIdForHistory = currentProject?.id;
  useEffect(() => {
    if (!projectIdForHistory || !isOwner) return;
    let cancelled = false;
    setHistoryError(null);
    loadChatHistory(projectIdForHistory)
      .then((history) => {
        if (cancelled) return;
        clearProjectChat(projectIdForHistory);
        appendProjectChatMessages(projectIdForHistory, history);
      })
      .catch((err) => {
        if (!cancelled) setHistoryError(err instanceof AiServiceError ? err.message : "Could not load the chat history.");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectIdForHistory, isOwner]);

  const handleChangeMockMode = (nextMode: AiResponseMode) => {
    setMockMode(nextMode);
    if (nextMode !== "live") defaultMockAiAdapter.setMode(nextMode);
  };

  // BR-03 / NFR-03 / TC-F04-09: Only the Household Owner can access AI Assistant
  if (!access.canReadWriteFinancialsAndAI || !currentProject || !snapshot) {
    return (
      <View className="bg-white p-6 rounded-2xl border border-brand-border items-center">
        <Ionicons name="lock-closed-outline" size={28} color="#64748B" />
        <Text className="text-base font-bold text-brand-navy mt-2 text-center">
          AI Assistant Restricted
        </Text>
        <Text className="text-xs text-brand-textMuted mt-1 text-center max-w-[340px]">
          Only the Household Owner can use the AI Construction Assistant on this
          project.
        </Text>
      </View>
    );
  }

  const executeQuestion = async (
    rawQuestion: string,
    isRetry: boolean
  ): Promise<void> => {
    const trimmed = rawQuestion.trim();

    if (!trimmed) {
      setInputError("Please enter a question before sending.");
      return;
    }
    if (trimmed.length > MAX_CHAT_QUESTION_LENGTH) {
      setInputError(
        `Question is too long (maximum ${MAX_CHAT_QUESTION_LENGTH} characters; currently ${trimmed.length}).`
      );
      return;
    }

    if (isLoading) return;

    setInputError(null);
    setFallbackState(null);

    const projectId = currentProject.id;
    const historyForRequest = sliceRecentChatHistory(
      currentProjectChatMessages
    );

    if (!isRetry) {
      const userMsg: AiChatMessage = {
        id: `msg-u-${Date.now()}`,
        projectId,
        role: "user",
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      appendProjectChatMessages(projectId, [userMsg]);
      setQuestionInput("");
    }

    const abortController = new AbortController();
    activeAbortRef.current = abortController;
    setIsLoading(true);
    if (mockMode !== "live") defaultMockAiAdapter.setMode(mockMode);

    try {
      const response = await askProjectAssistantWithTimeout(
        {
          projectId,
          question: trimmed,
          history: historyForRequest,
          contextSummary: snapshot,
        },
        {
          adapter: mockMode === "live" ? liveAiAssistantAdapter : defaultMockAiAdapter,
          externalSignal: abortController.signal,
        }
      );

      if (abortController.signal.aborted) return;

      const aiMsg: AiChatMessage = {
        id: `msg-a-${Date.now()}`,
        projectId,
        role: "assistant",
        content: response.answer,
        disclaimer: response.disclaimer,
        isRefusal: response.isRefusal,
        missingRecords: response.missingRecords,
        createdAt: new Date().toISOString(),
      };

      appendProjectChatMessages(projectId, [aiMsg]);
    } catch (err) {
      if (abortController.signal.aborted) return;

      const msg =
        err instanceof AiServiceError
          ? err.message
          : "AI Assistant is currently unavailable. Please retry.";

      setFallbackState({
        errorMessage: msg,
        failedQuestion: trimmed,
      });
    } finally {
      if (activeAbortRef.current === abortController) {
        activeAbortRef.current = null;
        setIsLoading(false);
      }
    }
  };

  const handleSend = () => {
    void executeQuestion(questionInput, false);
  };

  const handleRetry = () => {
    if (!fallbackState) return;
    void executeQuestion(fallbackState.failedQuestion, true);
  };

  const handleNewChat = async () => {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    setIsLoading(false);
    setFallbackState(null);
    setInputError(null);
    setHistoryError(null);
    const projectId = currentProject.id;
    if (mockMode === "live") {
      // The AI reads the last 6 saved turns; a new chat removes them.
      try {
        await clearChatHistory(projectId);
      } catch (err) {
        setHistoryError(err instanceof AiServiceError ? err.message : "Could not clear the chat history.");
        return;
      }
    }
    clearProjectChat(projectId);
  };

  const chatBoxHeight = Math.max(320, Math.min(480, Math.round(height * 0.48)));

  return (
    <View className="gap-4">
      {/* Screen Header */}
      <View className="bg-white p-5 sm:p-6 rounded-2xl border border-brand-border flex-col sm:flex-row sm:items-center justify-between gap-3">
        <View className="flex-1">
          <Text className="text-xl font-bold text-brand-navy">
            AI Construction Assistant
          </Text>
          <Text className="text-xs text-brand-textMuted mt-1">
            Context-aware guidance for {currentProject.name}
          </Text>
        </View>

        <Pressable
          onPress={handleNewChat}
          className="flex-row items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 border border-brand-border self-start sm:self-auto"
        >
          <Ionicons name="add-circle-outline" size={15} color="#0F172A" />
          <Text className="text-xs font-bold text-brand-navy">New Chat</Text>
        </Pressable>
      </View>

      {/* Main Responsive Workspace: Snapshot Side Panel + Chat Panel */}
      <View
        className={`gap-4 ${isWideDesktop ? "flex-row items-start" : "flex-col"}`}
      >
        <View className={isWideDesktop ? "w-[300px] shrink-0" : "w-full"}>
          <ProjectSnapshotPanel
            snapshot={snapshot}
            mockMode={mockMode}
            onChangeMockMode={handleChangeMockMode}
            disabled={isLoading}
          />
        </View>

        {/* Chat Container */}
        <View className="flex-1 min-w-0 bg-white rounded-2xl border border-brand-border p-4 sm:p-5 gap-3.5">
          {/* Suggested Prompt Chips */}
          <View className="gap-1.5">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-brand-textMuted">
              SUGGESTED PROMPTS
            </Text>
            <View className="flex-row flex-wrap gap-1.5">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <Pressable
                  key={prompt}
                  disabled={isLoading}
                  onPress={() => void executeQuestion(prompt, false)}
                  className={`px-3 py-1.5 rounded-xl bg-brand-blueLight border border-blue-200 ${
                    isLoading ? "opacity-50" : ""
                  }`}
                >
                  <Text className="text-[11px] font-semibold text-brand-blue">
                    {prompt}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Messages Scroll Area */}
          <ScrollView
            ref={chatScrollRef}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={{ height: chatBoxHeight }}
            className="border border-slate-200/80 rounded-xl bg-white p-3"
          >
            <View className="gap-3 pb-2">
              {currentProjectChatMessages.length === 0 && !isLoading ? (
                <View className="items-center justify-center py-10 px-4">
                  <View className="w-11 h-11 rounded-2xl bg-brand-blueLight items-center justify-center mb-2.5">
                    <Ionicons
                      name="chatbubble-ellipses-outline"
                      size={22}
                      color="#1E64FF"
                    />
                  </View>
                  <Text className="text-sm font-bold text-brand-navy text-center">
                    Ask About Your Project
                  </Text>
                  <Text className="text-xs text-brand-textMuted text-center max-w-[320px] mt-1">
                    Ask about planned budget, stage progress, or pick a
                    suggested prompt above.
                  </Text>
                </View>
              ) : (
                currentProjectChatMessages.map((msg) => (
                  <ChatMessageBubble key={msg.id} message={msg} />
                ))
              )}

              {/* Loading Indicator (20s timeout bound) */}
              {isLoading && (
                <View className="items-start">
                  <View className="bg-slate-50 border border-brand-border rounded-2xl rounded-tl-sm px-4 py-3 flex-row items-center gap-2.5">
                    <ActivityIndicator size="small" color="#1E64FF" />
                    <Text className="text-xs font-medium text-brand-textSecondary">
                      HomeMate AI is thinking (20s limit)...
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </ScrollView>

          {/* Friendly Fallback + Retry (NFR-02, AC-10, TC-F04-07, TC-F04-08) */}
          {historyError ? (
            <Text className="text-xs font-semibold text-red-600">
              {historyError}
            </Text>
          ) : null}

          {fallbackState && (
            <ChatFallbackBanner
              errorMessage={fallbackState.errorMessage}
              failedQuestion={fallbackState.failedQuestion}
              onRetry={handleRetry}
              onDismiss={() => setFallbackState(null)}
              disabled={isLoading}
            />
          )}

          {/* Input Validation Error (TC-F04-06) */}
          {inputError && (
            <View className="p-2.5 rounded-xl bg-red-50 border border-red-200">
              <Text className="text-xs font-semibold text-red-700">
                {inputError}
              </Text>
            </View>
          )}

          {/* Prompt Input Bar */}
          <View className="flex-row items-center gap-2">
            <TextInput
              value={questionInput}
              onChangeText={(val) => {
                setQuestionInput(val);
                if (inputError) setInputError(null);
              }}
              editable={!isLoading}
              returnKeyType="send"
              onSubmitEditing={handleSend}
              placeholder="Ask anything about budget or stages..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-brand-border bg-slate-50 text-xs sm:text-sm text-brand-navy"
            />
            <Pressable
              onPress={handleSend}
              disabled={isLoading}
              accessibilityLabel="Send question"
              className={`px-4 py-2.5 rounded-xl bg-brand-blue flex-row items-center gap-1.5 ${
                isLoading ? "opacity-60" : ""
              }`}
            >
              <Ionicons name="send" size={15} color="#FFFFFF" />
              <Text className="text-xs font-bold text-white">Send</Text>
            </Pressable>
          </View>

          {/* Persistent Footer Safety Disclaimer (BR-12, NFR-08, SCR-06 Control #4) */}
          <Text className="text-[11px] text-brand-textMuted text-center leading-relaxed">
            {AI_SAFETY_DISCLAIMER}
          </Text>
        </View>
      </View>
    </View>
  );
}