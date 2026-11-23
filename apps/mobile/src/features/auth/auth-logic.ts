// Public UI fixtures only. Never use this module as a production auth adapter.
export const DEMO_CODE = '123456';
export const RESEND_DELAY_MS = 30_000;
export const DEMO_CODE_LIFETIME_MS = 5 * 60_000;
export const pastelColors = [
  { label: 'Sunshine Yellow', value: '#F4C542' },
  { label: 'Mint', value: '#BCE8D4' },
  { label: 'Lavender', value: '#CDBAF5' },
  { label: 'Peach', value: '#FFD6C4' },
  { label: 'Pastel Pink', value: '#F6C7D8' },
  { label: 'Baby Blue', value: '#B9D8F5' },
] as const;

// Stable IDs for the twelve original portraits bundled in avatar-assets.ts.
export const humanAvatars = [
  { id: 'male-01', label: 'Male portrait 1', presentation: 'male' },
  { id: 'male-02', label: 'Male portrait 2', presentation: 'male' },
  { id: 'male-03', label: 'Male portrait 3', presentation: 'male' },
  { id: 'male-04', label: 'Male portrait 4', presentation: 'male' },
  { id: 'male-05', label: 'Male portrait 5', presentation: 'male' },
  { id: 'male-06', label: 'Male portrait 6', presentation: 'male' },
  { id: 'female-01', label: 'Female portrait 1', presentation: 'female' },
  { id: 'female-02', label: 'Female portrait 2', presentation: 'female' },
  { id: 'female-03', label: 'Female portrait 3', presentation: 'female' },
  { id: 'female-04', label: 'Female portrait 4', presentation: 'female' },
  { id: 'female-05', label: 'Female portrait 5', presentation: 'female' },
  { id: 'female-06', label: 'Female portrait 6', presentation: 'female' },
] as const;
export type AvatarId = typeof humanAvatars[number]['id'];
export type PastelColor = typeof pastelColors[number]['value'];

export type DemoProfile = { displayName: string; avatarId?: AvatarId; photoUri?: string; backgroundColor?: PastelColor };
export type DemoAuthState = {
  stage: 'email' | 'verification' | 'profile' | 'complete';
  email: string;
  resendAt: number;
  expiresAt: number;
  profile?: DemoProfile;
  profileDraft?: DemoProfile;
};
export const initialDemoAuthState: DemoAuthState = { stage: 'email', email: '', resendAt: 0, expiresAt: 0 };
export type DemoAuthAction =
  | { type: 'start'; email: string; now: number }
  | { type: 'resend'; now: number }
  | { type: 'verify'; code: string; now: number }
  | { type: 'expire' }
  | { type: 'edit' }
  | { type: 'updateProfile'; patch: Partial<DemoProfile> }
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

function validProfileChoices(profile: DemoProfile): boolean {
  return (profile.avatarId === undefined || humanAvatars.some((avatar) => avatar.id === profile.avatarId))
    && (profile.backgroundColor === undefined || pastelColors.some((color) => color.value === profile.backgroundColor))
    && (profile.photoUri === undefined || /^(file:\/\/|content:\/\/|blob:|data:image\/)/.test(profile.photoUri))
    && !(profile.avatarId && profile.photoUri);
}

export function demoAuthReducer(state: DemoAuthState, action: DemoAuthAction): DemoAuthState {
  switch (action.type) {
    case 'start':
      if (validateEmail(action.email)) return state;
      return { ...(state.profileDraft ? { profileDraft: state.profileDraft } : {}),
        stage: 'verification', email: action.email.trim(), resendAt: action.now + RESEND_DELAY_MS,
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
      return { ...initialDemoAuthState, email: state.email,
        ...(state.profileDraft ? { profileDraft: state.profileDraft } : {}) };
    case 'updateProfile': {
      if (state.stage !== 'profile') return state;
      const draft = { displayName: '', ...state.profileDraft, ...action.patch };
      return validProfileChoices(draft) ? { ...state, profileDraft: draft } : state;
    }
    case 'finish':
      if (state.stage !== 'profile' || validateDisplayName(action.profile.displayName)
        || !validProfileChoices(action.profile)) return state;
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
