import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { CoffeeShop, ReviewWithDetails } from '../../types/database';
import { colors, fonts, typography, spacing, radius, shadows } from '../../constants/theme';
import ReviewCard from '../../components/ReviewCard';
import { Ionicons } from '@expo/vector-icons';

export default function ShopDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [shop, setShop] = useState<CoffeeShop | null>(null);
  const [reviews, setReviews] = useState<ReviewWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [shopRes, reviewsRes, userRes] = await Promise.all([
      supabase.from('coffee_shops').select('*').eq('id', id).single(),
      supabase.from('reviews').select(`
        *,
        profiles:user_id ( id, username, display_name, avatar_url ),
        coffee_shops:shop_id ( id, name, city, state )
      `).eq('shop_id', id).order('created_at', { ascending: false }),
      supabase.auth.getUser(),
    ]);

    if (shopRes.data) setShop(shopRes.data);
    if (reviewsRes.data) setReviews(reviewsRes.data as ReviewWithDetails[]);

    if (userRes.data.user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('is_admin')
        .eq('id', userRes.data.user.id)
        .single();
      if (profile?.is_admin) setIsAdmin(true);
    }
  }, [id]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const deleteShop = () => {
    Alert.alert(
      'Delete shop',
      `Permanently delete "${shop?.name}" and all its reviews?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            const { error } = await supabase.from('coffee_shops').delete().eq('id', id);
            if (error) {
              Alert.alert('Error', error.message);
              setDeleting(false);
            } else {
              router.replace('/(tabs)/explore');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  if (!shop) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Shop not found.</Text>
      </View>
    );
  }

  const ListHeader = (
    <View>
      {/* Back + admin controls */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.primary} />
        </TouchableOpacity>
        {isAdmin && (
          <TouchableOpacity style={styles.deleteBtn} onPress={deleteShop} disabled={deleting}>
            {deleting ? (
              <ActivityIndicator size="small" color={colors.error} />
            ) : (
              <>
                <Ionicons name="trash-outline" size={16} color={colors.error} />
                <Text style={styles.deleteBtnText}>Delete</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.shopHeader}>
        {/* Shop name */}
        <Text style={styles.shopName}>{shop.name}</Text>
        <Text style={styles.shopLocation}>{shop.city}, {shop.state}</Text>
        <Text style={styles.shopAddress}>{shop.address}</Text>

        {/* Rating row */}
        <View style={styles.ratingRow}>
          {shop.avg_rating != null ? (
            <View style={styles.ratingBlock}>
              <View style={styles.ratingBadge}>
                <Text style={styles.ratingNumber}>{shop.avg_rating.toFixed(1)}</Text>
                <Text style={styles.ratingDenom}>/10</Text>
              </View>
              <Text style={styles.reviewCount}>
                {shop.review_count} {shop.review_count === 1 ? 'review' : 'reviews'}
              </Text>
            </View>
          ) : (
            <Text style={styles.noRating}>No reviews yet — be the first!</Text>
          )}
        </View>

        {/* Leave a review button */}
        <TouchableOpacity style={styles.reviewBtn} onPress={() => router.push({ pathname: '/(tabs)/review', params: { shopId: id } })}>
          <Ionicons name="pencil-outline" size={18} color={colors.surface} />
          <Text style={styles.reviewBtnText}>Leave a Review</Text>
        </TouchableOpacity>
      </View>

      {/* Divider & heading */}
      {reviews.length > 0 && (
        <View style={styles.reviewsSection}>
          <Text style={styles.reviewsHeading}>Reviews</Text>
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={reviews}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ReviewCard review={item} hideShopName />}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No reviews yet. Be the first to leave one!</Text>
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
  errorText: {
    fontFamily: fonts.body,
    color: colors.textSecondary,
  },
  list: {
    paddingBottom: spacing.xl,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: 60,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  backBtn: {
    padding: spacing.xs,
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: radius.md,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  deleteBtnText: {
    fontFamily: fonts.body,
    color: colors.error,
    fontSize: typography.fontSizes.sm,
  },
  shopHeader: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  shopName: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.xxl,
    color: colors.primary,
    lineHeight: 38,
    letterSpacing: 0.3,
  },
  shopLocation: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.base,
    color: colors.textSecondary,
  },
  shopAddress: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textMuted,
  },
  ratingRow: {
    marginTop: spacing.sm,
  },
  ratingBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
    backgroundColor: colors.accent,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  ratingNumber: {
    fontFamily: fonts.heading,
    fontSize: 36,
    color: colors.surface,
  },
  ratingDenom: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.md,
    color: colors.surface,
    opacity: 0.85,
  },
  reviewCount: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.base,
    color: colors.textSecondary,
  },
  noRating: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.base,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  reviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
    ...shadows.md,
  },
  reviewBtnText: {
    fontFamily: fonts.bodySemibold,
    color: colors.surface,
    fontSize: typography.fontSizes.md,
    letterSpacing: 0.2,
  },
  reviewsSection: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginHorizontal: spacing.md,
  },
  reviewsHeading: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.lg,
    color: colors.primary,
  },
  empty: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: fonts.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
