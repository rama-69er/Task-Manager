/**
 * Pure authentication & Google OAuth access-token lifecycle helpers.
 * Kept decoupled from Firebase SDK and DOM so they can be unit-tested directly.
 */

export const TOKEN_EXPIRY_BUFFER_MS = 60 * 1000;
export const DEFAULT_TOKEN_TTL_SECONDS = 3600;

/**
 * Computes the local expiration timestamp (epoch ms) for a short-lived
 * Google OAuth access token, subtracting a 60-second safety buffer.
 */
export function computeTokenExpiry(expiresInSeconds, now = Date.now()) {
  const parsed = Number(expiresInSeconds);
  const ttlSeconds = Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TOKEN_TTL_SECONDS;
  const ttlMs = ttlSeconds * 1000;
  return now + Math.max(0, ttlMs - TOKEN_EXPIRY_BUFFER_MS);
}

/**
 * Returns true only when an in-memory Google OAuth access token exists
 * and has not reached its buffered expiration timestamp.
 */
export function isAccessTokenValid(token, expiresAt, now = Date.now()) {
  if (!token || typeof token !== 'string' || !token.trim()) {
    return false;
  }
  if (typeof expiresAt !== 'number' || !Number.isFinite(expiresAt)) {
    return false;
  }
  return now < expiresAt;
}

/**
 * Identifies HTTP status codes from Google APIs that indicate an expired
 * or revoked OAuth access token requiring re-authorization.
 */
export function isGoogleAuthErrorStatus(status) {
  return status === 401;
}

/**
 * Formats user-friendly messages for common Firebase Auth popup/domain errors.
 */
export function formatFirebaseAuthError(error) {
  const code = error && error.code ? String(error.code) : '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in was cancelled. Please try again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Please allow popups and try again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not yet authorized in Firebase Authentication settings. Add this domain under Firebase Console → Authentication → Settings → Authorized domains.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while signing in. Check your connection and try again.';
  }
  return (error && error.message) || 'Unable to sign in with Google. Please try again.';
}
