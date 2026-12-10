using Microsoft.AspNetCore.SignalR;

namespace AngularSquadBackend.Hubs;

public class NotificationHub : Hub
{
    public Task SendNotification(string message)
    {
        if (string.IsNullOrWhiteSpace(message))
        {
            return Task.CompletedTask;
        }

        return Clients.All.SendAsync("ReceiveNotification", message.Trim());
    }
}
