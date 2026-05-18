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
import { supabase } from '../lib/supabase';
import { CoffeeShop } from '../types/database';
import { colors, typography, spacing, radius } from '../constants/theme';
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
      <View style={styles.cardInfo}>
        <Text style={styles.shopName}>{item.name}</Text>
        <Text style={styles.shopLocation}>{item.city}, {item.state}</Text>
        <Text style={styles.shopAddress} numberOfLines={1}>{item.address}</Text>
      </View>
      <View style={styles.actions}>
        {actionLoading === item.id ? (
          <ActivityIndicator color={colors.accent} />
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
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.primary} />
        </TouchableOpacity>
        <View>
          <Text style={styles.title}>Admin Panel</Text>
          <Text style={styles.subtitle}>
            {loading ? '...' : `${pendingShops.length} shop${pendingShops.length !== 1 ? 's' : ''} pending approval`}
          </Text>
        </View>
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
              <Ionicons name="checkmark-circle-outline" size={48} color={colors.border} />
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
  container: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingTop: 60,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backBtn: { padding: spacing.xs },
  title: { fontSize: typography.fontSizes.xl, fontWeight: typography.fontWeights.bold, color: colors.primary },
  subtitle: { fontSize: typography.fontSizes.sm, color: colors.textSecondary },
  list: { padding: spacing.md, gap: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  cardInfo: { gap: 2 },
  shopName: { fontSize: typography.fontSizes.md, fontWeight: typography.fontWeights.semibold, color: colors.primary },
  shopLocation: { fontSize: typography.fontSizes.sm, color: colors.textSecondary },
  shopAddress: { fontSize: typography.fontSizes.xs, color: colors.textMuted },
  actions: { flexDirection: 'row', gap: spacing.sm },
  approveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
  },
  approveBtnText: { color: colors.surface, fontWeight: typography.fontWeights.semibold, fontSize: typography.fontSizes.sm },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.error,
  },
  rejectBtnText: { color: colors.error, fontWeight: typography.fontWeights.semibold, fontSize: typography.fontSizes.sm },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingTop: 80 },
  emptyTitle: { fontSize: typography.fontSizes.lg, fontWeight: typography.fontWeights.semibold, color: colors.primary },
  emptyText: { fontSize: typography.fontSizes.sm, color: colors.textSecondary },
});
