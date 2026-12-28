import { render } from 'preact';
import { act } from 'preact/test-utils';
import { useEffect } from 'preact/hooks';
import { Route, Router, Switch } from 'wouter-preact';
import { memoryLocation } from 'wouter-preact/memory-location';
import { expect, it } from 'vitest';
import { PageTransition } from './index';

it('mounts a page once per visit', async () => {
  const mounted: string[] = [];
  const page = (name: string) => () => {
    useEffect(() => {
      mounted.push(name);
    }, []);
    return null;
  };
  const [A, B] = [page('a'), page('b')];
  const { hook, navigate } = memoryLocation({ path: '/a' });
  const app = (
    <Router hook={hook}>
      <PageTransition>
        <Switch>
          <Route path="/a" component={A} />
          <Route path="/b" component={B} />
        </Switch>
      </PageTransition>
    </Router>
  );
  await act(() => render(app, document.createElement('div')));
  await act(() => navigate('/b'));
  expect(mounted).toEqual(['a', 'b']);
});
