/**
 * Every page of the API answers on the real schema. A route that reads a column
 * or table that is not there fails here, even if nothing uses it yet.
 */

import { expect, it, vi } from 'vitest';
import app from '../../src/index';
import { createMockEnv, createTestRequest } from '../helpers/mock-env';
import { SqliteD1 } from '../helpers/sqlite-d1';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Ids that exist, by what comes before them in the path. */
const TABLES: Record<string, string> = {
  '/api/missions/': 'mission_definitions', '/api/factions/': 'factions', '/api/world/regions/': 'regions',
  '/api/world/locations/': 'locations', '/api/items/catalog/': 'item_definitions', '/api/vehicles/catalog/': 'vehicle_definitions',
  '/api/combat/encounters/': 'combat_encounters', '/api/combat/arenas/': 'combat_arenas', '/api/combat/actions/': 'combat_action_definitions',
  '/api/combat/conditions/': 'condition_definitions', '/api/combat/damage-types/': 'damage_type_definitions',
  '/api/status/conditions/': 'condition_definitions', '/api/characters/': 'characters',
};

it('no GET route fails', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const db = new SqliteD1();
  const env = { ...createMockEnv(), DB: db } as any;
  const call = async (method: string, path: string, token = '', body?: unknown) => {
    const response = await app.fetch(
      createTestRequest(method, path, { body, headers: token ? { Authorization: `Bearer ${token}` } : {} }), env
    );
    return { status: response.status, text: await response.text() };
  };
  const post = async (path: string, token = '', body: unknown = {}) => JSON.parse((await call('POST', path, token, body)).text).data;
  const user = await post('/api/auth/register', '', { email: 'ghost@example.test', password: 'a-long-Passw0rd!' });
  const { character } = await post('/api/characters', user.accessToken, { legalName: 'Marcus Chen', handle: 'ghost', sex: 'MALE', age: 27 });
  const { accessToken } = await post(`/api/characters/${character.id}/select`, user.accessToken);
  db.raw.exec("UPDATE users SET role = 'ADMIN'");

  const tables = new Set(db.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((t) => t.name));
  // Making Cloudflare tokens is for operators
  expect((await call('POST', '/internal/tokens/session', '', { userId: 'x', sessionId: 'x' })).status).toBe(401);

  const paths = [...new Set(app.routes.filter((r) => r.method === 'GET' && /^\/(api|internal\/admin)\//.test(r.path)).map((r) => r.path))];
  expect(paths.length).toBeGreaterThan(80);

  const broken: string[] = [];
  for (const path of paths) {
    const [prefix] = path.split(':');
    const table = TABLES[prefix!];
    const id = table && tables.has(table) ? (db.raw.prepare(`SELECT id FROM ${table} LIMIT 1`).get() as any)?.id : undefined;
    const url = path.replace(/:\w+(\{[^}]*\})?/g, id ?? 'x');
    const { status, text } = await call('GET', url, accessToken);
    if (status >= 500) broken.push(`${status} ${url} ${text.slice(0, 160)}`);
  }
  expect(broken).toEqual([]);
});

it('limits guesses at a password, but not while developing', async () => {
  let left = 2;
  const LIMIT_AUTH = { limit: async () => ({ success: left-- > 0 }) };
  const guess = async (ENVIRONMENT: string) => {
    const env = { ...createMockEnv(), DB: new SqliteD1(), LIMIT_AUTH, ENVIRONMENT } as any;
    const body = { email: 'ghost@example.test', password: 'wrong' };
    return (await app.fetch(createTestRequest('POST', '/api/auth/login', { body }), env)).status;
  };
  expect([await guess('production'), await guess('production'), await guess('production')]).toEqual([401, 401, 429]);
  expect(await guess('development')).toBe(401);
});
