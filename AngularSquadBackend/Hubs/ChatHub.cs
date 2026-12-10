using System.Collections.Concurrent;
using AngularSquadBackend.Data;
using Microsoft.AspNetCore.SignalR;

namespace AngularSquadBackend.Hubs;

public record ChatMessage(string User, string Text, DateTime SentAt);

public class ChatHub(ChatStore store) : Hub
{
    private static readonly ConcurrentDictionary<string, string> Users = new();

    public async Task Join(string userName)
    {
        userName = userName.Trim();
        if (userName.Length == 0)
        {
            return;
        }

        if (userName.Length > 20)
        {
            userName = userName[..20];
        }

        Users[Context.ConnectionId] = userName;
        await Clients.Caller.SendAsync("History", await store.RecentAsync());
        await Clients.All.SendAsync("SystemMessage", $"{userName} joined");
        await BroadcastUsers();
    }

    public async Task SendMessage(string text)
    {
        if (string.IsNullOrWhiteSpace(text) ||
            !Users.TryGetValue(Context.ConnectionId, out var user))
        {
            return;
        }

        text = text.Trim();
        if (text.Length > 1000)
        {
            text = text[..1000];
        }

        var message = new ChatMessage(user, text, DateTime.UtcNow);
        await store.SaveAsync(message);
        await Clients.All.SendAsync("ReceiveMessage", message);
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        if (Users.TryRemove(Context.ConnectionId, out var user))
        {
            await Clients.All.SendAsync("SystemMessage", $"{user} left");
            await BroadcastUsers();
        }

        await base.OnDisconnectedAsync(exception);
    }

    private Task BroadcastUsers() =>
        Clients.All.SendAsync("UserList", Users.Values.Distinct().OrderBy(user => user));
}
