import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, SectionList, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Swipeable } from 'react-native-gesture-handler';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { MotiView } from 'moti';
import {
  Archive,
  MoreVertical,
  NotebookPen,
  Pin,
  Search as SearchIcon,
  Trash2,
  X,
} from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { deleteNote, getNotes, Note, toggleNoteArchived, toggleNotePinned } from '@/database/notes';
import { HIGHLIGHT_HEX } from '@/database/highlights';
import { PressableScale } from '@/components/ui/PressableScale';
import { MorphFab } from '@/components/ui/MorphFab';
import { AdaptiveContent } from '@/components/ui/AdaptiveContent';
import { FLOATING_TAB_SCROLL_PADDING } from '@/hooks/useTabBarVisibility';
import { Body, Heading, Label } from '@/components/ui/Typography';

function dayKey(date: Date): number {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
}

function groupByDate(notes: Note[]): { title: string; data: Note[] }[] {
  const today = dayKey(new Date());
  const yesterday = today - 86400000;
  const weekAgo = today - 7 * 86400000;
  const buckets: Record<string, Note[]> = { Today: [], Yesterday: [], 'Previous 7 Days': [], Earlier: [] };
  for (const note of notes) {
    const t = dayKey(new Date(note.created_date));
    if (t === today) buckets.Today.push(note);
    else if (t === yesterday) buckets.Yesterday.push(note);
    else if (t > weekAgo) buckets['Previous 7 Days'].push(note);
    else buckets.Earlier.push(note);
  }
  return Object.entries(buckets)
    .filter(([, data]) => data.length > 0)
    .map(([title, data]) => ({ title, data }));
}

export default function NotesListScreen() {
  const theme = useTheme();
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [menuNote, setMenuNote] = useState<Note | null>(null);

  const refresh = useCallback(() => {
    getNotes(db, { search, archived: showArchived })
      .then(setNotes)
      .catch(() => {});
  }, [db, search, showArchived]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <PressableScale
            onPress={() => {
              if (searchOpen) {
                setSearch('');
                setSearchOpen(false);
              } else {
                setSearchOpen(true);
              }
            }}
            style={{ padding: theme.spacing.xs }}
          >
            {searchOpen ? (
              <X size={22} color={theme.colors.text} />
            ) : (
              <SearchIcon size={22} color={theme.colors.text} strokeWidth={1.75} />
            )}
          </PressableScale>
          <PressableScale onPress={() => setHeaderMenuOpen(true)} style={{ padding: theme.spacing.xs }}>
            <MoreVertical size={22} color={theme.colors.text} strokeWidth={1.75} />
          </PressableScale>
        </View>
      ),
    });
  }, [navigation, theme, searchOpen]);

  const pinned = useMemo(() => notes.filter((n) => n.pinned), [notes]);
  const unpinned = useMemo(() => notes.filter((n) => !n.pinned), [notes]);
  const sections = useMemo(() => {
    const dateSections = groupByDate(unpinned);
    return pinned.length ? [{ title: 'Pinned', data: pinned }, ...dateSections] : dateSections;
  }, [pinned, unpinned]);

  const handlePin = async (note: Note) => {
    try {
      await toggleNotePinned(db, note.id);
      refresh();
    } catch (error) {
      console.error('Failed to pin note', error);
    }
  };
  const handleDelete = async (note: Note) => {
    try {
      await deleteNote(db, note.id);
      refresh();
    } catch (error) {
      console.error('Failed to delete note', error);
    }
  };
  const handleArchive = async (note: Note) => {
    try {
      await toggleNoteArchived(db, note.id);
      refresh();
    } catch (error) {
      console.error('Failed to toggle note archive', error);
    }
  };

  const renderCard = (item: Note) => {
    const cardBg = item.color ? HIGHLIGHT_HEX[theme.scheme][item.color] : theme.colors.surface;
    const card = (
      <PressableScale
        onPress={() => router.push({ pathname: '/notes/[id]', params: { id: String(item.id) } })}
        onLongPress={() => setMenuNote(item)}
        scaleTo={0.99}
      >
        <View
          style={{
            backgroundColor: cardBg,
            borderRadius: theme.radius.lg,
            overflow: 'hidden',
            ...theme.shadow.subtle,
          }}
        >
          {!!item.image_uri && (
            <Image source={{ uri: item.image_uri }} style={{ width: '100%', height: 100 }} resizeMode="cover" />
          )}
          <View style={{ padding: theme.spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
              {!!item.pinned && (
                <Pin size={12} color={theme.colors.accent} fill={theme.colors.accent} style={{ marginRight: 6 }} />
              )}
              <Body style={{ flex: 1, fontFamily: theme.fontFamily.sansSemiBold }} numberOfLines={1}>
                {item.title || 'Untitled'}
              </Body>
            </View>
            {!!item.content && (
              <Body style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }} numberOfLines={2}>
                {item.content}
              </Body>
            )}
            {!!item.linked_verse && (
              <Label style={{ color: theme.colors.primary, marginTop: theme.spacing.xs }} numberOfLines={1}>
                {item.linked_verse}
              </Label>
            )}
          </View>
        </View>
      </PressableScale>
    );

    return (
      <Swipeable
        renderRightActions={() => (
          <View style={{ flexDirection: 'row' }}>
            <PressableScale onPress={() => handlePin(item)}>
              <View
                style={{
                  width: 72,
                  height: '100%',
                  backgroundColor: theme.colors.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: theme.radius.md,
                  marginLeft: theme.spacing.xs,
                }}
              >
                <Pin
                  size={18}
                  color={theme.colors.onAccent ?? '#fff'}
                  fill={item.pinned ? theme.colors.onAccent ?? '#fff' : 'transparent'}
                />
                <Label style={{ color: theme.colors.onAccent ?? '#fff', marginTop: 2 }}>
                  {item.pinned ? 'Unpin' : 'Pin'}
                </Label>
              </View>
            </PressableScale>
            <PressableScale onPress={() => handleDelete(item)}>
              <View
                style={{
                  width: 72,
                  height: '100%',
                  backgroundColor: theme.colors.danger,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: theme.radius.md,
                  marginLeft: theme.spacing.xs,
                }}
              >
                <Trash2 size={18} color="#fff" />
                <Label style={{ color: '#fff', marginTop: 2 }}>Delete</Label>
              </View>
            </PressableScale>
          </View>
        )}
      >
        {card}
      </Swipeable>
    );
  };

  const menuItem = (icon: React.ReactNode, label: string, onPress: () => void, danger?: boolean) => (
    <PressableScale onPress={onPress} scaleTo={0.99}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: theme.spacing.md }}>
        {icon}
        <Body
          style={{
            marginLeft: theme.spacing.sm,
            fontFamily: theme.fontFamily.sansMedium,
            color: danger ? theme.colors.danger : theme.colors.text,
          }}
        >
          {label}
        </Body>
      </View>
    </PressableScale>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={[]}>
      {searchOpen ? (
        <MotiView
          from={{ opacity: 0, translateY: -8, height: 0 }}
          animate={{ opacity: 1, translateY: 0, height: 56 }}
          transition={{ type: 'timing', duration: 220 }}
          style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.sm, overflow: 'hidden' }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: theme.colors.surface,
              borderRadius: theme.radius.lg,
              paddingHorizontal: theme.spacing.sm,
              ...theme.shadow.subtle,
            }}
          >
            <SearchIcon size={18} color={theme.colors.textFaint} />
            <TextInput
              autoFocus
              value={search}
              onChangeText={setSearch}
              placeholder="Search notes"
              placeholderTextColor={theme.colors.textFaint}
              style={{
                flex: 1,
                padding: theme.spacing.sm,
                color: theme.colors.text,
                fontFamily: theme.fontFamily.sansRegular,
                fontSize: theme.fontSize.base,
              }}
            />
          </View>
        </MotiView>
      ) : null}

      <AdaptiveContent style={{ flex: 1 }}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: theme.spacing.lg, paddingTop: theme.spacing.sm, paddingBottom: FLOATING_TAB_SCROLL_PADDING }}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', marginTop: theme.spacing.xxl, gap: theme.spacing.sm }}>
            <NotebookPen size={32} color={theme.colors.textFaint} strokeWidth={1.5} />
            <Heading style={{ fontSize: theme.fontSize.md }}>
              {showArchived ? 'No archived notes' : 'No notes yet'}
            </Heading>
            {!showArchived && (
              <Body style={{ color: theme.colors.textMuted, textAlign: 'center' }}>
                Tap the + button to write your first note.
              </Body>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Label style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.xs, fontSize: theme.fontSize.sm }}>
            {section.title}
          </Label>
        )}
        renderItem={({ item }) => <View style={{ marginBottom: theme.spacing.sm }}>{renderCard(item)}</View>}
      />
      </AdaptiveContent>

      <MorphFab onAction={() => router.push({ pathname: '/notes/[id]', params: { id: 'new' } })} />

      <Modal visible={headerMenuOpen} transparent animationType="fade" onRequestClose={() => setHeaderMenuOpen(false)}>
        <Pressable style={{ flex: 1 }} onPress={() => setHeaderMenuOpen(false)}>
          <View
            style={{
              position: 'absolute',
              top: insets.top + 44,
              right: theme.spacing.md,
              minWidth: 200,
              backgroundColor: theme.colors.surfaceElevated ?? theme.colors.surface,
              borderRadius: theme.radius.lg,
              paddingVertical: theme.spacing.xs,
              ...theme.shadow.floating,
            }}
          >
            {menuItem(
              <Archive
                size={20}
                color={showArchived ? theme.colors.primary : theme.colors.text}
                strokeWidth={1.75}
              />,
              showArchived ? 'Show notes' : 'Archive',
              () => {
                setShowArchived((v) => !v);
                setHeaderMenuOpen(false);
              }
            )}
          </View>
        </Pressable>
      </Modal>

      <Modal visible={!!menuNote} transparent animationType="fade" onRequestClose={() => setMenuNote(null)}>
        <Pressable style={{ flex: 1 }} onPress={() => setMenuNote(null)}>
          <Pressable
            style={{
              marginTop: 'auto',
              backgroundColor: theme.colors.background,
              borderTopLeftRadius: theme.radius.xl,
              borderTopRightRadius: theme.radius.xl,
              padding: theme.spacing.lg,
              paddingBottom: theme.spacing.xl,
              gap: theme.spacing.xs,
            }}
          >
            {menuNote && (
              <>
                {menuItem(
                  <Pin
                    size={20}
                    color={menuNote.pinned ? theme.colors.accent : theme.colors.text}
                    fill={menuNote.pinned ? theme.colors.accent : 'transparent'}
                    strokeWidth={1.75}
                  />,
                  menuNote.pinned ? 'Unpin' : 'Pin',
                  () => {
                    handlePin(menuNote);
                    setMenuNote(null);
                  }
                )}
                {menuItem(
                  <Archive size={20} color={theme.colors.text} strokeWidth={1.75} />,
                  menuNote.archived ? 'Unarchive' : 'Archive',
                  () => {
                    handleArchive(menuNote);
                    setMenuNote(null);
                  }
                )}
                {menuItem(
                  <Trash2 size={20} color={theme.colors.danger} strokeWidth={1.75} />,
                  'Delete',
                  () => {
                    handleDelete(menuNote);
                    setMenuNote(null);
                  },
                  true
                )}
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
