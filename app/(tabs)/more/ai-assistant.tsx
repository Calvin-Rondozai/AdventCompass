import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, FlatList, InteractionManager, Keyboard, Platform, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as Clipboard from 'expo-clipboard';
import { Sparkles, Check, Copy, Info, Link2, SendIcon } from '@/components/ui/Icon';
import { IconTip } from '@/components/ui/IconTip';

import { useTheme } from '@/theme/ThemeProvider';
import { askAssistant, ChatMessage, restoreConversationHistory } from '@/services/aiAssistant';
import { companionGreeting, getCompanionName } from '@/services/aiCompanion';
import { GROQ_AVAILABLE } from '@/services/groqAssistant';
import { loadChatHistory, saveChatHistory } from '@/services/aiChatHistory';
import { ensureSearchIndexBuilt, resolveSourceLink, SearchChunk } from '@/database/searchIndex';
import { PressableScale } from '@/components/ui/PressableScale';
import { FormattedMessage } from '@/components/ai/FormattedMessage';
import { VersePopup, VerseRef } from '@/components/bible/VersePopup';
import { Body, Label } from '@/components/ui/Typography';
import { newLocalId } from '@/utils/localId';

function greetingMessage(name: string | null): ChatMessage {
  return {
    id: 'greeting',
    role: 'assistant',
    text: companionGreeting(name),
  };
}

// Reveals `target` a few characters at a time on a steady clock, rather than snapping to
// whatever arrived — the online (Groq SSE) path already delivers text incrementally via
// onToken, but on some Android network stacks XHR's onprogress can coalesce a streamed
// response into just one or two large chunks instead of many small ones, which reads as
// "nothing, then the whole answer" rather than a genuine typing effect. This guarantees
// the visible reveal is steady either way. If
// `target` ever shrinks (a new section just started and reset streamingText to ''), the
// display snaps down to match rather than getting stuck showing the previous section's
// leftover tail.
function useTypewriter(target: string, active: boolean): string {
  const [shown, setShown] = useState('');
  const targetRef = useRef(target);
  targetRef.current = target;

  useEffect(() => {
    if (!active) {
      setShown('');
      return;
    }
    const id = setInterval(() => {
      setShown((prev) => {
        const latest = targetRef.current;
        if (latest.length < prev.length) return latest;
        if (prev.length >= latest.length) return prev;
        return latest.slice(0, prev.length + 3);
      });
    }, 16);
    return () => clearInterval(id);
  }, [active]);

  return shown;
}

function formatTime(date: Date): string {
  const h = date.getHours();
  const m = date.getMinutes();
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

// Pairs each user message with the assistant message immediately following it — a
// reasonable approximation of the real Q&A turns askAssistant itself tracks (see
// conversationHistory in aiAssistant.ts), good enough to seed the model's memory back
// from a persisted transcript. A user question followed by more than one assistant
// bubble (a multi-section answer) only contributes its first section here; that's a
// minor simplification, not a correctness issue — this only feeds a soft form of
// context, not anything reconstructing the exact original list of chunks used.
function reconstructTurns(messages: ChatMessage[]): { question: string; answer: string }[] {
  const turns: { question: string; answer: string }[] = [];
  for (let i = 0; i < messages.length - 1; i++) {
    if (messages[i].role === 'user' && messages[i + 1].role === 'assistant') {
      turns.push({ question: messages[i].text, answer: messages[i + 1].text });
    }
  }
  return turns;
}

// Cycled while waiting for the model's first token (prompt prefill on a 1B model can
// take a few real seconds) — a plain three-dot bubble that never changes reads as
// "frozen" past a couple of seconds, so the label rotates to keep it legible as progress.
const THINKING_PHRASES = ['Thinking…', 'Ummmh…', 'Digging…', 'Almost there…', 'Putting together…', 'Wait…', 'ummmh...', 'Hold on…', 'One moment…', 'Just a sec…', 'Working…', 'Almost done…', 'Hang tight…', 'Let me see…', 'Checking…'];

function ThinkingBubble() {
  const theme = useTheme();
  const [phraseIndex, setPhraseIndex] = useState(0);
  // Plain Animated (not Moti/Reanimated) for this one deliberately — it's the simplest
  // tool that reliably does a 3-dot loop, with no dependency on this project's newer
  // Reanimated 4 + separate react-native-worklets setup, which is still unverified in a
  // real dev build.
  const dotAnims = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const interval = setInterval(() => {
      setPhraseIndex((i) => (i + 1) % THINKING_PHRASES.length);
    }, 1800);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const loops = dotAnims.map((value, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(value, { toValue: 1, duration: 350, useNativeDriver: true }),
          Animated.timing(value, { toValue: 0, duration: 350, useNativeDriver: true }),
        ])
      )
    );
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [dotAnims]);

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: theme.radius.md,
        borderBottomLeftRadius: 4,
        padding: theme.spacing.sm + 2,
        gap: theme.spacing.xs,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {dotAnims.map((value, i) => (
          <Animated.View
            key={i}
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: theme.colors.textFaint,
              opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
              transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }],
            }}
          />
        ))}
      </View>
      <Label style={{ color: theme.colors.textMuted }}>{THINKING_PHRASES[phraseIndex]}</Label>
    </View>
  );
}

function AssistantBubble({ text }: { text: string }) {
  const theme = useTheme();
  const wide = text.includes('|') || /<table/i.test(text);
  return (
    <View style={{ alignSelf: 'flex-start', maxWidth: wide ? '95%' : '85%', width: wide ? '95%' : undefined, flexDirection: 'row', alignItems: 'flex-end', gap: theme.spacing.xs }}>
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Sparkles size={12} color={theme.colors.primary} strokeWidth={2} />
      </View>
      <View
        style={{
          backgroundColor: theme.colors.surfaceMuted,
          borderRadius: theme.radius.md,
          borderBottomLeftRadius: 4,
          padding: theme.spacing.sm + 2,
          flexShrink: 1,
          flex: 1,
          alignSelf: 'stretch',
        }}
      >
        <FormattedMessage text={text} textColor={theme.colors.text} />
      </View>
    </View>
  );
}

// Tapping a source jumps straight to that verse/chapter in its own reader — resolveSourceLink
// turns the chunk's `ref` (an internal "book|chapter|verse"-shaped string, format owned by
// database/searchIndex.ts) into an actual route. A chunk whose source type has no reader
// screen (shouldn't happen for the bible/egw/commentary set the AI Assistant searches, but
// resolveSourceLink returns null rather than throwing) is skipped rather than shown unpressable.
function SourceChips({ sources }: { sources: SearchChunk[] }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs, marginTop: theme.spacing.xs, marginLeft: 32 }}>
      {sources.slice(0, 3).map((s, i) => {
        const link = resolveSourceLink(s);
        if (!link) return null;
        return (
          <PressableScale key={i} scaleTo={0.95} onPress={() => router.push(link)}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: theme.colors.accentSoft,
                borderRadius: theme.radius.pill,
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: 4,
                gap: 4,
              }}
            >
              <Link2 size={10} color={theme.colors.accent} strokeWidth={2} />
              <Label style={{ color: theme.colors.accent, fontSize: 11 }} numberOfLines={1}>
                {s.title}
              </Label>
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

export default function AIAssistantScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const db = useSQLiteContext();
  const [popupRef, setPopupRef] = useState<VerseRef>(null);
  const [messages, setMessages] = useState<(ChatMessage & { at: number })[]>([{ ...greetingMessage(null), at: Date.now() }]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const listRef = useRef<FlatList>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const typedStreamingText = useTypewriter(streamingText, sending);

  // Restores the previous chat transcript, and reconstructs the model's own follow-up
  // memory (restoreConversationHistory) from that same stored transcript: without this,
  // the visible log looked continuous after reopening the screen (or a full app restart)
  // but the model had no idea any of it happened — the very next message was silently
  // treated as the start of a brand new conversation instead of a real follow-up.
  useEffect(() => {
    Promise.all([loadChatHistory(db), getCompanionName(db)]).then(([stored, name]) => {
      if (stored && stored.length > 0) {
        setMessages(stored);
        restoreConversationHistory(reconstructTurns(stored));
      } else {
        setMessages([{ ...greetingMessage(name), at: Date.now() }]);
      }
      setHistoryLoaded(true);
    }).catch(() => {
      // A failed history load shouldn't leave the screen blank forever.
      setHistoryLoaded(true);
    });
  }, [db]);

  // Guarded by historyLoaded so the initial greeting-only state (before we've even
  // checked kv) never overwrites real stored history with just the greeting.
  useEffect(() => {
    if (!historyLoaded) return;
    saveChatHistory(db, messages);
  }, [db, messages, historyLoaded]);

  // Indexing the app's content for search is a one-time cost (kept once built — see
  // ensureSearchIndexBuilt), but a real one: parsing every EGW book and commentary
  // volume takes a while on a phone. Running it here (as soon as the screen mounts)
  // means it's usually already done by the time someone finishes typing their first
  // question, instead of silently eating that first answer.
  // Deferred via runAfterInteractions so the mount's own interactions (nav transition,
  // an immediate tap) go first instead of competing with the first-ever index build.
  useEffect(() => {
    let cancelled = false;
    const handle = InteractionManager.runAfterInteractions(() => {
      ensureSearchIndexBuilt(db).catch((error) => {
        // This is a proactive background warm-up, not a user-initiated action — if it
        // fails (e.g. the db connection was torn down mid-build by a dev reload), there's
        // no UI to show an error in. askAssistant() calls ensureSearchIndexBuilt again on
        // the next real question and retries cleanly, so just log it instead of leaving
        // it an unhandled rejection (which otherwise surfaces as a scary uncaught error).
        if (!cancelled) console.error('Background search-index build failed', error);
      });
    });
    return () => {
      cancelled = true;
      handle.cancel();
    };
  }, [db]);

  // KeyboardAvoidingView's automatic behaviors are unreliable on Android inside a
  // navigator screen (doubly so in Expo Go, where the manifest-level windowSoftInputMode
  // fix can't apply since it's not our own native build) — measuring the keyboard
  // directly and applying it as bottom padding sidesteps that entirely on both platforms.
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (e) => setKeyboardHeight(e.endCoordinates.height));
    const hideSub = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useLayoutEffect(() => {
    navigation.setOptions({
      // headerTitleAlign is what actually centers this between the left and right edges —
      // Android's Stack default is left-aligned next to the back button, so without this
      // the title sits off-center regardless of how the component itself is styled.
      headerTitleAlign: 'center',
      headerTitle: () => (
        <View style={{ alignItems: 'center' }}>
          <Body style={{ fontFamily: theme.fontFamily.serifBold, fontSize: theme.fontSize.lg, textAlign: 'center' }}>
            Hello C
          </Body>
          <Label style={{ fontSize: 10, letterSpacing: 0.5, textAlign: 'center' }}>BIBLE ASSISTANT</Label>
        </View>
      ),
    });
  }, [navigation, theme]);

  useEffect(() => {
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
  }, [messages, sending, streamingText]);

  const handleCopy = async (id: string, text: string) => {
    await Clipboard.setStringAsync(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1200);
  };

  const handleSend = async () => {
    const question = input.trim();
    if (!question || sending) return;
    setInput('');
    setMessages((prev) => [...prev, { id: newLocalId(), role: 'user', text: question, at: Date.now() }]);
    setSending(true);
    setStreamingText('');
    try {
      await askAssistant(question, db, {
        onToken: setStreamingText,
        onSection: (sectionText, sources) => {
          // A long answer arrives as more than one section — each finished one becomes
          // its own message immediately, and streaming resets for whatever comes next.
          setMessages((prev) => [...prev, { id: newLocalId(), role: 'assistant', text: sectionText, sources, at: Date.now() }]);
          setStreamingText('');
        },
      });
    } catch (error) {
      // Without this, a network or search-index error would leave `sending` stuck true
      // forever — the input never re-enables until the app restarts.
      console.error('AI assistant failed', error);
      setMessages((prev) => [
        ...prev,
        { id: newLocalId(), role: 'assistant', text: 'Something went wrong answering that. Please try again.', at: Date.now() },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <View style={{ flex: 1, paddingBottom: keyboardHeight }}>
        {!GROQ_AVAILABLE && (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              backgroundColor: theme.colors.accentSoft,
              padding: theme.spacing.sm + 2,
              margin: theme.spacing.lg,
              marginBottom: 0,
              borderRadius: theme.radius.md,
            }}
          >
            <Info size={16} color={theme.colors.accent} strokeWidth={1.75} style={{ marginTop: 2 }} />
            <Body style={{ flex: 1, marginLeft: theme.spacing.xs, fontSize: theme.fontSize.sm, color: theme.colors.onAccent }}>
              Hello C isn't configured yet. Please try again later.
            </Body>
          </View>
        )}

        <FlatList
          ref={listRef}
          style={{ flex: 1 }}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.sm }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListFooterComponent={sending ? typedStreamingText ? <AssistantBubble text={typedStreamingText} /> : <ThinkingBubble /> : null}
          ListFooterComponentStyle={{ marginTop: theme.spacing.sm }}
          renderItem={({ item }) => {
            const wide = item.role === 'assistant' && (item.text.includes('|') || /<table/i.test(item.text));
            return (
            <View style={{ alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: wide ? '95%' : '85%', width: wide ? '95%' : undefined }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-end',
                  gap: theme.spacing.xs,
                }}
              >
                {item.role === 'assistant' && (
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: theme.radius.pill,
                      backgroundColor: theme.colors.primarySoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Sparkles size={12} color={theme.colors.primary} strokeWidth={2} />
                  </View>
                )}
                <View
                  style={{
                    backgroundColor: item.role === 'user' ? theme.colors.primary : theme.colors.surfaceMuted,
                    borderRadius: theme.radius.md,
                    borderBottomRightRadius: item.role === 'user' ? 4 : theme.radius.md,
                    borderBottomLeftRadius: item.role === 'assistant' ? 4 : theme.radius.md,
                    padding: theme.spacing.sm + 2,
                    flexShrink: 1,
                    flex: item.role === 'assistant' ? 1 : undefined,
                    alignSelf: item.role === 'assistant' ? 'stretch' : undefined,
                  }}
                >
                  {item.role === 'assistant' ? (
                    <FormattedMessage
                      text={item.text}
                      textColor={theme.colors.text}
                      linkColor={theme.colors.primary}
                      onPressRef={setPopupRef}
                    />
                  ) : (
                    <Body style={{ color: theme.colors.onPrimary, lineHeight: theme.lineHeight.base }}>{item.text}</Body>
                  )}
                </View>
              </View>
              {item.role === 'assistant' && item.sources && item.sources.length > 0 && (
                <SourceChips sources={item.sources} />
              )}
              <View
                style={{
                  flexDirection: item.role === 'user' ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  gap: 4,
                  marginLeft: item.role === 'assistant' ? 32 : 0,
                }}
              >
                <Label style={{ marginTop: 2 }}>{formatTime(new Date(item.at))}</Label>
                {item.role === 'assistant' && (
                  <PressableScale onPress={() => handleCopy(item.id, item.text)} scaleTo={0.85} style={{ padding: 4 }}>
                    {copiedId === item.id ? (
                      <Check size={12} color={theme.colors.success} strokeWidth={2.5} />
                    ) : (
                      <Copy size={12} color={theme.colors.textFaint} strokeWidth={1.75} />
                    )}
                  </PressableScale>
                )}
              </View>
            </View>
            );
          }}
        />

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            padding: theme.spacing.lg,
            paddingTop: theme.spacing.sm,
            gap: theme.spacing.sm,
          }}
        >
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask a question…"
            placeholderTextColor={theme.colors.textFaint}
            multiline
            style={{
              flex: 1,
              maxHeight: 100,
              backgroundColor: theme.colors.surfaceMuted,
              borderRadius: theme.radius.md,
              paddingHorizontal: theme.spacing.sm + 2,
              paddingVertical: theme.spacing.sm,
              color: theme.colors.text,
              fontFamily: theme.fontFamily.sansRegular,
              fontSize: theme.fontSize.base,
            }}
          />
          <IconTip label="Send" onPress={handleSend} style={{ opacity: !input.trim() || sending ? 0.5 : 1 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: theme.radius.pill,
                backgroundColor: theme.colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SendIcon size={18} color={theme.colors.onPrimary} />
            </View>
          </IconTip>
        </View>
      </View>

      <VersePopup reference={popupRef} onClose={() => setPopupRef(null)} />
    </SafeAreaView>
  );
}
