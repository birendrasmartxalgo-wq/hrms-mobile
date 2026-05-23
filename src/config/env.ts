const raw = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

export const env = {
  API_URL: raw.replace(/\/$/, ''),
  API_BASE: `${raw.replace(/\/$/, '')}/api/v1`,
} as const;
