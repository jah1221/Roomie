import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren } from 'react';

type OnboardingContextValue = {
  completed: boolean;
  step: number;
  setStep: (step: number) => void;
  complete: () => void;
};
const OnboardingContext = createContext<OnboardingContextValue | null>(null);

// Session-only prototype state. No account, credentials, or device storage.
export function OnboardingProvider({ children }: PropsWithChildren) {
  const [completed, setCompleted] = useState(false);
  const [step, setStep] = useState(0);
  const complete = useCallback(() => setCompleted(true), []);
  const value = useMemo(() => ({ completed, step, setStep, complete }), [completed, step, complete]);
  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) throw new Error('OnboardingProvider is missing');
  return context;
}
