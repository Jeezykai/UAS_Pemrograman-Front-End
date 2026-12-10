import { DatePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SignalRNotificationService } from '../../services/signalr-notification.service';

@Component({
  selector: 'app-signalr-notifications',
  imports: [DatePipe, FormsModule],
  templateUrl: './signalr-notifications.html',
  styleUrl: './signalr-notifications.css',
})
export class SignalRNotifications implements OnInit, OnDestroy {
  protected readonly notificationService = inject(SignalRNotificationService);
  protected readonly message = signal('');
  protected readonly isConnecting = signal(true);
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    try {
      await this.notificationService.connect();
    } catch (error: unknown) {
      console.error('Failed to connect to the SignalR notification hub.', error);
      this.error.set(
        'Could not connect to the SignalR server. Start the AngularSquad backend and trust its HTTPS development certificate.',
      );
    } finally {
      this.isConnecting.set(false);
    }
  }

  ngOnDestroy(): void {
    void this.notificationService.disconnect().catch((error: unknown) => {
      console.error('Failed to stop the SignalR notification connection.', error);
    });
  }

  protected async send(): Promise<void> {
    const message = this.message().trim();
    if (!message || this.notificationService.status() !== 'connected') {
      return;
    }

    this.error.set(null);
    try {
      await this.notificationService.send(message);
      this.message.set('');
    } catch (error: unknown) {
      console.error('Failed to send a SignalR notification.', error);
      this.error.set('The notification could not be sent. Check the server connection and try again.');
    }
  }
}
