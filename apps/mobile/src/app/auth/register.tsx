import { Redirect } from 'expo-router';

// Preserve old links while directing every entry to the passwordless preview.
export default function LegacyAuthRoute() { return <Redirect href="/auth/sign-in" />; }
