import { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { colors, fonts, typography, spacing, radius, shadows } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';

type ConnectionProfile = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

export default function ConnectionsScreen() {
  const { id, type } = useLocalSearchParams<{ id: string; type: 'followers' | 'following' }>();
  const [profiles, setProfiles] = useState<ConnectionProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const isFollowers = type === 'followers';
  const title = isFollowers ? 'Followers' : 'Following';

  useEffect(() => {
    (async () => {
      setLoading(true);

      if (isFollowers) {
        // People who follow user `id`
        const { data } = await supabase
          .from('follows')
          .select('follower_id, profiles!follows_follower_id_fkey(id, username, display_name, avatar_url)')
          .eq('following_id', id);

        if (data) {
          const extracted: ConnectionProfile[] = data
            .map((row: any) => row.profiles)
            .filter(Boolean);
          setProfiles(extracted);
        }
      } else {
        // People user `id` follows
        const { data } = await supabase
          .from('follows')
          .select('following_id, profiles!follows_following_id_fkey(id, username, display_name, avatar_url)')
          .eq('follower_id', id);

        if (data) {
          const extracted: ConnectionProfile[] = data
            .map((row: any) => row.profiles)
            .filter(Boolean);
          setProfiles(extracted);
        }
      }

      setLoading(false);
    })();
  }, [id, type, isFollowers]);

  const renderItem = ({ item }: { item: ConnectionProfile }) => {
    const displayName = item.display_name ?? item.username ?? '?';
    const initial = displayName.charAt(0).toUpperCase();

    return (
      <TouchableOpacity
        style={styles.row}
        onPress={() => router.push(`/user/${item.id}`)}
        activeOpacity={0.7}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarInitial}>{initial}</Text>
        </View>
        <View style={styles.rowText}>
          <Text style={styles.displayName}>{displayName}</Text>
          <Text style={styles.username}>@{item.username}</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.headerRight} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      ) : (
        <FlatList
          data={profiles}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={profiles.length === 0 ? styles.emptyContainer : styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Ionicons name="people-outline" size={28} color={colors.accent} />
              </View>
              <Text style={styles.emptyTitle}>
                {isFollowers ? 'No followers yet' : 'Not following anyone yet'}
              </Text>
              <Text style={styles.emptyText}>
                {isFollowers
                  ? 'When someone follows this account, they\'ll appear here.'
                  : 'When this account follows someone, they\'ll appear here.'}
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: 60,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: {
    padding: spacing.xs,
  },
  title: {
    flex: 1,
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.xl,
    color: colors.primary,
    textAlign: 'center',
  },
  headerRight: {
    width: 30,
  },
  list: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
  },
  emptyContainer: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderRadius: radius.lg,
    ...shadows.sm,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.accentPale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.lg,
    color: colors.accent,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  displayName: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.base,
    color: colors.primary,
  },
  username: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    marginTop: 60,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.accentPale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  emptyTitle: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.lg,
    color: colors.primary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.base,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
});
