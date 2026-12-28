/**
 * ProtectedRoute - Wrapper for routes requiring authentication
 *
 * Redirects to login if not authenticated.
 * Redirects to character select if no active character.
 */

import { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import { useLocation } from 'wouter-preact';
import {
  isAuthenticated,
  hasCharacter,
  isLoading,
} from '@/stores/authStore';
import { Skeleton } from '@components/ui';

interface ProtectedRouteProps {
  children: ComponentChildren;
  requireCharacter?: boolean;
}

export function ProtectedRoute({
  children,
  requireCharacter = true,
}: ProtectedRouteProps) {
  const [, setLocation] = useLocation();
  // Read here, so signing out or an expired session leads to the login page
  const isWaiting = isLoading.value;
  const isSignedIn = isAuthenticated.value;
  const isPlaying = hasCharacter.value;

  useEffect(() => {
    // Wait for any loading to complete
    if (isWaiting) return;

    // Check authentication
    if (!isSignedIn) {
      setLocation('/login');
      return;
    }

    // Check character requirement
    if (requireCharacter && !isPlaying) {
      setLocation('/select-character');
      return;
    }
  }, [setLocation, requireCharacter, isWaiting, isSignedIn, isPlaying]);

  // Show loading state
  if (isWaiting) {
    return (
      <div style={{ padding: 'var(--space-8)' }}>
        <Skeleton variant="card" />
      </div>
    );
  }

  // Don't render if not authenticated
  if (!isSignedIn) {
    return null;
  }

  // Don't render if character required but not selected
  if (requireCharacter && !isPlaying) {
    return null;
  }

  return <>{children}</>;
}

export default ProtectedRoute;
