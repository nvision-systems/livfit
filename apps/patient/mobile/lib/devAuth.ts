export type DevPatientRole = 'recipient' | 'donor';

let devBypassRole: DevPatientRole | null = null;

/**
 * In-memory dev-only auth bypass flag. Never active in release builds (__DEV__ === false).
 */
export function setDevBypassRole(role: DevPatientRole | null) {
  devBypassRole = __DEV__ ? role : null;
}

export function getDevBypassRole(): DevPatientRole | null {
  return __DEV__ ? devBypassRole : null;
}
