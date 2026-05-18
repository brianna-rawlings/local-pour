import { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { ReviewWithDetails, ReviewCommentWithProfile } from '../../types/database';
import { colors, fonts, typography, spacing, radius, shadows } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';

export default function ReviewDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [review, setReview] = useState<ReviewWithDetails | null>(null);
  const [comments, setComments] = useState<ReviewCommentWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState('');
  const [posting, setPosting] = useState(false);
  const [currentUserInitial, setCurrentUserInitial] = useState('?');
  const [currentUserAvatar, setCurrentUserAvatar] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      const uid = user?.id ?? null;
      setCurrentUserId(uid);

      const [reviewRes, commentsRes] = await Promise.all([
        supabase
          .from('reviews')
          .select(`
            *,
            profiles:user_id(id, username, display_name, avatar_url),
            coffee_shops:shop_id(id, name, city, state)
          `)
          .eq('id', id)
          .single(),
        supabase
          .from('review_comments')
          .select(`
            *,
            profiles:user_id(id, username, display_name, avatar_url)
          `)
          .eq('review_id', id)
          .order('created_at', { ascending: true }),
      ]);

      if (reviewRes.data) {
        const r = reviewRes.data as ReviewWithDetails;
        setReview(r);
        setLikeCount(r.like_count);

        if (uid) {
          const { data: likeData } = await supabase
            .from('review_likes')
            .select('user_id')
            .eq('review_id', id)
            .eq('user_id', uid)
            .maybeSingle();
          setLiked(!!likeData);
        }
      }

      if (commentsRes.data) {
        setComments(commentsRes.data as ReviewCommentWithProfile[]);
      }

      setLoading(false);
    }

    load();
  }, [id]);

  const toggleLike = async () => {
    if (!currentUserId) return;

    if (liked) {
      await supabase
        .from('review_likes')
        .delete()
        .match({ user_id: currentUserId, review_id: id });
      setLikeCount((c) => c - 1);
    } else {
      await supabase
        .from('review_likes')
        .insert({ user_id: currentUserId, review_id: id });
      setLikeCount((c) => c + 1);
    }
    setLiked(!liked);
  };

  const postComment = async () => {
    if (!currentUserId || !commentBody.trim()) return;
    setPosting(true);

    const body = commentBody.trim();
    setCommentBody('');

    const { data, error } = await supabase
      .from('review_comments')
      .insert({ review_id: id as string, user_id: currentUserId, body })
      .select(`
        *,
        profiles:user_id(id, username, display_name, avatar_url)
      `)
      .single();

    if (error) {
      Alert.alert('Error', 'Could not post comment.');
      setCommentBody(body);
    } else if (data) {
      setComments((prev) => [...prev, data as ReviewCommentWithProfile]);
      if (review) {
        setReview({ ...review, comment_count: (review.comment_count ?? 0) + 1 });
      }
    }

    setPosting(false);
  };

  const deleteComment = (commentId: string) => {
    Alert.alert('Delete comment', 'Are you sure you want to delete this comment?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase
            .from('review_comments')
            .delete()
            .eq('id', commentId);
          if (error) {
            Alert.alert('Error', 'Could not delete comment.');
          } else {
            setComments((prev) => prev.filter((c) => c.id !== commentId));
            if (review) {
              setReview({
                ...review,
                comment_count: Math.max((review.comment_count ?? 1) - 1, 0),
              });
            }
          }
        },
      },
    ]);
  };

  const formattedDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  if (!review) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Review not found.</Text>
      </View>
    );
  }

  const displayName =
    review.profiles?.display_name ?? review.profiles?.username ?? '?';
  const initial = displayName.charAt(0).toUpperCase();
  const commentCount = review.comment_count ?? comments.length;

  const { data: { user: currentUser } } = { data: { user: null } }; // avatar for input
  // We fetch current user's profile for the input avatar
  const ListHeader = (
    <View>
      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Review</Text>
        <View style={styles.backBtn} />
      </View>

      {/* Review photo */}
      {review.photo_url && (
        <Image
          source={{ uri: review.photo_url }}
          style={styles.reviewPhoto}
          resizeMode="cover"
        />
      )}

      <View style={styles.reviewBody}>
        {/* Shop name */}
        {review.coffee_shops && (
          <TouchableOpacity
            onPress={() => router.push(`/shop/${review.coffee_shops!.id}`)}
            activeOpacity={0.7}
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
          onPress={() =>
            review.profiles?.id && router.push(`/user/${review.profiles.id}`)
          }
          activeOpacity={0.7}
        >
          <View style={styles.avatar}>
            {review.profiles?.avatar_url ? (
              <Image
                source={{ uri: review.profiles.avatar_url }}
                style={styles.avatarImage}
              />
            ) : (
              <Text style={styles.avatarText}>{initial}</Text>
            )}
          </View>
          <View style={styles.authorInfo}>
            <Text style={styles.authorName}>{displayName}</Text>
            <Text style={styles.authorDate}>{formattedDate(review.created_at)}</Text>
          </View>
        </TouchableOpacity>

        {/* Big rating badge */}
        <View style={styles.bigRatingBadge}>
          <Text style={styles.bigRatingNumber}>{review.rating}</Text>
          <Text style={styles.bigRatingDenom}>/10</Text>
        </View>

        {/* Body text */}
        {review.body ? (
          <Text style={styles.reviewText}>{review.body}</Text>
        ) : null}

        {/* Like + comment count row */}
        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.actionBtn} onPress={toggleLike}>
            <Ionicons
              name={liked ? 'heart' : 'heart-outline'}
              size={22}
              color={liked ? '#E05858' : colors.textMuted}
            />
            {likeCount > 0 && (
              <Text style={styles.actionCount}>{likeCount}</Text>
            )}
          </TouchableOpacity>
          <View style={styles.actionBtn}>
            <Ionicons
              name="chatbubble-outline"
              size={20}
              color={colors.textMuted}
            />
            <Text style={styles.actionCount}>{commentCount}</Text>
          </View>
        </View>

        {/* Divider + Comments heading */}
        <View style={styles.divider} />
        <Text style={styles.commentsHeading}>Comments</Text>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <FlatList
        data={comments}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const cDisplayName =
            item.profiles?.display_name ?? item.profiles?.username ?? '?';
          const cInitial = cDisplayName.charAt(0).toUpperCase();
          return (
            <View style={styles.commentRow}>
              <View style={styles.commentAvatar}>
                {item.profiles?.avatar_url ? (
                  <Image
                    source={{ uri: item.profiles.avatar_url }}
                    style={styles.avatarImage}
                  />
                ) : (
                  <Text style={styles.commentAvatarText}>{cInitial}</Text>
                )}
              </View>
              <View style={styles.commentContent}>
                <View style={styles.commentHeader}>
                  <Text style={styles.commentName}>{cDisplayName}</Text>
                  <Text style={styles.commentDate}>
                    {formattedDate(item.created_at)}
                  </Text>
                  {item.user_id === currentUserId && (
                    <TouchableOpacity
                      onPress={() => deleteComment(item.id)}
                      style={styles.deleteBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={14}
                        color={colors.error}
                      />
                    </TouchableOpacity>
                  )}
                </View>
                <Text style={styles.commentBody}>{item.body}</Text>
              </View>
            </View>
          );
        }}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyComments}>
            <Text style={styles.emptyCommentsText}>
              No comments yet. Be the first!
            </Text>
          </View>
        }
      />

      {/* Sticky comment input */}
      <View style={styles.inputBar}>
        <View style={styles.inputAvatar}>
          <Text style={styles.inputAvatarText}>
            {currentUserId ? '?' : '?'}
          </Text>
        </View>
        <TextInput
          style={styles.textInput}
          placeholder="Add a comment..."
          placeholderTextColor={colors.textMuted}
          value={commentBody}
          onChangeText={setCommentBody}
          multiline={false}
          returnKeyType="send"
          onSubmitEditing={postComment}
        />
        <TouchableOpacity
          onPress={postComment}
          disabled={!commentBody.trim() || posting}
          style={[
            styles.sendBtn,
            (!commentBody.trim() || posting) && styles.sendBtnDisabled,
          ]}
        >
          {posting ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <Ionicons
              name="send"
              size={20}
              color={!commentBody.trim() ? colors.border : colors.accent}
            />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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

  // Top bar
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
    width: 36,
    padding: spacing.xs,
  },
  screenTitle: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.xl,
    color: colors.primary,
  },

  // Review photo
  reviewPhoto: {
    width: '100%',
    height: 220,
  },

  // Review body section
  reviewBody: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  shopName: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.base,
    color: colors.textSecondary,
    letterSpacing: 0.2,
  },
  shopLocation: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    marginTop: 2,
  },

  // Author row
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accentPale,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.accentLight,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
  },
  avatarText: {
    fontFamily: fonts.heading,
    color: colors.accent,
    fontSize: typography.fontSizes.base,
  },
  authorInfo: {
    flex: 1,
  },
  authorName: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.base,
    color: colors.primary,
  },
  authorDate: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    marginTop: 1,
  },

  // Big rating badge
  bigRatingBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
    alignSelf: 'flex-start',
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
  },
  bigRatingNumber: {
    fontFamily: fonts.heading,
    fontSize: 36,
    color: colors.surface,
  },
  bigRatingDenom: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.base,
    color: colors.surface,
    opacity: 0.85,
  },

  // Review body text
  reviewText: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.base,
    color: colors.text,
    lineHeight: 23,
  },

  // Actions row
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  actionCount: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textMuted,
  },

  // Divider + comments heading
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginTop: spacing.sm,
  },
  commentsHeading: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.lg,
    color: colors.primary,
    marginTop: spacing.sm,
  },

  // Comment rows
  commentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accentPale,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.accentLight,
    flexShrink: 0,
  },
  commentAvatarText: {
    fontFamily: fonts.heading,
    color: colors.accent,
    fontSize: typography.fontSizes.xs,
  },
  commentContent: {
    flex: 1,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  commentName: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.sm,
    color: colors.primary,
  },
  commentDate: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
    flex: 1,
  },
  deleteBtn: {
    padding: 2,
  },
  commentBody: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.base,
    color: colors.text,
    lineHeight: 21,
    marginTop: 3,
  },

  // Empty state
  emptyComments: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  emptyCommentsText: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.base,
    color: colors.textMuted,
    fontStyle: 'italic',
  },

  // Input bar
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    paddingBottom: Platform.OS === 'ios' ? spacing.lg : spacing.sm,
  },
  inputAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accentPale,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.accentLight,
    flexShrink: 0,
  },
  inputAvatarText: {
    fontFamily: fonts.heading,
    color: colors.accent,
    fontSize: typography.fontSizes.xs,
  },
  textInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.base,
    color: colors.text,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 38,
  },
  sendBtn: {
    padding: spacing.xs,
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
});
