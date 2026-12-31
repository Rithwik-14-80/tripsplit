export const APP_CONFIG = {
  /** Change this single constant to rename the app everywhere. */
  name: 'TripSplit',
  tagline: 'Split expenses, manage kitty & check in together',
  defaultCurrency: '₹',
  defaultCurrencyCode: 'INR',
  tripCodeLength: 6,
  /** Excludes ambiguous characters: 0, O, 1, I */
  tripCodeAlphabet: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
  storageKeys: {
    joinedTrips: 'tripsplit_joined_trips_v1',
    activeTripId: 'tripsplit_active_trip_id_v1',
    theme: 'tripsplit_theme_v1',
    demoStore: 'tripsplit_demo_store_v1',
    demoUid: 'tripsplit_demo_uid_v1',
    installDismissed: 'tripsplit_install_dismissed_v1',
    reducedMotion: 'tripsplit_reduced_motion_v1',
    gyroTilt: 'tripsplit_gyro_tilt_v1',
  },
} as const;

export const CURRENCY_OPTIONS = [
  { symbol: '₹', code: 'INR', label: 'INR (₹)' },
  { symbol: '$', code: 'USD', label: 'USD ($)' },
  { symbol: '€', code: 'EUR', label: 'EUR (€)' },
  { symbol: '£', code: 'GBP', label: 'GBP (£)' },
  { symbol: 'AED ', code: 'AED', label: 'AED' },
  { symbol: 'THB ', code: 'THB', label: 'THB (฿)' },
  { symbol: 'SGD ', code: 'SGD', label: 'SGD ($)' },
  { symbol: '¥', code: 'JPY', label: 'JPY (¥)' },
] as const;

export const AVATAR_COLORS = [
  '#1B4332', // passport pine
  '#C84B31', // luggage terracotta
  '#B87414', // brass tag
  '#246A4F', // ink emerald
  '#A63232', // wax seal crimson
  '#3A5A6E', // slate harbour
  '#7D4E34', // saddle leather
  '#4F5D3A', // olive canvas
  '#9A5B25', // ochre stamp
  '#4A453F', // espresso ink
] as const;

export const CHECKIN_STATUS_PRESETS = [
  'At Hotel',
  'En Route',
  'Eating',
  'Exploring',
  'Need Pickup',
] as const;
