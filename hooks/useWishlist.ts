'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

const LOCAL_WISHLIST_KEY = 'bgh_wishlist_v1';

export function useWishlist() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      if (user && isSupabaseConfigured()) {
        const supabase = createClient();
        const { data } = await supabase
          .from('wishlist')
          .select('product_id')
          .eq('user_id', user.id);
        if (active && data) {
          setWishlistIds(data.map((r) => r.product_id));
        }
      } else {
        try {
          const saved = localStorage.getItem(LOCAL_WISHLIST_KEY);
          if (saved && active) setWishlistIds(JSON.parse(saved));
        } catch {
          // ignore
        }
      }
      if (active) setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, [user]);

  const toggleWishlist = useCallback(
    async (productId: string, productTitle?: string) => {
      const exists = wishlistIds.includes(productId);
      const next = exists
        ? wishlistIds.filter((id) => id !== productId)
        : [...wishlistIds, productId];
      setWishlistIds(next);

      if (user && isSupabaseConfigured()) {
        const supabase = createClient();
        if (exists) {
          await supabase
            .from('wishlist')
            .delete()
            .eq('user_id', user.id)
            .eq('product_id', productId);
        } else {
          await supabase
            .from('wishlist')
            .insert({ user_id: user.id, product_id: productId });
        }
      } else {
        try {
          localStorage.setItem(LOCAL_WISHLIST_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }

      showToast(
        exists
          ? `Removed ${productTitle ?? 'item'} from wishlist`
          : `Saved ${productTitle ?? 'item'} to wishlist`,
        'info'
      );
    },
    [wishlistIds, user, showToast]
  );

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  return { wishlistIds, isWishlisted, toggleWishlist, loading };
}
