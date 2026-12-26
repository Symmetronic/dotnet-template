using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

internal static class Module
{
    public static bool IsModule(AnalyzerOptions options) =>
        options.AnalyzerConfigOptionsProvider.GlobalOptions.TryGetValue(
            "build_property.IsModule",
            out var isModule
        ) && string.Equals(isModule, "true", StringComparison.OrdinalIgnoreCase);
}
