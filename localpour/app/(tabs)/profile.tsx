import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { Profile, ReviewWithDetails } from '../../types/database';
import { colors, typography, spacing, radius } from '../../constants/theme';
import ReviewCard from '../../components/ReviewCard';
import { Ionicons } from '@expo/vector-icons';

export default function ProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [reviews, setReviews] = useState<ReviewWithDetails[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [profileRes, reviewsRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('reviews').select(`
        *,
        profiles:user_id ( id, username, display_name, avatar_url ),
        coffee_shops:shop_id ( id, name, city, state )
      `).eq('user_id', user.id).order('created_at', { ascending: false }),
    ]);

    if (profileRes.data) setProfile(profileRes.data);
    if (reviewsRes.data) setReviews(reviewsRes.data as ReviewWithDetails[]);
  }, []);

  useEffect(() => {
    fetchProfile().finally(() => setLoading(false));
  }, [fetchProfile]);

  const signOut = () => {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  const ListHeader = (
    <View style={styles.profileHeader}>
      <View style={styles.avatarPlaceholder}>
        <Text style={styles.avatarInitial}>
          {profile?.display_name?.charAt(0).toUpperCase() ?? '?'}
        </Text>
      </View>
      <Text style={styles.displayName}>{profile?.display_name ?? profile?.username}</Text>
      <Text style={styles.username}>@{profile?.username}</Text>
      {profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statNumber}>{profile?.review_count ?? 0}</Text>
          <Text style={styles.statLabel}>Reviews</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={styles.statNumber}>{profile?.follower_count ?? 0}</Text>
          <Text style={styles.statLabel}>Followers</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={styles.statNumber}>{profile?.following_count ?? 0}</Text>
          <Text style={styles.statLabel}>Following</Text>
        </View>
      </View>
      {profile?.is_admin && (
        <TouchableOpacity style={styles.adminBtn} onPress={() => router.push('/admin')}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.accent} />
          <Text style={styles.adminBtnText}>Admin Panel</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity style={styles.signOutBtn} onPress={signOut}>
        <Ionicons name="log-out-outline" size={16} color={colors.textSecondary} />
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>
      <Text style={styles.reviewsHeading}>My Reviews</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Profile</Text>
      </View>
      <FlatList
        data={reviews}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ReviewCard review={item} />}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No reviews yet. Go find a great local shop!</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background },
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: 60,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: { fontSize: typography.fontSizes.xl, fontWeight: typography.fontWeights.bold, color: colors.primary },
  list: { paddingBottom: spacing.xl },
  profileHeader: { alignItems: 'center', padding: spacing.xl, gap: spacing.sm },
  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  avatarInitial: { fontSize: typography.fontSizes.xxl, fontWeight: typography.fontWeights.bold, color: colors.surface },
  displayName: { fontSize: typography.fontSizes.xl, fontWeight: typography.fontWeights.bold, color: colors.primary },
  username: { fontSize: typography.fontSizes.base, color: colors.textSecondary },
  bio: { fontSize: typography.fontSizes.base, color: colors.textSecondary, textAlign: 'center' },
  stats: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.sm },
  stat: { alignItems: 'center' },
  statNumber: { fontSize: typography.fontSizes.xl, fontWeight: typography.fontWeights.bold, color: colors.primary },
  statLabel: { fontSize: typography.fontSizes.xs, color: colors.textMuted, textTransform: 'uppercase' },
  statDivider: { width: 1, height: 32, backgroundColor: colors.border },
  adminBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm },
  adminBtnText: { color: colors.accent, fontSize: typography.fontSizes.sm, fontWeight: typography.fontWeights.semibold },
  signOutBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm },
  signOutText: { color: colors.textSecondary, fontSize: typography.fontSizes.sm },
  reviewsHeading: {
    alignSelf: 'flex-start',
    fontSize: typography.fontSizes.md,
    fontWeight: typography.fontWeights.semibold,
    color: colors.primary,
    marginTop: spacing.md,
  },
  empty: { padding: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textMuted, textAlign: 'center' },
});
