import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useWishlist } from '../context/WishlistContext';

export default function WishlistButton({ itemType, itemId }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const wishlist = useWishlist();
  const [busy, setBusy] = useState(false);

  if (user && user.role !== 'tourist') {
    return null;
  }

  const saved = wishlist?.isSaved(itemType, itemId) || false;

  const handleClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate('/login');
      return;
    }
    if (!wishlist || busy) return;
    setBusy(true);
    try {
      await wishlist.toggleSave(itemType, itemId);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      aria-label={saved ? t('customTrips.removeFavorite') : t('customTrips.saveFavorite')}
      title={saved ? t('customTrips.removeFavorite') : t('customTrips.saveFavorite')}
      style={{
        border: '1px solid rgba(255,255,255,0.45)',
        background: saved ? 'rgba(220, 38, 38, 0.92)' : 'rgba(11, 34, 57, 0.72)',
        color: '#ffffff',
        borderRadius: 999,
        padding: '4px 10px',
        fontSize: '0.88rem',
        fontWeight: 700,
        cursor: 'pointer',
        backdropFilter: 'blur(6px)',
      }}
    >
      {saved ? '♥' : '♡'}
    </button>
  );
}
