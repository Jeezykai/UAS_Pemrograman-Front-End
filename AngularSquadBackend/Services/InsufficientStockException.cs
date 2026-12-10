namespace AngularSquadBackend.Services;

public sealed class InsufficientStockException(string message) : Exception(message)
{
}
