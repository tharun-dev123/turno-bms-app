import { Client, type IFrame, type IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

import { BACKEND_BASE_URL } from '@/config/api';
import type { BackendBatteryData } from './backendEndpoints';

let client: Client | null = null;

function buildSockJsUrl(): string {
  return `${BACKEND_BASE_URL}/ws-sockjs`;
}

export async function connectWebSocket(token: string): Promise<Client> {
  if (client && client.active && client.connected) {
    return client;
  }
  if (client && client.active) {
    return new Promise<Client>((resolve, reject) => {
      const c = client!;
      const timer = setTimeout(
        () => reject(new Error('connectWebSocket: timeout waiting for active client')),
        10_000,
      );
      const prevConnect = c.onConnect;
      const prevError = c.onStompError;
      c.onConnect = (frame) => {
        clearTimeout(timer);
        if (prevConnect) prevConnect(frame);
        resolve(c);
      };
      c.onStompError = (frame) => {
        clearTimeout(timer);
        if (prevError) prevError(frame);
        reject(new Error(frame.headers['message'] ?? 'STOMP error'));
      };
    });
  }

  const c = new Client({
    webSocketFactory: () => new SockJS(buildSockJsUrl()) as unknown as WebSocket,
    connectHeaders: { Authorization: `Bearer ${token}` },
    reconnectDelay: 5000,
    heartbeatIncoming: 4000,
    heartbeatOutgoing: 4000,
    onWebSocketError: (e) => {
      console.warn('[ws] socket error', e);
    },
  });

  client = c;

  return new Promise<Client>((resolve, reject) => {
    let settled = false;
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };
    const timer = setTimeout(
      () => settle(() => reject(new Error('connectWebSocket: timeout'))),
      10_000,
    );
    c.onConnect = () => settle(() => { clearTimeout(timer); resolve(c); });
    c.onStompError = (frame: IFrame) => {
      const msg = frame.headers['message'] ?? 'STOMP error';
      console.warn('[ws] STOMP error', msg, frame.body);
      settle(() => { clearTimeout(timer); reject(new Error(msg)); });
    };
    c.activate();
  });
}

export function subscribeToDeviceLatest(
  token: string,
  uuid: string,
  callback: (data: BackendBatteryData) => void,
): () => void {
  let active = true;
  let unsubscribe: (() => void) | null = null;

  connectWebSocket(token)
    .then((c) => {
      if (!active) return;
      const sub = c.subscribe(`/topic/devices/${uuid}/latest`, (msg: IMessage) => {
        try {
          const parsed = JSON.parse(msg.body) as BackendBatteryData;
          callback(parsed);
        } catch (e) {
          console.warn('[ws] failed to parse frame', e);
        }
      });
      unsubscribe = () => {
        try {
          sub.unsubscribe();
        } catch (e) {
          console.warn('[ws] unsubscribe error', e);
        }
      };
    })
    .catch((err) => {
      console.warn('[ws] subscribe deferred — connect failed', err);
    });

  return () => {
    active = false;
    if (unsubscribe) unsubscribe();
  };
}

export function disconnectWebSocket(): void {
  if (!client) return;
  try {
    void client.deactivate();
  } catch (e) {
    console.warn('[ws] disconnect error', e);
  }
  client = null;
}
