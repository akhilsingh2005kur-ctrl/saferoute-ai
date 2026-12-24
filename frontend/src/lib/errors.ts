type ErrLike = {
  message?: string;
  code?: string;
  name?: string;
  error_description?: string;
  msg?: string;
  error?: string | ErrLike;
};

const RULES: [RegExp, string][] = [
  [/invalid login credentials/i, 'Incorrect email or password. Please try again.'],
  [/email not confirmed/i, 'Please confirm your email address before signing in.'],
  [/user already registered|already been registered|email address is already/i, 'An account with this email already exists. Try signing in instead.'],
  [/password should be at least|password.*at least 6/i, 'Password must be at least 6 characters.'],
  [/unable to validate email|invalid email/i, 'Enter a valid email address.'],
  [/rate limit|too many requests|over_email_send_rate_limit|email rate limit exceeded/i, 'Too many attempts. Please wait a moment and try again.'],
  [/buses_number_key/i, 'A bus with this number already exists.'],
  [/route_stops_route_id_seq_key|route_stops.*unique/i, 'Another stop already uses that sequence number on this route.'],
  [/routes_name/i, 'A route with this name already exists.'],
  [/duplicate key value violates unique constraint/i, 'That record already exists.'],
  [/violates foreign key constraint/i, 'This item is still linked to trips or other records, so it cannot be changed or removed.'],
  [/violates check constraint/i, 'Some of the entered values are outside the allowed range.'],
  [/violates row-level security|permission denied for table|permission denied for function/i, 'You do not have permission to perform this action.'],
  [/failed to fetch|networkerror|network request failed|load failed|fetch failed/i, 'Network error. Check your internet connection and try again.'],
  [/jwt expired|invalid jwt|invalid token|refresh token/i, 'Your session has expired. Please sign in again.'],
  [/supabase is not configured/i, 'Supabase is not configured. Add the environment variables and rebuild the app.'],
  [/user not found/i, 'No account found for that email address.'],
  [/departure time has not arrived/i, 'This trip cannot start before its scheduled departure time.'],
  [/only the assigned driver|not the assigned driver|not assigned/i, 'Only the assigned driver can perform this action.'],
];

/** Turns Supabase / Postgres / fetch errors into short, human messages. */
export function friendlyError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  let raw = '';
  let code = '';
  if (typeof err === 'string') raw = err;
  else if (err && typeof err === 'object') {
    const e = err as ErrLike;
    raw = e.message ?? e.error_description ?? e.msg ?? '';
    code = e.code ?? '';
    if (!raw && typeof e.error === 'string') raw = e.error;
    else if (!raw && e.error && typeof e.error === 'object') raw = e.error.message ?? e.error.error_description ?? '';
  }
  const text = raw.trim();
  if (!text) return fallback;
  for (const [re, msg] of RULES) if (re.test(text)) return msg;
  if (code === '23503') return 'This item is still linked to trips or other records, so it cannot be changed or removed.';
  if (code === '23505') return 'That record already exists.';
  if (code === '23514') return 'Some of the entered values are outside the allowed range.';
  if (code === '42501') return 'You do not have permission to perform this action.';
  return text.length > 220 ? text.slice(0, 217) + '…' : text;
}
