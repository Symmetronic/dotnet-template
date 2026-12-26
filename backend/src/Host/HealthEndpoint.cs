using System.Net.Sockets;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http.HttpResults;
using Npgsql;

namespace Host;

internal static class HealthEndpoint
{
    public static void MapHealth(this IEndpointRouteBuilder endpoints) =>
        endpoints
            .MapGet("/api/health", GetHealth)
            .WithName("GetHealth")
            .Produces<HealthResponse>(StatusCodes.Status503ServiceUnavailable);

    private static async Task<
        Results<Ok<HealthResponse>, JsonHttpResult<HealthResponse>>
    > GetHealth(NpgsqlDataSource dataSource, CancellationToken cancellationToken) =>
        await IsReachable(dataSource, cancellationToken)
            ? TypedResults.Ok(new HealthResponse { Status = HealthStatus.Healthy })
            : TypedResults.Json(
                new HealthResponse { Status = HealthStatus.Unhealthy },
                statusCode: StatusCodes.Status503ServiceUnavailable
            );

    private static async Task<bool> IsReachable(
        NpgsqlDataSource dataSource,
        CancellationToken cancellationToken
    )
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

internal sealed record HealthResponse
{
    public required HealthStatus Status { get; init; }
}

[JsonConverter(typeof(JsonStringEnumConverter<HealthStatus>))]
internal enum HealthStatus
{
    [JsonStringEnumMemberName("healthy")]
    Healthy,

    [JsonStringEnumMemberName("unhealthy")]
    Unhealthy,
}
