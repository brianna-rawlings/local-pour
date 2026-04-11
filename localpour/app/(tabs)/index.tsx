import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { ReviewWithDetails } from '../../types/database';
import { colors, fonts, typography, spacing, radius, shadows } from '../../constants/theme';
import ReviewCard from '../../components/ReviewCard';
import { Ionicons } from '@expo/vector-icons';

export default function FeedScreen() {
  const [reviews, setReviews] = useState<ReviewWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchFeed = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Get reviews from people the current user follows + their own reviews
    const { data, error } = await supabase
      .from('reviews')
      .select(`
        *,
        profiles:user_id ( id, username, display_name, avatar_url ),
        coffee_shops:shop_id ( id, name, city, state )
      `)
      .or(`user_id.eq.${user.id},user_id.in.(select following_id from follows where follower_id=eq.${user.id})`)
      .order('created_at', { ascending: false })
      .limit(50);

    if (!error && data) {
      setReviews(data as ReviewWithDetails[]);
    }
  }, []);

  useEffect(() => {
    fetchFeed().finally(() => setLoading(false));
  }, [fetchFeed]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFeed();
    setRefreshing(false);
  }, [fetchFeed]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>Daily Drip</Text>
          <Text style={styles.logoSub}>Your coffee feed</Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push('/search')}
          style={styles.findPeopleBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="person-add-outline" size={22} color={colors.primary} />
        </TouchableOpacity>
      </View>
      <FlatList
        data={reviews}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ReviewCard review={item} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
            colors={[colors.accent]}
          />
        }
        contentContainerStyle={reviews.length === 0 ? styles.emptyContainer : styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Text style={styles.emptyIconText}>☕</Text>
            </View>
            <Text style={styles.emptyTitle}>Your feed is empty</Text>
            <Text style={styles.emptyText}>
              Follow other coffee lovers or leave your first review to get started.
            </Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/search')}>
              <Ionicons name="person-add-outline" size={18} color={colors.surface} />
              <Text style={styles.emptyBtnText}>Find People to Follow</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.emptyBtn, styles.emptyBtnOutline]} onPress={() => router.push('/(tabs)/explore')}>
              <Ionicons name="map-outline" size={18} color={colors.primary} />
              <Text style={[styles.emptyBtnText, styles.emptyBtnOutlineText]}>Explore the Map</Text>
            </TouchableOpacity>
          </View>
        }
      />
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
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: 60,
    paddingBottom: spacing.md,
    backgroundColor: colors.background,
    ...shadows.sm,
    shadowOffset: { width: 0, height: 2 },
  },
  findPeopleBtn: {
    padding: spacing.xs,
  },
  logo: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.xxl,
    color: colors.primary,
    letterSpacing: 0.5,
  },
  logoSub: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    marginTop: 1,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  list: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  emptyContainer: {
    flex: 1,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    marginTop: 60,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.accentPale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  emptyIconText: {
    fontSize: 32,
  },
  emptyTitle: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.xl,
    color: colors.primary,
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.base,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 23,
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    marginTop: spacing.sm,
    ...shadows.sm,
  },
  emptyBtnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  emptyBtnText: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.base,
    color: colors.surface,
  },
  emptyBtnOutlineText: {
    color: colors.primary,
  },
});
