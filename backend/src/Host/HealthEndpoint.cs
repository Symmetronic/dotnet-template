using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Http.HttpResults;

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
    > GetHealth(Database database, CancellationToken cancellationToken) =>
        await database.IsReachable(cancellationToken)
            ? TypedResults.Ok(new HealthResponse { Status = HealthStatus.Healthy })
            : TypedResults.Json(
                new HealthResponse { Status = HealthStatus.Unhealthy },
                statusCode: StatusCodes.Status503ServiceUnavailable
            );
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
