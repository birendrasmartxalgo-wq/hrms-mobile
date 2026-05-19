import { useEffect, useRef, useState, useCallback } from 'react';
import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

function toWsUrl(httpUrl: string): string {
  if (httpUrl.startsWith('https://')) return 'wss://' + httpUrl.slice('https://'.length);
  if (httpUrl.startsWith('http://')) return 'ws://' + httpUrl.slice('http://'.length);
  return httpUrl;
}

export interface WsFrame {
  type: string;
  data?: unknown;
}

interface UseChatSocketOpts {
  /** Frames to invoke per incoming event type */
  on?: Partial<Record<string, (data: any) => void>>;
}

export interface ChatSocket {
  ready: boolean;
  send: (type: string, data: unknown) => boolean;
  joinConversation: (conversationId: string) => void;
  leaveConversation: (conversationId: string) => void;
  sendMessage: (params: { tempId: string; conversationId: string; text: string; replyTo?: string }) => boolean;
  markRead: (messageId: string, conversationId: string) => void;
  typingStart: (conversationId: string) => void;
  typingStop: (conversationId: string) => void;
}

/**
 * Persistent-ish WebSocket connection. Reconnects with exponential backoff (capped).
 *
 * The handlers in `opts.on` are stored in a ref so that updating handler identity
 * doesn't tear down the socket — important for chat threads that re-render often.
 */
export function useChatSocket(opts: UseChatSocketOpts = {}): ChatSocket {
  const wsRef = useRef<WebSocket | null>(null);
  const handlersRef = useRef(opts.on || {});
  const [ready, setReady] = useState(false);
  const reconnectRef = useRef({ attempts: 0, timer: null as any });
  const closedByUserRef = useRef(false);

  // Keep latest handlers without forcing the effect to re-run.
  useEffect(() => {
    handlersRef.current = opts.on || {};
  }, [opts.on]);

  const connect = useCallback(async () => {
    const token = await SecureStore.getItemAsync('hrms_token');
    if (!token) return;

    const url = `${toWsUrl(API_URL)}/api/v1/socket?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      reconnectRef.current.attempts = 0;
      setReady(true);
    };

    ws.onmessage = (ev) => {
      let frame: WsFrame | null = null;
      try {
        frame = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data));
      } catch {
        return;
      }
      if (!frame?.type) return;
      const handler = handlersRef.current[frame.type];
      if (handler) handler(frame.data);
    };

    ws.onclose = () => {
      setReady(false);
      wsRef.current = null;
      if (closedByUserRef.current) return;
      // Exponential backoff, capped at 30s
      const attempts = reconnectRef.current.attempts + 1;
      reconnectRef.current.attempts = attempts;
      const delay = Math.min(30_000, 1000 * Math.pow(2, attempts));
      reconnectRef.current.timer = setTimeout(connect, delay);
    };

    ws.onerror = () => {
      // onclose will follow; reconnect handled there.
    };
  }, []);

  useEffect(() => {
    closedByUserRef.current = false;
    connect();
    return () => {
      closedByUserRef.current = true;
      if (reconnectRef.current.timer) clearTimeout(reconnectRef.current.timer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [connect]);

  const send = useCallback((type: string, data: unknown): boolean => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify({ type, data }));
    return true;
  }, []);

  return {
    ready,
    send,
    joinConversation: (conversationId) => send('conversation:join', { conversationId }),
    leaveConversation: (conversationId) => send('conversation:leave', { conversationId }),
    sendMessage: (params) =>
      send('message:send', {
        tempId: params.tempId,
        conversationId: params.conversationId,
        text: params.text,
        type: 'text',
        ...(params.replyTo ? { replyTo: params.replyTo } : {}),
      }),
    markRead: (messageId, conversationId) =>
      send('message:read', { messageId, conversationId }),
    typingStart: (conversationId) => send('typing:start', { conversationId }),
    typingStop: (conversationId) => send('typing:stop', { conversationId }),
  };
}
