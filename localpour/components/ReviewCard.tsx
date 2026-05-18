import { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, Share } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../lib/supabase';
import { ReviewWithDetails } from '../types/database';
import { colors, fonts, typography, spacing, radius, shadows } from '../constants/theme';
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

  const displayName = review.profiles?.display_name ?? review.profiles?.username ?? '?';
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <View style={styles.card}>
      {/* Full-bleed photo at top */}
      {review.photo_url && (
        <Image source={{ uri: review.photo_url }} style={styles.photo} resizeMode="cover" />
      )}

      <View style={styles.cardBody}>
        {/* Shop name link */}
        {!hideShopName && review.coffee_shops && (
          <TouchableOpacity
            onPress={() => router.push(`/shop/${review.coffee_shops!.id}`)}
            style={styles.shopLink}
          >
            <Text style={styles.shopName}>{review.coffee_shops.name}</Text>
            <Text style={styles.shopLocation}>
              {review.coffee_shops.city}, {review.coffee_shops.state}
            </Text>
          </TouchableOpacity>
        )}

        {/* Author row */}
        <TouchableOpacity
          style={styles.authorRow}
          onPress={() => review.profiles?.id && router.push(`/user/${review.profiles.id}`)}
          activeOpacity={0.7}
        >
          <View style={styles.avatar}>
            {review.profiles?.avatar_url ? (
              <Image source={{ uri: review.profiles.avatar_url }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{initial}</Text>
            )}
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.displayName}>{displayName}</Text>
            <Text style={styles.date}>{formattedDate}</Text>
          </View>
          <View style={styles.ratingBadge}>
            <Text style={styles.ratingText}>{review.rating}</Text>
            <Text style={styles.ratingDenom}>/10</Text>
          </View>
        </TouchableOpacity>

        {/* Body */}
        {review.body ? <Text style={styles.body}>{review.body}</Text> : null}

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.commentsLink}
            onPress={() => router.push(`/review-detail/${review.id}`)}
          >
            <Ionicons name="chatbubble-outline" size={16} color={colors.textMuted} />
            <Text style={styles.commentsLinkText}>
              {(review.comment_count ?? 0) > 0
                ? `${review.comment_count} comment${review.comment_count === 1 ? '' : 's'}`
                : 'Add a comment'}
            </Text>
          </TouchableOpacity>
          <View style={styles.footerRight}>
            <TouchableOpacity
              style={styles.likeBtn}
              onPress={() => Share.share({
                message: `Check out this review of ${review.coffee_shops?.name} on Daily Drip!\n\n${review.body ? `"${review.body}"\n\n` : ''}${displayName} gave it ${review.rating}/10 ☕`,
              })}
            >
              <Ionicons name="share-outline" size={20} color={colors.textMuted} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.likeBtn} onPress={toggleLike}>
              <Ionicons
                name={liked ? 'heart' : 'heart-outline'}
                size={20}
                color={liked ? '#E05858' : colors.textMuted}
              />
              {likeCount > 0 && <Text style={styles.likeCount}>{likeCount}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    marginVertical: spacing.sm,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadows.md,
  },
  photo: {
    width: '100%',
    height: 220,
  },
  cardBody: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  shopLink: {
    paddingBottom: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    marginBottom: spacing.xs,
  },
  shopName: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.sm,
    color: colors.accent,
    letterSpacing: 0.2,
  },
  shopLocation: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    marginTop: 1,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accentPale,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.accentLight,
  },
  avatarText: {
    fontFamily: fonts.heading,
    color: colors.accent,
    fontSize: typography.fontSizes.base,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
  },
  userInfo: {
    flex: 1,
  },
  displayName: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.base,
    color: colors.primary,
  },
  date: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    marginTop: 1,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 1,
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ratingText: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.md,
    color: colors.surface,
  },
  ratingDenom: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.surface,
    opacity: 0.85,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.base,
    color: colors.text,
    lineHeight: 23,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  commentsLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  commentsLinkText: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textMuted,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  likeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.xs,
  },
  likeCount: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textMuted,
  },
});
