import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'node:http';
import { verifySessionToken } from '../lib/security.ts';

interface ClientMeta {
  ws: WebSocket;
  isAdmin: boolean;
  watchedOrders: Set<string>;
}

class RealtimeHub {
  private wss: WebSocketServer | null = null;
  private clients = new Set<ClientMeta>();

  attach(server: Server): void {
    if (this.wss) return;
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws) => {
      const meta: ClientMeta = {
        ws,
        isAdmin: false,
        watchedOrders: new Set(),
      };
      this.clients.add(meta);

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString()) as {
            type?: string;
            token?: string;
            orderNumber?: string;
          };

          if (msg.type === 'auth:admin' && msg.token) {
            const session = verifySessionToken(msg.token);
            if (session?.role === 'admin') {
              meta.isAdmin = true;
              ws.send(JSON.stringify({ type: 'auth:ack', role: 'admin' }));
            }
          } else if (msg.type === 'order:subscribe' && msg.orderNumber) {
            const normalized = msg.orderNumber.toUpperCase();
            const tokenSession = msg.token ? verifySessionToken(msg.token) : null;
            const isValidOrderToken =
              tokenSession?.role === 'order_tracker' &&
              String(tokenSession['orderNumber'] || '').toUpperCase() === normalized;
            if (meta.isAdmin || isValidOrderToken) {
              meta.watchedOrders.add(normalized);
              ws.send(
                JSON.stringify({
                  type: 'order:subscribed',
                  orderNumber: normalized,
                }),
              );
            }
          }
        } catch {
          // Ignore malformed client frames
        }
      });

      ws.on('close', () => {
        this.clients.delete(meta);
      });

      ws.on('error', () => {
        this.clients.delete(meta);
      });
    });
  }

  broadcastAdmin(event: string, payload: unknown): void {
    const frame = JSON.stringify({ type: event, payload, ts: Date.now() });
    for (const client of this.clients) {
      if (client.isAdmin && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(frame);
      }
    }
  }

  broadcastOrderUpdate(orderNumber: string, payload: unknown): void {
    const normalized = orderNumber.toUpperCase();
    const frame = JSON.stringify({
      type: 'order:updated',
      orderNumber: normalized,
      payload,
      ts: Date.now(),
    });
    for (const client of this.clients) {
      if (
        client.ws.readyState === WebSocket.OPEN &&
        (client.isAdmin || client.watchedOrders.has(normalized))
      ) {
        client.ws.send(frame);
      }
    }
  }

  broadcastStorefront(event: 'menu:updated' | 'settings:updated', payload: unknown): void {
    const frame = JSON.stringify({ type: event, payload, ts: Date.now() });
    for (const client of this.clients) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(frame);
      }
    }
  }
}

export const realtimeHub = new RealtimeHub();
