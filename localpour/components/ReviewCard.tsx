import { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { ReviewWithDetails } from '../types/database';
import { colors, typography, spacing, radius } from '../constants/theme';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  review: ReviewWithDetails;
  hideShopName?: boolean;
}

export default function ReviewCard({ review, hideShopName }: Props) {
  const [liked, setLiked] = useState(review.liked_by_me ?? false);
  const [likeCount, setLikeCount] = useState(review.like_count);

  const toggleLike = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    if (liked) {
      await supabase.from('review_likes').delete().match({ user_id: user.id, review_id: review.id });
      setLikeCount((c) => c - 1);
    } else {
      await supabase.from('review_likes').insert({ user_id: user.id, review_id: review.id });
      setLikeCount((c) => c + 1);
    }
    setLiked(!liked);
  };

  const formattedDate = new Date(review.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.cardHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(review.profiles?.display_name ?? review.profiles?.username ?? '?').charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.displayName}>{review.profiles?.display_name ?? review.profiles?.username}</Text>
          <Text style={styles.username}>@{review.profiles?.username}</Text>
        </View>
        <View style={styles.ratingBadge}>
          <Text style={styles.ratingText}>{review.rating}</Text>
          <Text style={styles.ratingDenom}>/10</Text>
        </View>
      </View>

      {/* Shop name (shown in feed, hidden on shop detail page) */}
      {!hideShopName && review.coffee_shops && (
        <TouchableOpacity onPress={() => router.push(`/shop/${review.coffee_shops.id}`)}>
          <Text style={styles.shopName}>
            {review.coffee_shops.name} · <Text style={styles.shopLocation}>{review.coffee_shops.city}, {review.coffee_shops.state}</Text>
          </Text>
        </TouchableOpacity>
      )}

      {/* Photo */}
      {review.photo_url && (
        <Image source={{ uri: review.photo_url }} style={styles.photo} resizeMode="cover" />
      )}

      {/* Body */}
      {review.body ? <Text style={styles.body}>{review.body}</Text> : null}

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.date}>{formattedDate}</Text>
        <TouchableOpacity style={styles.likeBtn} onPress={toggleLike}>
          <Ionicons
            name={liked ? 'heart' : 'heart-outline'}
            size={18}
            color={liked ? colors.error : colors.textMuted}
          />
          {likeCount > 0 && <Text style={styles.likeCount}>{likeCount}</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.surface, fontWeight: typography.fontWeights.bold, fontSize: typography.fontSizes.md },
  userInfo: { flex: 1 },
  displayName: { fontSize: typography.fontSizes.base, fontWeight: typography.fontWeights.semibold, color: colors.primary },
  username: { fontSize: typography.fontSizes.xs, color: colors.textMuted },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 1,
    backgroundColor: colors.accent,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  ratingText: { fontSize: typography.fontSizes.md, fontWeight: typography.fontWeights.bold, color: colors.surface },
  ratingDenom: { fontSize: typography.fontSizes.xs, color: colors.surface, opacity: 0.8 },
  shopName: { fontSize: typography.fontSizes.sm, fontWeight: typography.fontWeights.medium, color: colors.accent },
  shopLocation: { fontWeight: typography.fontWeights.regular, color: colors.textSecondary },
  photo: { width: '100%', height: 200, borderRadius: radius.sm },
  body: { fontSize: typography.fontSizes.base, color: colors.text, lineHeight: 22 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xs },
  date: { fontSize: typography.fontSizes.xs, color: colors.textMuted },
  likeBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  likeCount: { fontSize: typography.fontSizes.sm, color: colors.textMuted },
});
