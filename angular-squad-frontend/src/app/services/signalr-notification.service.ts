import { Injectable, signal } from '@angular/core';
import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
} from '@microsoft/signalr';

export type NotificationConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export interface LiveNotification {
  message: string;
  receivedAt: Date;
}

@Injectable({ providedIn: 'root' })
export class SignalRNotificationService {
  readonly notifications = signal<LiveNotification[]>([]);
  readonly status = signal<NotificationConnectionStatus>('disconnected');

  private connection?: HubConnection;
  private connectionPromise?: Promise<void>;

  connect(): Promise<void> {
    if (this.connection?.state === HubConnectionState.Connected) {
      return Promise.resolve();
    }

    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    const connection = new HubConnectionBuilder()
      .withUrl('https://localhost:7001/notificationHub')
      .withAutomaticReconnect()
      .build();

    connection.on('ReceiveNotification', (message: string) => {
      this.notifications.update((items) => [
        { message, receivedAt: new Date() },
        ...items,
      ]);
    });
    connection.onreconnecting(() => this.status.set('reconnecting'));
    connection.onreconnected(() => this.status.set('connected'));
    connection.onclose(() => this.status.set('disconnected'));

    this.connection = connection;
    this.status.set('connecting');
    this.connectionPromise = connection
      .start()
      .then(() => this.status.set('connected'))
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

  async send(message: string): Promise<void> {
    const connection = this.connection;
    if (!connection || connection.state !== HubConnectionState.Connected) {
      throw new Error('Connect to the notification server before sending a notification.');
    }

    await connection.invoke('SendNotification', message);
  }

  async disconnect(): Promise<void> {
    const connection = this.connection;
    this.connection = undefined;
    this.connectionPromise = undefined;

    if (connection) {
      await connection.stop();
    }
    this.status.set('disconnected');
  }
}
