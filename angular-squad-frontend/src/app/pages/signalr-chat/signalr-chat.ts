import { DatePipe } from '@angular/common';
import {
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ChatConnectionStatus,
  SignalRChatService,
} from '../../services/signalr-chat.service';

const USER_KEY = 'angular-squad.signalr-chat.user';

const STATUS_LABEL: Record<ChatConnectionStatus, string> = {
  connected: 'Connected',
  connecting: 'Connecting',
  reconnecting: 'Reconnecting',
  disconnected: 'Disconnected',
};

@Component({
  selector: 'app-signalr-chat',
  imports: [DatePipe, FormsModule],
  templateUrl: './signalr-chat.html',
  styleUrl: './signalr-chat.css',
})
export class SignalRChat implements OnDestroy {
  protected readonly chat = inject(SignalRChatService);
  protected readonly userName = signal('');
  protected readonly currentUser = signal('');
  protected readonly draft = signal('');
  protected readonly joined = signal(false);
  protected readonly connecting = signal(false);
  protected readonly error = signal('');
  private readonly messageList = viewChild<ElementRef<HTMLDivElement>>('messageList');

  constructor() {
    effect(() => {
      this.chat.messages();
      this.joined();
      setTimeout(() => {
        const element = this.messageList()?.nativeElement;
        if (element) {
          element.scrollTop = element.scrollHeight;
        }
      });
    });

    const savedName = this.readSavedName();
    if (savedName) {
      this.userName.set(savedName);
      void this.join();
    }
  }

  ngOnDestroy(): void {
    void this.chat.disconnect().catch((error: unknown) => {
      console.error('Failed to disconnect from SignalR live chat.', error);
    });
  }

  protected async join(): Promise<void> {
    const name = this.userName().trim();
    if (!name || this.connecting()) {
      return;
    }

    this.error.set('');
    this.connecting.set(true);
    try {
      await this.chat.connect(name);
      this.currentUser.set(name);
      this.saveName(name);
      this.joined.set(true);
    } catch (error: unknown) {
      console.error('Failed to join SignalR live chat.', error);
      this.error.set(
        'Could not connect to chat. Start the AngularSquad backend and ensure its HTTPS development certificate is trusted.',
      );
    } finally {
      this.connecting.set(false);
    }
  }

  protected async send(): Promise<void> {
    const text = this.draft().trim();
    if (!text || this.chat.status() !== 'connected') {
      return;
    }

    this.error.set('');
    try {
      await this.chat.send(text);
      this.draft.set('');
    } catch (error: unknown) {
      console.error('Failed to send a SignalR chat message.', error);
      this.error.set('Message could not be sent. Check the connection and try again.');
    }
  }

  protected async leave(): Promise<void> {
    this.error.set('');
    try {
      await this.chat.disconnect();
      this.saveName(null);
      this.currentUser.set('');
      this.joined.set(false);
    } catch (error: unknown) {
      console.error('Failed to leave SignalR live chat.', error);
      this.error.set('Could not disconnect cleanly. Try leaving again.');
    }
  }

  protected statusLabel(): string {
    return STATUS_LABEL[this.chat.status()];
  }

  protected initial(name: string): string {
    return name.trim().charAt(0).toUpperCase();
  }

  protected hue(name: string): number {
    let value = 0;
    for (const character of name) {
      value = (value * 31 + character.charCodeAt(0)) % 360;
    }
    return value;
  }

  private readSavedName(): string {
    try {
      return sessionStorage.getItem(USER_KEY) ?? '';
    } catch (error: unknown) {
      console.warn('Could not read the saved live-chat name from session storage.', error);
      return '';
    }
  }

  private saveName(name: string | null): void {
    try {
      if (name) {
        sessionStorage.setItem(USER_KEY, name);
      } else {
        sessionStorage.removeItem(USER_KEY);
      }
    } catch (error: unknown) {
      console.warn('Could not save the live-chat name to session storage.', error);
    }
  }
}
