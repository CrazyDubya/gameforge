/**
 * Surge Protocol - WarTheater Durable Object
 *
 * A live feed of the faction wars. The wars themselves are in D1 (see
 * api/faction/wars.ts); this only passes on what the API reports, so a client
 * can watch but cannot change a war through it.
 */

import { DurableObject } from 'cloudflare:workers';

export interface WarFeedMessage {
  type: 'WAR_UPDATE';
  payload: {
    warId: string;
    /** The character whose action this was */
    characterId: string;
  };
}

export class WarTheater extends DurableObject<unknown> {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    // Answers keepalives without waking the object
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair('{"type":"PING"}', '{"type":"PONG"}')
    );
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') === 'websocket') {
      const { 0: client, 1: server } = new WebSocketPair();
      this.ctx.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    // Only the Worker can reach this path: the public route is /ws/war-theater
    if (request.method === 'POST' && new URL(request.url).pathname === '/broadcast') {
      const message = await request.text();
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.send(message);
        } catch {
          // Already closing
        }
      }
      return new Response(null, { status: 204 });
    }

    return new Response('Expected a WebSocket', { status: 426 });
  }

  webSocketMessage(): void {
    // The feed is one way
  }

  webSocketClose(ws: WebSocket, code: number): void {
    // 1005 and 1006 cannot be sent back
    ws.close(code === 1005 || code === 1006 ? 1000 : code);
  }
}
