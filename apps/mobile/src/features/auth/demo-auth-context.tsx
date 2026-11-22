import { createContext, useContext, useReducer, type Dispatch, type PropsWithChildren } from 'react';

import { demoAuthReducer, initialDemoAuthState, type DemoAuthAction, type DemoAuthState } from './auth-logic';

const DemoAuthContext = createContext<{ state: DemoAuthState; dispatch: Dispatch<DemoAuthAction> } | null>(null);

// Ephemeral prototype progress only. No tokens, storage, API, or real authenticated session.
export function DemoAuthProvider({ children }: PropsWithChildren) {
  const [state, dispatch] = useReducer(demoAuthReducer, initialDemoAuthState);
  return <DemoAuthContext.Provider value={{ state, dispatch }}>{children}</DemoAuthContext.Provider>;
}

export function useDemoAuth() {
  const context = useContext(DemoAuthContext);
  if (!context) throw new Error('DemoAuthProvider is missing');
  return context;
}
