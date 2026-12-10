import { Injectable, signal } from '@angular/core';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
} from '@microsoft/signalr';

export interface LiveChatMessage {
  user: string;
  text: string;
  sentAt: string;
  system?: boolean;
}

export type ChatConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

@Injectable({ providedIn: 'root' })
export class SignalRChatService {
  readonly messages = signal<LiveChatMessage[]>([]);
  readonly users = signal<string[]>([]);
  readonly status = signal<ChatConnectionStatus>('disconnected');

  private connection?: HubConnection;
  private connectionPromise?: Promise<void>;

  connect(userName: string): Promise<void> {
    if (this.connection?.state === HubConnectionState.Connected) {
      return Promise.resolve();
    }

    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    const connection = new HubConnectionBuilder()
      .withUrl('https://localhost:7001/chatHub')
      .withAutomaticReconnect()
      .build();

    connection.on('History', (history: LiveChatMessage[]) => {
      this.messages.set(history);
    });
    connection.on('ReceiveMessage', (message: LiveChatMessage) => {
      this.messages.update((messages) => [...messages, message]);
    });
    connection.on('SystemMessage', (text: string) => {
      this.messages.update((messages) => [
        ...messages,
        { user: 'System', text, sentAt: new Date().toISOString(), system: true },
      ]);
    });
    connection.on('UserList', (users: string[]) => {
      this.users.set(users);
    });
    connection.onreconnecting(() => this.status.set('reconnecting'));
    connection.onreconnected(async () => {
      await connection.invoke('Join', userName);
      this.status.set('connected');
    });
    connection.onclose(() => this.status.set('disconnected'));

    this.connection = connection;
    this.status.set('connecting');
    this.connectionPromise = connection
      .start()
      .then(() => connection.invoke('Join', userName))
      .then(() => {
        this.status.set('connected');
      })
      .catch((error: unknown) => {
        this.connection = undefined;
        this.status.set('disconnected');
        throw error;
      })
      .finally(() => {
        this.connectionPromise = undefined;
      });

    return this.connectionPromise;
  }

  async send(text: string): Promise<void> {
    const connection = this.connection;
    if (!connection || connection.state !== HubConnectionState.Connected) {
      throw new Error('Connect to the chat server before sending a message.');
    }

    await connection.invoke('SendMessage', text);
  }

  async disconnect(): Promise<void> {
    const connection = this.connection;
    this.connection = undefined;
    this.connectionPromise = undefined;

    if (connection) {
      await connection.stop();
    }

    this.messages.set([]);
    this.users.set([]);
    this.status.set('disconnected');
  }
}
