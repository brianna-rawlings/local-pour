import { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, ActivityIndicator, TouchableOpacity, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { CoffeeShop, ReviewWithDetails } from '../../types/database';
import { colors, typography, spacing, radius } from '../../constants/theme';
import ReviewCard from '../../components/ReviewCard';
import { Ionicons } from '@expo/vector-icons';

export default function ShopDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [shop, setShop] = useState<CoffeeShop | null>(null);
  const [reviews, setReviews] = useState<ReviewWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    async function load() {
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

      setLoading(false);
    }
    load();
  }, [id]);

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
    return <View style={styles.centered}><ActivityIndicator color={colors.accent} size="large" /></View>;
  }

  if (!shop) {
    return <View style={styles.centered}><Text style={styles.errorText}>Shop not found.</Text></View>;
  }

  const ListHeader = (
    <View style={styles.shopHeader}>
      {/* Top row: back + admin delete */}
      <View style={styles.topRow}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.primary} />
        </TouchableOpacity>
        {isAdmin && (
          <TouchableOpacity style={styles.deleteBtn} onPress={deleteShop} disabled={deleting}>
            {deleting
              ? <ActivityIndicator size="small" color={colors.error} />
              : <><Ionicons name="trash-outline" size={16} color={colors.error} /><Text style={styles.deleteBtnText}>Delete Shop</Text></>
            }
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.shopName}>{shop.name}</Text>
      <Text style={styles.shopLocation}>{shop.city}, {shop.state}</Text>
      <Text style={styles.shopAddress}>{shop.address}</Text>

      <View style={styles.ratingRow}>
        {shop.avg_rating != null ? (
          <>
            <View style={styles.ratingBadge}>
              <Text style={styles.ratingNumber}>{shop.avg_rating.toFixed(1)}</Text>
              <Text style={styles.ratingDenom}>/10</Text>
            </View>
            <Text style={styles.reviewCount}>{shop.review_count} {shop.review_count === 1 ? 'review' : 'reviews'}</Text>
          </>
        ) : (
          <Text style={styles.noRating}>No reviews yet — be the first!</Text>
        )}
      </View>

      <TouchableOpacity style={styles.reviewBtn} onPress={() => router.push('/review')}>
        <Ionicons name="add" size={18} color={colors.surface} />
        <Text style={styles.reviewBtnText}>Leave a Review</Text>
      </TouchableOpacity>

      {reviews.length > 0 && <Text style={styles.reviewsHeading}>Reviews</Text>}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={reviews}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ReviewCard review={item} />}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={styles.list}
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
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  errorText: { color: colors.textSecondary },
  list: { paddingBottom: spacing.xl },
  shopHeader: { padding: spacing.md, gap: spacing.sm },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  backBtn: {},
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
  deleteBtnText: { color: colors.error, fontSize: typography.fontSizes.sm, fontWeight: typography.fontWeights.medium },
  shopName: { fontSize: typography.fontSizes.xxl, fontWeight: typography.fontWeights.bold, color: colors.primary },
  shopLocation: { fontSize: typography.fontSizes.base, color: colors.textSecondary },
  shopAddress: { fontSize: typography.fontSizes.sm, color: colors.textMuted },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  ratingBadge: { flexDirection: 'row', alignItems: 'baseline', gap: 2, backgroundColor: colors.accent, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  ratingNumber: { fontSize: typography.fontSizes.xxl, fontWeight: typography.fontWeights.bold, color: colors.surface },
  ratingDenom: { fontSize: typography.fontSizes.md, color: colors.surface, opacity: 0.8 },
  reviewCount: { fontSize: typography.fontSizes.base, color: colors.textSecondary },
  noRating: { fontSize: typography.fontSizes.base, color: colors.textMuted, fontStyle: 'italic' },
  reviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
  },
  reviewBtnText: { color: colors.surface, fontWeight: typography.fontWeights.semibold, fontSize: typography.fontSizes.base },
  reviewsHeading: { fontSize: typography.fontSizes.md, fontWeight: typography.fontWeights.semibold, color: colors.primary, marginTop: spacing.md },
  empty: { padding: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textMuted, textAlign: 'center' },
});
