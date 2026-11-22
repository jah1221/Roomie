// Public UI fixtures only. Never use this module as a production auth adapter.
export const DEMO_CODE = '123456';
export const RESEND_DELAY_MS = 30_000;
export const DEMO_CODE_LIFETIME_MS = 5 * 60_000;
export const avatarOptions = ['lavender', 'mint', 'peach'] as const;
export type DemoAvatar = typeof avatarOptions[number];
export type DemoProfile = { displayName: string; avatar?: DemoAvatar };
export type DemoAuthState = {
  stage: 'email' | 'verification' | 'profile' | 'complete';
  email: string;
  resendAt: number;
  expiresAt: number;
  profile?: DemoProfile;
};
export const initialDemoAuthState: DemoAuthState = { stage: 'email', email: '', resendAt: 0, expiresAt: 0 };
export type DemoAuthAction =
  | { type: 'start'; email: string; now: number }
  | { type: 'resend'; now: number }
  | { type: 'verify'; code: string; now: number }
  | { type: 'expire' }
  | { type: 'edit' }
  | { type: 'finish'; profile: DemoProfile }
  | { type: 'reset' };

export function validateEmail(email: string): string | undefined {
  if (email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Enter a valid email address, like alex@example.com.';
  }
}

export function validateDisplayName(name: string): string | undefined {
  if (name.trim().length < 2 || name.trim().length > 80) return 'Enter a display name between 2 and 80 characters.';
}

export function demoCodeError(code: string, expiresAt: number, now: number): string | undefined {
  if (!/^[0-9]{6}$/.test(code)) return 'Enter all six digits of the demo code.';
  if (now >= expiresAt) return 'This demo code has expired. Request another demo code below.';
  if (code !== DEMO_CODE) return 'That does not match the demo code. Try 123456.';
}

export function secondsUntil(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export function demoAuthReducer(state: DemoAuthState, action: DemoAuthAction): DemoAuthState {
  switch (action.type) {
    case 'start':
      if (validateEmail(action.email)) return state;
      return { stage: 'verification', email: action.email.trim(), resendAt: action.now + RESEND_DELAY_MS,
        expiresAt: action.now + DEMO_CODE_LIFETIME_MS };
    case 'resend':
      if (state.stage !== 'verification' || action.now < state.resendAt) return state;
      return { ...state, resendAt: action.now + RESEND_DELAY_MS, expiresAt: action.now + DEMO_CODE_LIFETIME_MS };
    case 'verify':
      if (state.stage !== 'verification' || demoCodeError(action.code, state.expiresAt, action.now)) return state;
      return { ...state, stage: 'profile' };
    case 'expire':
      return state.stage === 'verification' ? { ...state, expiresAt: 0 } : state;
    case 'edit':
      return { ...initialDemoAuthState, email: state.email };
    case 'finish':
      if (state.stage !== 'profile' || validateDisplayName(action.profile.displayName)
        || (action.profile.avatar !== undefined && !avatarOptions.includes(action.profile.avatar))) return state;
      return { ...state, stage: 'complete', profile: { ...action.profile, displayName: action.profile.displayName.trim() } };
    case 'reset': return initialDemoAuthState;
  }
}

// Simulates request timing and failure only. It never receives or stores credentials.
export function previewAuthRequest(signal: AbortSignal, fail = false): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new Error('Preview cancelled')); return; }
    const cancel = () => { clearTimeout(timer); reject(new Error('Preview cancelled')); };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel);
      if (fail) reject(new Error('This is a demo connection error. No request was sent. Your details are still here; try again.'));
      else resolve();
    }, 450);
    signal.addEventListener('abort', cancel, { once: true });
  });
}
