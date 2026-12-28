/**
 * Surge Protocol - WorldClock Durable Object
 *
 * Manages global game time and scheduled events, and tells players about the
 * weather, which follows from the time (see game/weather.ts).
 * Single instance for the entire game world.
 */

import { WEATHER, weatherNow } from '../game/weather';

// =============================================================================
// TYPES
// =============================================================================

/** Time of day periods */
export type TimeOfDay = 'DAWN' | 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT' | 'MIDNIGHT';

/** Scheduled event */
export interface ScheduledEvent {
  id: string;
  triggerTime: number;     // Game time in minutes
  type: string;
  payload: unknown;
  recurring?: {
    interval: number;      // Minutes between occurrences
    count?: number;        // Max occurrences (undefined = infinite)
  };
  executedCount: number;
}

/** World clock state */
export interface WorldClockState {
  /** Real-world timestamp when clock started */
  realStartTime: number;
  /** Game time in minutes since midnight of day 1 */
  gameTimeMinutes: number;
  /** Scheduled events */
  events: ScheduledEvent[];
  /** Time acceleration factor (real seconds per game minute) */
  timeScale: number;
  /** Whether clock is paused */
  paused: boolean;
}

/** WebSocket message types */
export type WorldWSMessageType =
  | 'TIME_UPDATE'
  | 'EVENT_TRIGGERED'
  | 'CLOCK_PAUSED'
  | 'CLOCK_RESUMED'
  | 'PONG';

/** Outbound message */
export interface WorldServerMessage {
  type: WorldWSMessageType;
  timestamp: number;
  payload: unknown;
}

// =============================================================================
// CONSTANTS
// =============================================================================

/** Default time scale: 1 real second = 1 game minute */
const DEFAULT_TIME_SCALE = 1;

/** How often players hear the time */
const TICK_MS = 10_000;

/** Time of day definitions (game minutes from midnight) */
const TIME_PERIODS: Array<{ start: number; end: number; period: TimeOfDay }> = [
  { start: 0, end: 300, period: 'MIDNIGHT' },      // 00:00 - 05:00
  { start: 300, end: 420, period: 'DAWN' },        // 05:00 - 07:00
  { start: 420, end: 720, period: 'MORNING' },     // 07:00 - 12:00
  { start: 720, end: 1020, period: 'AFTERNOON' },  // 12:00 - 17:00
  { start: 1020, end: 1260, period: 'EVENING' },   // 17:00 - 21:00
  { start: 1260, end: 1440, period: 'NIGHT' },     // 21:00 - 24:00
];

// =============================================================================
// DURABLE OBJECT
// =============================================================================

export class WorldClock {
  private state: DurableObjectState;
  private clockState: WorldClockState | null;

  constructor(state: DurableObjectState, _env: unknown) {
    this.state = state;
    this.clockState = null;
  }

  async fetch(request: Request): Promise<Response> {
    // Load state if not loaded
    if (!this.clockState) {
      await this.loadState();
    }

    const url = new URL(request.url);

    // WebSocket upgrade
    if (request.headers.get('Upgrade') === 'websocket') {
      return this.handleWebSocket();
    }

    // HTTP endpoints
    switch (url.pathname) {
      case '/time':
        return this.handleGetTime();
      case '/schedule':
        return this.handleScheduleEvent(request);
      case '/pause':
        return this.handlePause();
      case '/resume':
        return this.handleResume();
      case '/advance':
        return this.handleAdvance(request);
      default:
        return new Response('Not found', { status: 404 });
    }
  }

  // ---------------------------------------------------------------------------
  // HTTP Handlers
  // ---------------------------------------------------------------------------

  private handleGetTime(): Response {
    if (!this.clockState) {
      return new Response(
        JSON.stringify({ error: 'Clock not initialized' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const currentTime = this.getCurrentGameTime();
    const timeOfDay = this.getTimeOfDay(currentTime);
    const { hours, minutes, day } = this.parseGameTime(currentTime);

    return new Response(
      JSON.stringify({
        gameTimeMinutes: currentTime,
        day,
        hours,
        minutes,
        timeOfDay,
        formatted: this.formatTime(currentTime),
        paused: this.clockState.paused,
      }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  private async handleScheduleEvent(request: Request): Promise<Response> {
    if (!this.clockState) {
      return new Response(
        JSON.stringify({ error: 'Clock not initialized' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const body = await request.json() as Omit<ScheduledEvent, 'id' | 'executedCount'>;

    const event: ScheduledEvent = {
      ...body,
      id: crypto.randomUUID(),
      executedCount: 0,
    };

    this.clockState.events.push(event);
    await this.saveState();

    return new Response(
      JSON.stringify({ success: true, eventId: event.id }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  private async handlePause(): Promise<Response> {
    if (!this.clockState) {
      return new Response(
        JSON.stringify({ error: 'Clock not initialized' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Update game time before pausing
    this.clockState.gameTimeMinutes = this.getCurrentGameTime();
    this.clockState.realStartTime = Date.now();
    this.clockState.paused = true;

    await this.saveState();

    this.broadcast({
      type: 'CLOCK_PAUSED',
      timestamp: Date.now(),
      payload: { gameTime: this.clockState.gameTimeMinutes },
    });

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  private async handleResume(): Promise<Response> {
    if (!this.clockState) {
      return new Response(
        JSON.stringify({ error: 'Clock not initialized' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    this.clockState.realStartTime = Date.now();
    this.clockState.paused = false;

    await this.saveState();

    this.broadcast({
      type: 'CLOCK_RESUMED',
      timestamp: Date.now(),
      payload: { gameTime: this.clockState.gameTimeMinutes },
    });

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  private async handleAdvance(request: Request): Promise<Response> {
    if (!this.clockState) {
      return new Response(
        JSON.stringify({ error: 'Clock not initialized' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const body = await request.json() as { minutes: number };

    // Update current time first
    this.clockState.gameTimeMinutes = this.getCurrentGameTime() + body.minutes;
    this.clockState.realStartTime = Date.now();

    // Check for triggered events
    await this.checkEvents();

    await this.saveState();

    this.broadcast({
      type: 'TIME_UPDATE',
      timestamp: Date.now(),
      payload: this.getTimePayload(),
    });

    return new Response(
      JSON.stringify({ success: true, newTime: this.clockState.gameTimeMinutes }),
      { headers: { 'Content-Type': 'application/json' } }
    );
  }

  // ---------------------------------------------------------------------------
  // WebSocket Handling
  // ---------------------------------------------------------------------------

  private async handleWebSocket(): Promise<Response> {
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];

    this.state.acceptWebSocket(server);

    // Send current state
    if (this.clockState) {
      server.send(JSON.stringify({
        type: 'TIME_UPDATE',
        timestamp: Date.now(),
        payload: this.getTimePayload(),
      }));
    }

    await this.startTicking();

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') return;

    try {
      const data = JSON.parse(message) as { type: string };
      if (data.type === 'PING') {
        ws.send(JSON.stringify({ type: 'PONG', timestamp: Date.now(), payload: null }));
      }
    } catch {
      // Ignore invalid messages
    }
  }

  // ---------------------------------------------------------------------------
  // Time Logic
  // ---------------------------------------------------------------------------

  // The object sleeps between ticks: sockets and the alarm outlive what is in
  // memory, so ask the runtime for them.
  private async startTicking(): Promise<void> {
    if ((await this.state.storage.getAlarm()) === null) await this.state.storage.setAlarm(Date.now() + TICK_MS);
  }

  async alarm(): Promise<void> {
    if (this.state.getWebSockets().length === 0) return; // the next player starts it again
    if (!this.clockState) await this.loadState();

    if (!this.clockState?.paused) {
      await this.checkEvents();
      this.broadcast({ type: 'TIME_UPDATE', timestamp: Date.now(), payload: this.getTimePayload() });
    }
    await this.state.storage.setAlarm(Date.now() + TICK_MS);
  }

  private getCurrentGameTime(): number {
    if (!this.clockState) return 0;

    if (this.clockState.paused) {
      return this.clockState.gameTimeMinutes;
    }

    const realElapsed = (Date.now() - this.clockState.realStartTime) / 1000;
    const gameElapsed = realElapsed / this.clockState.timeScale;

    return this.clockState.gameTimeMinutes + gameElapsed;
  }

  private getTimeOfDay(gameMinutes: number): TimeOfDay {
    const minutesInDay = gameMinutes % 1440; // 24 * 60

    for (const period of TIME_PERIODS) {
      if (minutesInDay >= period.start && minutesInDay < period.end) {
        return period.period;
      }
    }

    return 'MIDNIGHT';
  }

  private parseGameTime(gameMinutes: number): { hours: number; minutes: number; day: number } {
    const day = Math.floor(gameMinutes / 1440) + 1;
    const remainingMinutes = gameMinutes % 1440;
    const hours = Math.floor(remainingMinutes / 60);
    const minutes = Math.floor(remainingMinutes % 60);

    return { hours, minutes, day };
  }

  private formatTime(gameMinutes: number): string {
    const { hours, minutes, day } = this.parseGameTime(gameMinutes);
    const h = hours.toString().padStart(2, '0');
    const m = minutes.toString().padStart(2, '0');
    return `Day ${day}, ${h}:${m}`;
  }

  private getTimePayload(): object {
    const currentTime = this.getCurrentGameTime();
    const { hours, minutes, day } = this.parseGameTime(currentTime);
    const weather = weatherNow();

    return {
      gameTimeMinutes: currentTime,
      day,
      hours,
      minutes,
      timeOfDay: this.getTimeOfDay(currentTime),
      formatted: this.formatTime(currentTime),
      weather,
      weatherName: WEATHER[weather].name,
      paused: this.clockState?.paused ?? false,
    };
  }

  // ---------------------------------------------------------------------------
  // Event System
  // ---------------------------------------------------------------------------

  private async checkEvents(): Promise<void> {
    if (!this.clockState) return;

    const currentTime = this.getCurrentGameTime();
    const triggeredEvents: ScheduledEvent[] = [];

    for (const event of this.clockState.events) {
      if (event.triggerTime <= currentTime) {
        // Check if recurring
        if (event.recurring) {
          if (event.recurring.count === undefined || event.executedCount < event.recurring.count) {
            triggeredEvents.push(event);
            event.executedCount++;
            event.triggerTime += event.recurring.interval;
          }
        } else {
          triggeredEvents.push(event);
        }
      }
    }

    // Remove non-recurring triggered events
    this.clockState.events = this.clockState.events.filter(
      e => e.recurring || e.triggerTime > currentTime
    );

    // Broadcast triggered events
    for (const event of triggeredEvents) {
      this.broadcast({
        type: 'EVENT_TRIGGERED',
        timestamp: Date.now(),
        payload: {
          eventId: event.id,
          eventType: event.type,
          eventPayload: event.payload,
        },
      });
    }

    if (triggeredEvents.length > 0) {
      await this.saveState();
    }
  }

  // ---------------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------------

  private broadcast(message: WorldServerMessage): void {
    const json = JSON.stringify(message);
    for (const ws of this.state.getWebSockets()) {
      try {
        ws.send(json);
      } catch {
        // It is closing
      }
    }
  }

  private async saveState(): Promise<void> {
    if (!this.clockState) return;
    await this.state.storage.put('clock', this.clockState);
  }

  private async loadState(): Promise<void> {
    const stored = await this.state.storage.get<WorldClockState>('clock');
    if (stored) {
      this.clockState = stored;
    } else {
      // Initialize default state
      this.clockState = {
        realStartTime: Date.now(),
        gameTimeMinutes: 360, // Start at 06:00 (dawn)
        events: [],
        timeScale: DEFAULT_TIME_SCALE,
        paused: false,
      };
      await this.saveState();
    }
  }
}

// =============================================================================
// EXPORTS
// =============================================================================

export { TIME_PERIODS };
