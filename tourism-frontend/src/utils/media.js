const FALLBACK_TOURISM_IMAGES = [
  'https://images.unsplash.com/photo-1523805009345-7448845a9e53?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1509316785289-025f5b846b35?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1489749798305-4fea3ae63d43?auto=format&fit=crop&w=1000&q=80',
  'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1000&q=80',
];

export const HERO_BANNER_IMAGE =
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1800&q=85';

export const HOTEL_STAY_GALLERY = [
  {
    title: 'Lalibela Cliffside Eco-Lodge',
    location: 'Amhara Highlands',
    subtitle: 'Boutique stone suites overlooking the Lasta Mountains.',
    url: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=85',
  },
  {
    title: 'Simien Highland Mountain Lodge',
    location: 'North Gondar',
    subtitle: 'High-altitude cabins with panoramic escarpment views.',
    url: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=85',
  },
  {
    title: 'Lake Tana & Rift Valley Resorts',
    location: 'Bahir Dar & Arba Minch',
    subtitle: 'Lakeside gardens, boat piers, and tranquil terraces.',
    url: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=1200&q=85',
  },
];

export function getTourismImage(url, seedIndex = 0) {
  if (url && typeof url === 'string' && url.trim().length > 0) {
    const trimmed = url.trim();
    if (trimmed.startsWith('/uploads/')) {
      const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      const backendOrigin = apiBase.replace(/\/api\/?$/, '');
      return `${backendOrigin}${trimmed}`;
    }
    return trimmed;
  }
  return FALLBACK_TOURISM_IMAGES[Math.abs(Number(seedIndex) || 0) % FALLBACK_TOURISM_IMAGES.length];
}

export function handleImageFallback(seedIndex = 0) {
  return (e) => {
    const fallback =
      FALLBACK_TOURISM_IMAGES[Math.abs(Number(seedIndex) || 0) % FALLBACK_TOURISM_IMAGES.length];
    if (e.currentTarget.src !== fallback) {
      e.currentTarget.src = fallback;
    }
  };
}

export function formatDate(value) {
  if (!value) return 'TBD';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatMoney(amount) {
  return `${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ETB`;
}
