'use client';

import { useEffect } from 'react';
import { getWebSocketEmitter } from '@/lib/websocket';
import type { WsEventHandler } from '@/lib/websocket';
import type { WsEvent } from '@/types/events';

export type { WsEvent, WsEventHandler };

export function useWebSocket(handler: WsEventHandler) {
  useEffect(() => {
    const emitter = getWebSocketEmitter();
    return emitter.subscribe(handler);
  }, [handler]);
}
