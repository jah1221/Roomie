import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren } from 'react';

const ONBOARDING_COMPLETED_KEY = 'roomie_onboarding_completed';

function readInitialOnboardingCompleted(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return (
      window.localStorage.getItem(ONBOARDING_COMPLETED_KEY) === '1' ||
      Boolean(window.localStorage.getItem('roomie_refresh_token'))
    );
  } catch {
    return false;
  }
}

type OnboardingContextValue = {
  completed: boolean;
  step: number;
  setStep: (step: number) => void;
  complete: () => void;
};
const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: PropsWithChildren) {
  const [completed, setCompleted] = useState<boolean>(readInitialOnboardingCompleted);
  const [step, setStep] = useState(0);
  const complete = useCallback(() => {
    setCompleted(true);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(ONBOARDING_COMPLETED_KEY, '1');
      } catch {
        // Ignore storage errors
      }
    }
  }, []);
  const value = useMemo(() => ({ completed, step, setStep, complete }), [completed, step, complete]);
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) throw new Error('OnboardingProvider is missing');
  return context;
}
