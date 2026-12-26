/**
 * Auth Service - Authentication API endpoints
 */

import { api } from './client';
import {
  authStore,
  type User,
  type Character,
} from '@/stores/authStore';
import { clearAlgorithmData } from '@/stores/algorithmStore';
import { clearCharacterData } from '@/stores/characterStore';
import { clearInventoryData } from '@/stores/inventoryStore';
import { clearMissionData } from '@/stores/missionStore';
import { clearWarData } from '@/stores/warTheaterStore';

// =============================================================================
// TYPES
// =============================================================================

interface LoginRequest {
  email: string;
  password: string;
}

interface RegisterRequest {
  email: string;
  password: string;
  confirmPassword?: string;
}

interface LoginResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/** Character row as returned by GET /characters */
interface CharacterRow {
  id: string;
  legal_name: string;
  street_name: string | null;
  handle: string | null;
  current_tier: number;
  carrier_rating: number;
  current_health: number;
  max_health: number;
  is_active: number;
  created_at: string;
}

interface CharacterListResponse {
  characters: CharacterRow[];
  count: number;
}

interface SelectCharacterResponse {
  characterId: string;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

// =============================================================================
// SERVICE
// =============================================================================

export const authService = {
  /**
   * Login with email and password
   */
  async login(credentials: LoginRequest): Promise<void> {
    authStore.setLoading(true);
    authStore.setAuthError(null);

    try {
      const response = await api.post<LoginResponse>('/auth/login', credentials);

      authStore.setUser(response.user);
      authStore.setTokens({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
        expiresIn: response.expiresIn,
      });

      // Fetch characters after login
      await this.fetchCharacters();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Login failed';
      authStore.setAuthError(message);
      throw error;
    } finally {
      authStore.setLoading(false);
    }
  },

  /**
   * Register a new account
   */
  async register(data: RegisterRequest): Promise<void> {
    authStore.setLoading(true);
    authStore.setAuthError(null);

    try {
      const response = await api.post<LoginResponse>('/auth/register', {
        email: data.email,
        password: data.password,
      });

      authStore.setUser(response.user);
      authStore.setTokens({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
        expiresIn: response.expiresIn,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Registration failed';
      authStore.setAuthError(message);
      throw error;
    } finally {
      authStore.setLoading(false);
    }
  },

  /**
   * Logout - clear tokens and redirect
   */
  async logout(): Promise<void> {
    try {
      // Try to invalidate session on server
      await api.post('/auth/logout', {}, { skipAuth: false });
    } catch {
      // Ignore errors - we'll clear local state anyway
    } finally {
      authStore.clearAuth();
    }
  },

  /**
   * Fetch user's characters
   */
  async fetchCharacters(): Promise<Character[]> {
    try {
      const response = await api.get<CharacterListResponse>('/characters');
      const characters: Character[] = response.characters.map((c) => ({
        id: c.id,
        legalName: c.legal_name,
        streetName: c.street_name ?? undefined,
        handle: c.handle ?? undefined,
        currentTier: c.current_tier,
        carrierRating: c.carrier_rating,
        currentHealth: c.current_health,
        maxHealth: c.max_health,
        isActive: c.is_active === 1,
        createdAt: c.created_at,
      }));
      authStore.setCharacters(characters);
      return characters;
    } catch (error) {
      console.error('Failed to fetch characters:', error);
      return [];
    }
  },

  /**
   * Select a character as active
   */
  async selectCharacter(characterId: string): Promise<void> {
    authStore.setLoading(true);

    try {
      const response = await api.post<SelectCharacterResponse>(
        `/characters/${characterId}/select`
      );

      // Pages only load data they do not have, so drop the previous character's
      clearCharacterData();
      clearMissionData();
      clearInventoryData();
      clearAlgorithmData();
      clearWarData();
      authStore.setActiveCharacter(characterId, {
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
        expiresIn: response.expiresIn,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to select character';
      authStore.setAuthError(message);
      throw error;
    } finally {
      authStore.setLoading(false);
    }
  },

  /**
   * Check if session is valid (used on app init)
   */
  async validateSession(): Promise<boolean> {
    if (!authStore.accessToken.value) {
      return false;
    }

    try {
      // Try to fetch characters - this will validate the token
      await this.fetchCharacters();
      return true;
    } catch {
      authStore.clearAuth();
      return false;
    }
  },
};

export default authService;
