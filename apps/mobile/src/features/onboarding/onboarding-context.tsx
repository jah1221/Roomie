import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren } from 'react';

type OnboardingContextValue = { completed: boolean; complete: () => void };
const OnboardingContext = createContext<OnboardingContextValue | null>(null);

// Session-only prototype state. No account, credentials, or device storage.
export function OnboardingProvider({ children }: PropsWithChildren) {
  const [completed, setCompleted] = useState(false);
  const complete = useCallback(() => setCompleted(true), []);
  const value = useMemo(() => ({ completed, complete }), [completed, complete]);
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) throw new Error('OnboardingProvider is missing');
  return context;
}
