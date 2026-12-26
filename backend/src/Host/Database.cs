using System.Net.Sockets;
using Npgsql;

namespace Host;

internal sealed class Database(NpgsqlDataSource dataSource)
{
    public async Task<bool> IsReachable(CancellationToken cancellationToken)
    {
        try
        {
            await using var command = dataSource.CreateCommand("SELECT 1");
            _ = await command.ExecuteScalarAsync(cancellationToken);
            return true;
        }
        catch (Exception exception)
            when (exception is NpgsqlException or SocketException or TimeoutException)
        {
            return false;
        }
    }
}

internal static class DatabaseRegistration
{
    public static void AddDatabase(this IServiceCollection services) =>
        services
            .AddSingleton(provider =>
                new NpgsqlDataSourceBuilder(
                    provider.GetRequiredService<IConfiguration>().GetConnectionString("Database")
                        ?? throw new InvalidOperationException(
                            "ConnectionStrings:Database is not set."
                        )
                )
                    .UseLoggerFactory(provider.GetRequiredService<ILoggerFactory>())
                    .Build()
            )
            .AddSingleton<Database>();
}
