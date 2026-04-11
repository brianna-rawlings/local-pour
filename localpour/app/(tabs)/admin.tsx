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
import { CoffeeShop } from '../../types/database';
import { colors, fonts, typography, spacing, radius, shadows } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';

export default function AdminScreen() {
  const [pendingShops, setPendingShops] = useState<CoffeeShop[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchPending = useCallback(async () => {
    const { data } = await supabase
      .from('coffee_shops')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });
    if (data) setPendingShops(data as CoffeeShop[]);
  }, []);

  useEffect(() => {
    fetchPending().finally(() => setLoading(false));
  }, []);

  const approve = async (shop: CoffeeShop) => {
    setActionLoading(shop.id);
    const { error } = await supabase
      .from('coffee_shops')
      .update({ status: 'approved' })
      .eq('id', shop.id);
    if (!error) setPendingShops(prev => prev.filter(s => s.id !== shop.id));
    else Alert.alert('Error', error.message);
    setActionLoading(null);
  };

  const reject = async (shop: CoffeeShop) => {
    Alert.alert(
      'Reject shop',
      `Remove "${shop.name}" permanently?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(shop.id);
            const { error } = await supabase
              .from('coffee_shops')
              .update({ status: 'rejected' })
              .eq('id', shop.id);
            if (!error) setPendingShops(prev => prev.filter(s => s.id !== shop.id));
            else Alert.alert('Error', error.message);
            setActionLoading(null);
          },
        },
      ]
    );
  };

  const renderShop = ({ item }: { item: CoffeeShop }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardInfo}>
          <Text style={styles.shopName}>{item.name}</Text>
          <Text style={styles.shopLocation}>{item.city}, {item.state}</Text>
          <Text style={styles.shopAddress} numberOfLines={1}>{item.address}</Text>
        </View>
        <View style={styles.pendingBadge}>
          <Text style={styles.pendingBadgeText}>Pending</Text>
        </View>
      </View>
      <View style={styles.actions}>
        {actionLoading === item.id ? (
          <View style={styles.actionLoading}>
            <ActivityIndicator color={colors.accent} />
          </View>
        ) : (
          <>
            <TouchableOpacity style={styles.approveBtn} onPress={() => approve(item)}>
              <Ionicons name="checkmark" size={18} color={colors.surface} />
              <Text style={styles.approveBtnText}>Approve</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.rejectBtn} onPress={() => reject(item)}>
              <Ionicons name="close" size={18} color={colors.error} />
              <Text style={styles.rejectBtnText}>Reject</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.primary} />
        </TouchableOpacity>
        <View style={styles.headerTitle}>
          <Text style={styles.title}>Admin Panel</Text>
          {!loading && (
            <View style={[
              styles.countBadge,
              pendingShops.length === 0 && styles.countBadgeEmpty,
            ]}>
              <Text style={[
                styles.countBadgeText,
                pendingShops.length === 0 && styles.countBadgeTextEmpty,
              ]}>
                {pendingShops.length}
              </Text>
            </View>
          )}
        </View>
        <Text style={styles.subtitle}>
          {loading ? 'Loading...' : `${pendingShops.length} shop${pendingShops.length !== 1 ? 's' : ''} pending approval`}
        </Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.accent} size="large" />
        </View>
      ) : (
        <FlatList
          data={pendingShops}
          keyExtractor={item => item.id}
          renderItem={renderShop}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Ionicons name="checkmark-circle-outline" size={40} color={colors.accent} />
              </View>
              <Text style={styles.emptyTitle}>All caught up!</Text>
              <Text style={styles.emptyText}>No shops waiting for approval.</Text>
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
    paddingHorizontal: spacing.md,
    paddingTop: 60,
    paddingBottom: spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 2,
  },
  backBtn: {
    marginBottom: spacing.xs,
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.xxl,
    color: colors.primary,
    letterSpacing: 0.3,
  },
  countBadge: {
    backgroundColor: colors.accent,
    borderRadius: radius.full,
    minWidth: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  countBadgeEmpty: {
    backgroundColor: colors.surfaceAlt,
  },
  countBadgeText: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.sm,
    color: colors.surface,
  },
  countBadgeTextEmpty: {
    color: colors.textMuted,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  list: {
    padding: spacing.md,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
    ...shadows.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  cardInfo: { flex: 1, gap: 2 },
  shopName: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.md,
    color: colors.primary,
  },
  shopLocation: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
  },
  shopAddress: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.xs,
    color: colors.textMuted,
  },
  pendingBadge: {
    backgroundColor: colors.accentPale,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: colors.accentLight,
  },
  pendingBadgeText: {
    fontFamily: fonts.bodySemibold,
    fontSize: typography.fontSizes.xs,
    color: colors.accent,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  actionLoading: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  approveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.success,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
  },
  approveBtnText: {
    fontFamily: fonts.bodySemibold,
    color: colors.surface,
    fontSize: typography.fontSizes.sm,
  },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.error,
  },
  rejectBtnText: {
    fontFamily: fonts.bodySemibold,
    color: colors.error,
    fontSize: typography.fontSizes.sm,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: 80,
    paddingHorizontal: spacing.xl,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.accentPale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  emptyTitle: {
    fontFamily: fonts.heading,
    fontSize: typography.fontSizes.lg,
    color: colors.primary,
  },
  emptyText: {
    fontFamily: fonts.body,
    fontSize: typography.fontSizes.sm,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
