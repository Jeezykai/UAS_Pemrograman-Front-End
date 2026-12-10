using AngularSquadBackend.Hubs;
using MySqlConnector;

namespace AngularSquadBackend.Data;

public class ChatStore
{
    private readonly string _connectionString;

    public ChatStore(IConfiguration configuration)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException(
                "Connection string 'DefaultConnection' is required for live-chat history.");
    }

    public async Task InitAsync()
    {
        await using var connection = new MySqlConnection(_connectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText =
            "CREATE TABLE IF NOT EXISTS signalr_messages (" +
            " id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY," +
            " user_name VARCHAR(50) NOT NULL," +
            " body VARCHAR(1000) NOT NULL," +
            " sent_at DATETIME(3) NOT NULL" +
            ") CHARACTER SET utf8mb4;";
        await command.ExecuteNonQueryAsync();
    }

    public async Task SaveAsync(ChatMessage message)
    {
        await using var connection = new MySqlConnection(_connectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText =
            "INSERT INTO signalr_messages (user_name, body, sent_at) " +
            "VALUES (@user, @body, @sentAt)";
        command.Parameters.AddWithValue("@user", message.User);
        command.Parameters.AddWithValue("@body", message.Text);
        command.Parameters.AddWithValue("@sentAt", message.SentAt);
        await command.ExecuteNonQueryAsync();
    }

    public async Task<List<ChatMessage>> RecentAsync(int limit = 50)
    {
        var messages = new List<ChatMessage>();
        await using var connection = new MySqlConnection(_connectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText =
            "SELECT user_name, body, sent_at FROM signalr_messages " +
            "ORDER BY id DESC LIMIT @limit";
        command.Parameters.AddWithValue("@limit", limit);

        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            var sentAt = DateTime.SpecifyKind(reader.GetDateTime(2), DateTimeKind.Utc);
            messages.Add(new ChatMessage(reader.GetString(0), reader.GetString(1), sentAt));
        }

        messages.Reverse();
        return messages;
    }
}
