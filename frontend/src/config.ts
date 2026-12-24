const env = (import.meta as unknown as { env: Record<string, string | undefined> }).env;

export const config = {
  supabaseUrl: env.VITE_SUPABASE_URL || '',
  supabaseAnonKey: env.VITE_SUPABASE_ANON_KEY || '',
  googleMapsKey: env.VITE_GOOGLE_MAPS_API_KEY || '',
  baseUrl: env.BASE_URL || '/',
  isLive: Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY),
};
