import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/api.models';
import { AuthService } from './auth.service';

export interface ChatConfig {
  enabled: boolean;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface StreamCallbacks {
  onToken: (chunk: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

@Injectable({ providedIn: 'root' })
export class ChatApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  getConfig(): Observable<ApiResponse<ChatConfig>> {
    return this.http.get<ApiResponse<ChatConfig>>('/api/v1/chat/config');
  }

  async streamChat(
    messages: ChatTurn[],
    callbacks: StreamCallbacks,
    signal?: AbortSignal
  ): Promise<void> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream, application/json',
    };
    const token = this.auth.token();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    let response: Response;
    try {
      response = await fetch('/api/v1/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({ messages }),
        signal,
      });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        callbacks.onDone();
        return;
      }
      callbacks.onError('Không thể kết nối tới trợ lý AI. Vui lòng thử lại hoặc gọi 098 98 20 101.');
      return;
    }

    if (!response.ok) {
      let msg = 'Trợ lý AI tạm thời không phản hồi. Vui lòng thử lại sau.';
      try {
        const json = await response.json();
        if (json?.message) {
          msg = json.message;
        }
      } catch {
        // non-JSON fallback
      }
      callbacks.onError(msg);
      return;
    }

    if (!response.body) {
      callbacks.onError('Máy chủ không trả về luồng dữ liệu.');
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let finished = false;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
          const block = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          if (this.processSseBlock(block, callbacks)) {
            finished = true;
          }
          boundary = buffer.indexOf('\n\n');
        }
      }
      if (!finished && buffer.trim()) {
        this.processSseBlock(buffer.trim(), callbacks);
      }
      if (!finished) {
        callbacks.onDone();
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        callbacks.onDone();
        return;
      }
      callbacks.onError('Kết nối luồng dữ liệu bị gián đoạn. Vui lòng thử lại.');
    }
  }

  private processSseBlock(block: string, callbacks: StreamCallbacks): boolean {
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (!dataLines.length) {
      return false;
    }
    const rawData = dataLines.join('\n');

    try {
      const parsed = JSON.parse(rawData) as { content?: string; message?: string; done?: boolean };
      if (eventName === 'error') {
        callbacks.onError(parsed.message || 'Trợ lý AI gặp sự cố.');
        return true;
      }
      if (eventName === 'done' || parsed.done) {
        callbacks.onDone();
        return true;
      }
      if (parsed.content) {
        callbacks.onToken(parsed.content);
      }
    } catch {
      // Ignore partial/malformed SSE JSON
    }
    return false;
  }
}
