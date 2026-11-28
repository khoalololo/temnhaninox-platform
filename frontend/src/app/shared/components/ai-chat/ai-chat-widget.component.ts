import { Component, ElementRef, HostListener, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ChatApiService, ChatTurn } from '../../../core/services/chat-api.service';

interface UiMessage {
  role: 'user' | 'assistant';
  content: string;
}

const SUGGESTED_QUESTIONS_GUEST: readonly string[] = [
  'Xưởng gia công những vật liệu nào?',
  'Nguyên tắc tính giá đặt làm tem nhãn ra sao?',
  'Quy trình đặt hàng và đặt cọc 50% như thế nào?',
  'Xưởng nhận những định dạng file thiết kế nào?',
];

const SUGGESTED_QUESTIONS_AUTH: readonly string[] = [
  'Kiểm tra trạng thái đơn hàng gần đây của tôi',
  'Xưởng gia công những vật liệu nào?',
  'Nguyên tắc tính giá đặt làm tem nhãn ra sao?',
  'Quy trình đặt hàng và đặt cọc 50% như thế nào?',
];

const CHIP_COLORS: readonly string[] = [
  'bg-[#ede9fe] hover:bg-[#ddd6fe]',
  'bg-[#e0f2fe] hover:bg-[#bae6fd]',
  'bg-[#fef3c7] hover:bg-[#fde68a]',
  'bg-[#fce7f3] hover:bg-[#fbcfe8]',
];

@Component({
  selector: 'app-ai-chat-widget',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    @if (enabled()) {
      @if (!isOpen()) {
        <button
          type="button"
          (click)="openPanel()"
          title="Trợ lý AI"
          aria-label="Mở Trợ lý AI"
          class="flex h-14 w-14 items-center justify-center rounded-full bg-[#7c3aed] text-white shadow-lg transition-transform hover:scale-110 hover:bg-[#6d28d9] focus:outline-none focus:ring-2 focus:ring-[#7c3aed] sm:h-16 sm:w-16"
        >
          <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
            <path d="M12 3a7 7 0 0 1 7 7v3a4 4 0 0 1-4 4H9l-4 3v-3.5A7 7 0 0 1 5 10a7 7 0 0 1 7-7Z" />
            <circle cx="9.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
            <circle cx="14.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
          </svg>
        </button>
      } @else {
        <section
          role="dialog"
          aria-modal="true"
          aria-label="Trợ lý AI Kĩ Nghệ NVX"
          class="fixed inset-0 z-50 flex flex-col overflow-hidden bg-bg-elevated text-text-primary shadow-2xl sm:inset-auto sm:bottom-5 sm:right-5 sm:h-[min(560px,calc(100vh-7.5rem))] sm:w-[420px] sm:max-w-[92vw] sm:rounded-[12px]"
        >
          <!-- Header (purple full-bg) -->
          <header class="flex items-center justify-between gap-2 bg-[#ede9fe] px-4 py-3 text-[#1e1b4b]">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#7c3aed] text-white shadow-sm">
                <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M12 3a7 7 0 0 1 7 7v3a4 4 0 0 1-4 4H9l-4 3v-3.5A7 7 0 0 1 5 10a7 7 0 0 1 7-7Z" />
                </svg>
              </span>
              <div class="min-w-0">
                <h2 class="truncate font-heading text-sm font-bold text-[#1e1b4b]">Trợ lý AI</h2>
                <p class="truncate text-[11px] text-[#4c1d95]/80">Hỏi đáp nhanh về vật liệu, quy trình và đơn hàng</p>
              </div>
            </div>
            <div class="flex items-center gap-1.5">
              @if (messages().length > 0) {
                <button
                  type="button"
                  (click)="clearChat()"
                  class="rounded-[6px] bg-[#f7df91] px-2.5 py-1 text-xs font-semibold text-[#202124] transition-colors hover:bg-[#f3d164]"
                >
                  Xóa
                </button>
              }
              <button
                type="button"
                (click)="closePanel()"
                aria-label="Đóng Trợ lý AI"
                class="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-[#ddd6fe] text-[#1e1b4b] transition-colors hover:bg-[#c4b5fd]"
              >
                <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          </header>

          <!-- Disclaimer Banner (warm amber full-bg, dark text) -->
          <div class="bg-[#fef3c7] px-4 py-2 text-[11px] font-medium text-[#202124]">
            AI có thể sai - vui lòng kiểm tra lại với xưởng (098 98 20 101).
          </div>

          <!-- Messages -->
          <div #scrollContainer class="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-bg">
            @if (messages().length === 0) {
              <div class="space-y-3">
                <div class="rounded-[8px] bg-[#f5f3ff] p-3 text-xs leading-relaxed text-[#202124]">
                  Xin chào. Tôi có thể giải đáp về vật liệu gia công, quy trình duyệt mẫu 50% cọc, hóa đơn VAT, hoặc gợi ý cách dùng công cụ
                  <a routerLink="/quote-builder" (click)="closePanel()" class="font-bold text-[#6d28d9] underline">báo giá 3D</a>.
                </div>
                <div class="space-y-2">
                  <p class="text-[11px] font-semibold uppercase tracking-wide text-text-muted">Câu hỏi gợi ý</p>
                  <div class="flex flex-wrap gap-2">
                    @for (q of suggestedQuestions(); track q; let idx = $index) {
                      <button
                        type="button"
                        (click)="sendQuestion(q)"
                        [disabled]="streaming()"
                        [class]="'rounded-[6px] px-3 py-1.5 text-left text-xs font-medium text-[#202124] transition-colors disabled:opacity-50 ' + chipColor(idx)"
                      >
                        {{ q }}
                      </button>
                    }
                  </div>
                </div>
              </div>
            } @else {
              @for (msg of messages(); track $index) {
                <div [class]="msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'">
                  @if (msg.role === 'user') {
                    <div class="max-w-[85%] rounded-[8px] bg-[#ddd6fe] px-3.5 py-2 text-xs font-medium leading-relaxed text-[#1e1b4b] whitespace-pre-wrap">
                      {{ msg.content }}
                    </div>
                  } @else {
                    <div class="max-w-[90%] rounded-[8px] bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-text-primary">
                      @if (msg.content) {
                        <div class="space-y-1 break-words" [innerHTML]="renderMarkdown(msg.content)"></div>
                      } @else if (streaming() && $last) {
                        <span class="italic text-text-muted">Đang trả lời...</span>
                      }
                    </div>
                  }
                </div>
              }
            }

            @if (errorText()) {
              <div class="rounded-[6px] bg-[#fee2e2] px-3 py-2 text-xs font-medium text-[#7f1d1d]">
                {{ errorText() }}
              </div>
            }
          </div>

          <!-- Input -->
          <form (ngSubmit)="submitInput()" class="bg-surface p-3">
            <div class="flex items-stretch gap-2">
              <textarea
                [(ngModel)]="draft"
                name="chatDraft"
                rows="2"
                maxlength="1000"
                [disabled]="streaming()"
                (keydown.enter)="onEnterKey($event)"
                placeholder="Nhập câu hỏi (tối đa 1000 ký tự)..."
                class="flex-1 resize-none rounded-[6px] border border-border bg-bg px-3 py-2 text-xs text-text-primary placeholder:text-text-muted focus:border-[#7c3aed] focus:outline-none disabled:opacity-60"
              ></textarea>
              <button
                type="submit"
                [disabled]="streaming() || !draft.trim()"
                class="inline-flex shrink-0 items-center justify-center rounded-[6px] bg-[#c4b5fd] px-4 text-xs font-bold text-[#1e1b4b] transition-colors hover:bg-[#a78bfa] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {{ streaming() ? 'Đang gửi' : 'Gửi' }}
              </button>
            </div>
          </form>
        </section>
      }
    }
  `,
})
export class AiChatWidgetComponent implements OnInit {
  private readonly chatApi = inject(ChatApiService);
  private readonly auth = inject(AuthService);
  private readonly sanitizer = inject(DomSanitizer);

  @ViewChild('scrollContainer') private scrollContainer?: ElementRef<HTMLElement>;

  readonly enabled = signal(false);
  readonly isOpen = signal(false);
  readonly streaming = signal(false);
  readonly errorText = signal<string | null>(null);
  readonly messages = signal<UiMessage[]>([]);

  draft = '';
  private abortController: AbortController | null = null;

  ngOnInit(): void {
    this.chatApi.getConfig().subscribe({
      next: (res) => {
        this.enabled.set(!!res?.data?.enabled);
      },
      error: () => {
        this.enabled.set(false);
      },
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isOpen()) {
      this.closePanel();
    }
  }

  chipColor(index: number): string {
    return CHIP_COLORS[index % CHIP_COLORS.length];
  }

  renderMarkdown(raw: string): SafeHtml {
    const escaped = raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

    const lines = escaped.split(/\r?\n/);
    const formatted = lines
      .map((line) => {
        let out = line;
        if (/^\s*[-*]\s+/.test(out)) {
          out = out.replace(/^\s*[-*]\s+/, '<span class="mr-1.5 font-bold text-[#7c3aed]">•</span>');
        }
        out = out.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-text-primary">$1</strong>');
        out = out.replace(/`([^`]+?)`/g, '<code class="rounded bg-surface-raised px-1 py-0.5 font-mono text-[11px]">$1</code>');
        return out;
      })
      .join('<br />');

    return this.sanitizer.bypassSecurityTrustHtml(formatted);
  }

  suggestedQuestions(): readonly string[] {
    return this.auth.isAuthenticated() && !this.auth.isAdmin()
      ? SUGGESTED_QUESTIONS_AUTH
      : SUGGESTED_QUESTIONS_GUEST;
  }

  openPanel(): void {
    this.isOpen.set(true);
    this.scrollToBottom();
  }

  closePanel(): void {
    this.isOpen.set(false);
  }

  clearChat(): void {
    this.abortController?.abort();
    this.abortController = null;
    this.streaming.set(false);
    this.errorText.set(null);
    this.messages.set([]);
  }

  onEnterKey(event: Event): void {
    const keyEvent = event as KeyboardEvent;
    if (!keyEvent.shiftKey) {
      keyEvent.preventDefault();
      this.submitInput();
    }
  }

  submitInput(): void {
    const text = this.draft.trim();
    if (!text || this.streaming()) {
      return;
    }
    this.draft = '';
    this.sendQuestion(text);
  }

  sendQuestion(question: string): void {
    const clean = question.trim().slice(0, 1000);
    if (!clean || this.streaming()) {
      return;
    }
    this.errorText.set(null);

    const history: UiMessage[] = [...this.messages(), { role: 'user', content: clean }];
    const payload: ChatTurn[] = history.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    this.messages.set([...history, { role: 'assistant', content: '' }]);
    this.streaming.set(true);
    this.abortController = new AbortController();
    this.scrollToBottom();

    void this.chatApi.streamChat(
      payload,
      {
        onToken: (chunk) => {
          this.messages.update((list) => {
            if (!list.length) return list;
            const copy = [...list];
            const lastIdx = copy.length - 1;
            copy[lastIdx] = {
              ...copy[lastIdx],
              content: copy[lastIdx].content + chunk,
            };
            return copy;
          });
          this.scrollToBottom();
        },
        onDone: () => {
          this.streaming.set(false);
          this.abortController = null;
          this.scrollToBottom();
        },
        onError: (msg) => {
          this.streaming.set(false);
          this.abortController = null;
          this.errorText.set(msg);
          this.messages.update((list) => {
            if (list.length && list[list.length - 1].role === 'assistant' && !list[list.length - 1].content) {
              return list.slice(0, -1);
            }
            return list;
          });
          this.scrollToBottom();
        },
      },
      this.abortController.signal
    );
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      const el = this.scrollContainer?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }, 0);
  }
}
