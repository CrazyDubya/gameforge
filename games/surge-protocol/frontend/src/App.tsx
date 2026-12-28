/**
 * Surge Protocol - Main Application
 *
 * Production features:
 * - Error boundaries for graceful error handling
 * - Lazy loading for route components
 * - Suspense boundaries for loading states
 */

import { lazy, Suspense } from 'preact/compat';
import { Router, Route, Switch } from 'wouter-preact';
import { ThemeProvider } from '@components/layout/ThemeProvider';
import { Layout } from '@components/layout/Layout';
import { ProtectedRoute } from '@components/layout/ProtectedRoute';
import { ErrorBoundary } from '@components/layout/ErrorBoundary';
import { Toaster } from '@components/layout/Toaster';
import { PageLoader } from '@components/ui/PageLoader';

// Auth pages (loaded immediately - critical path)
import { Login } from '@pages/Login';
import { Register } from '@pages/Register';
import { CharacterSelect } from '@pages/CharacterSelect';

// Protected pages (lazy loaded for code splitting)
const Dashboard = lazy(() => import('@pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const Missions = lazy(() => import('@pages/Missions').then((m) => ({ default: m.Missions })));
const Algorithm = lazy(() => import('@pages/Algorithm').then((m) => ({ default: m.Algorithm })));
const Character = lazy(() => import('@pages/Character').then((m) => ({ default: m.Character })));
const Inventory = lazy(() => import('@pages/Inventory').then((m) => ({ default: m.Inventory })));
const Factions = lazy(() => import('@pages/Factions').then((m) => ({ default: m.Factions })));
const Achievements = lazy(() => import('@pages/Achievements').then((m) => ({ default: m.Achievements })));
const People = lazy(() => import('@pages/People').then((m) => ({ default: m.People })));
const Contracts = lazy(() => import('@pages/Contracts').then((m) => ({ default: m.Contracts })));
const Drones = lazy(() => import('@pages/Drones').then((m) => ({ default: m.Drones })));
const Market = lazy(() => import('@pages/Market').then((m) => ({ default: m.Market })));
const Combat = lazy(() => import('@pages/Combat').then((m) => ({ default: m.Combat })));
const War = lazy(() => import('@pages/War').then((m) => ({ default: m.War })));
const CharacterCreate = lazy(() => import('@pages/CharacterCreate').then((m) => ({ default: m.CharacterCreate })));
const Settings = lazy(() => import('@pages/Settings').then((m) => ({ default: m.Settings })));
const Balance = lazy(() => import('@pages/Balance').then((m) => ({ default: m.Balance })));
const NotFound = lazy(() => import('@pages/NotFound').then((m) => ({ default: m.NotFound })));

/**
 * Protected page wrapper - applies Layout, ProtectedRoute, and Suspense
 */
function ProtectedPage({
  component: Component,
}: {
  component: preact.ComponentType;
}) {
  return (
    <Layout>
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <Component />
        </Suspense>
      </ProtectedRoute>
    </Layout>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <Toaster />
        <Router>
          <Switch>
          {/* Public auth routes */}
          <Route path="/login" component={Login} />
          <Route path="/register" component={Register} />

          {/* Character select - requires auth but not character */}
          <Route path="/select-character">
            {() => (
              <ProtectedRoute requireCharacter={false}>
                <CharacterSelect />
              </ProtectedRoute>
            )}
          </Route>

          {/* Protected game routes */}
          <Route path="/">
            {() => <ProtectedPage component={Dashboard} />}
          </Route>
          <Route path="/missions/contracts">
            {() => <ProtectedPage component={Contracts} />}
          </Route>
          <Route path="/missions">
            {() => <ProtectedPage component={Missions} />}
          </Route>
          <Route path="/algorithm">
            {() => <ProtectedPage component={Algorithm} />}
          </Route>
          <Route path="/character">
            {() => <ProtectedPage component={Character} />}
          </Route>
          <Route path="/inventory/drones">
            {() => <ProtectedPage component={Drones} />}
          </Route>
          <Route path="/inventory">
            {() => <ProtectedPage component={Inventory} />}
          </Route>
          <Route path="/market/:tab?">
            {() => <ProtectedPage component={Market} />}
          </Route>
          <Route path="/achievements/:tab?">
            {() => <ProtectedPage component={Achievements} />}
          </Route>
          <Route path="/people/:code?">
            {() => <ProtectedPage component={People} />}
          </Route>
          <Route path="/factions/:id?">
            {() => <ProtectedPage component={Factions} />}
          </Route>
          <Route path="/combat">
            {() => <ProtectedPage component={Combat} />}
          </Route>
          <Route path="/war">
            {() => <ProtectedPage component={War} />}
          </Route>

          {/* Settings - the account, so no character needed */}
          <Route path="/settings">
            {() => (
              <Layout>
                <ProtectedRoute requireCharacter={false}>
                  <Suspense fallback={<PageLoader />}>
                    <Settings />
                  </Suspense>
                </ProtectedRoute>
              </Layout>
            )}
          </Route>

          {/* For operators: the API refuses everybody else */}
          <Route path="/balance">
            {() => (
              <Layout>
                <ProtectedRoute requireCharacter={false}>
                  <Suspense fallback={<PageLoader />}>
                    <Balance />
                  </Suspense>
                </ProtectedRoute>
              </Layout>
            )}
          </Route>

          {/* Character creation - requires auth but not character */}
          <Route path="/create-character">
            {() => (
              <ProtectedRoute requireCharacter={false}>
                <Suspense fallback={<PageLoader />}>
                  <CharacterCreate />
                </Suspense>
              </ProtectedRoute>
            )}
          </Route>

          {/* 404 */}
          <Route>
            {() => (
              <Layout>
                <Suspense fallback={<PageLoader />}>
                  <NotFound />
                </Suspense>
              </Layout>
            )}
          </Route>
          </Switch>
        </Router>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
