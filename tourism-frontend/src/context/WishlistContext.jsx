import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { customTripApi } from '../api/customTripApi';
import { useAuth } from './AuthContext';

const WishlistContext = createContext(null);

export const useWishlist = () => useContext(WishlistContext);

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const [savedIds, setSavedIds] = useState({ package: [], hotel: [] });

  const refreshWishlist = useCallback(async () => {
    if (user?.role !== 'tourist') {
      setSavedIds({ package: [], hotel: [] });
      return { items: [], ids: { package: [], hotel: [] } };
    }
    try {
      const data = await customTripApi.getMyWishlist();
      setSavedIds(data.ids || { package: [], hotel: [] });
      return data;
    } catch {
      return { items: [], ids: { package: [], hotel: [] } };
    }
  }, [user]);

  useEffect(() => {
    refreshWishlist();
  }, [refreshWishlist]);

  const isSaved = (type, id) => (savedIds[type] || []).includes(Number(id));

  const toggleSave = async (type, id) => {
    const res = await customTripApi.toggleWishlist({ item_type: type, item_id: Number(id) });
    setSavedIds((prev) => {
      const list = prev[type] || [];
      const numId = Number(id);
      const nextList = res.saved
        ? Array.from(new Set([...list, numId]))
        : list.filter((item) => item !== numId);
      return { ...prev, [type]: nextList };
    });
    return res;
  };

  return (
    <WishlistContext.Provider value={{ savedIds, isSaved, toggleSave, refreshWishlist }}>
      {children}
    </WishlistContext.Provider>
  );
}
