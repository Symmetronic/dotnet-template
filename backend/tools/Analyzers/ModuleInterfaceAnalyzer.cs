using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class ModuleInterfaceAnalyzer : CodingStandardsAnalyzer
{
    private const string DatabaseContext = "Microsoft.EntityFrameworkCore.DbContext";

    private static readonly DiagnosticDescriptor _registrationRule = Rule.CreateForCompilation(
        "STD0006",
        "Register a module through a public type named after it",
        "Add the public type {0} that registers this module, so that every module is found and added the same way, but found: {1}"
    );

    private static readonly DiagnosticDescriptor _databaseContextRule = Rule.CreateForCompilation(
        "STD0015",
        "Keep the database context of a module internal",
        "Make {0} internal: a visible DbContext lets other modules read and change the data of this module without going through its interface"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics =>
        [_registrationRule, _databaseContextRule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterCompilationAction(ReportInterface);

    private static void ReportInterface(CompilationAnalysisContext context)
    {
        if (!ProjectKind.IsModule(context.Options))
        {
            return;
        }
        var visibleTypes = PublicTypes.VisibleOutside(context.Compilation).ToImmutableArray();
        ReportMissingRegistration(context, visibleTypes);
        ReportDatabaseContexts(context, visibleTypes);
    }

    private static void ReportMissingRegistration(
        CompilationAnalysisContext context,
        ImmutableArray<INamedTypeSymbol> visibleTypes
    )
    {
        var expectedType = $"{context.Compilation.AssemblyName}Module";
        if (
            visibleTypes.Any(type =>
                type.ContainingType is null
                && string.Equals(type.Name, expectedType, StringComparison.Ordinal)
            )
        )
        {
            return;
        }
        context.ReportDiagnostic(
            Diagnostic.Create(
                _registrationRule,
                Location.None,
                expectedType,
                PublicTypes.Describe(PublicTypes.NamesIn(context.Compilation))
            )
        );
    }

    private static void ReportDatabaseContexts(
        CompilationAnalysisContext context,
        ImmutableArray<INamedTypeSymbol> visibleTypes
    )
    {
        foreach (var type in visibleTypes.Where(InheritsFromDatabaseContext))
        {
            context.ReportDiagnostic(
                Diagnostic.Create(_databaseContextRule, Location.None, type.ToDisplayString())
            );
        }
    }

    private static bool InheritsFromDatabaseContext(INamedTypeSymbol type)
    {
        for (var baseType = type.BaseType; baseType is not null; baseType = baseType.BaseType)
        {
            if (
                string.Equals(baseType.ToDisplayString(), DatabaseContext, StringComparison.Ordinal)
            )
            {
                return true;
            }
        }
        return false;
    }
}
