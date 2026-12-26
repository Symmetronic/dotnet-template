using System.Collections.Immutable;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.Diagnostics;

namespace Analyzers;

[DiagnosticAnalyzer(LanguageNames.CSharp)]
public sealed class ModuleInterfaceAnalyzer : CodingStandardsAnalyzer
{
    private static readonly DiagnosticDescriptor _rule = Rule.CreateForCompilation(
        "STD0006",
        "Expose a module through one public type",
        "Make {0} the only public type of this module and everything else internal, but found: {1}"
    );

    public override ImmutableArray<DiagnosticDescriptor> SupportedDiagnostics => [_rule];

    protected override void RegisterActions(AnalysisContext context) =>
        context.RegisterCompilationAction(ReportInterface);

    private static void ReportInterface(CompilationAnalysisContext context)
    {
        if (!Module.IsModule(context.Options))
        {
            return;
        }
        var expectedType = $"{context.Compilation.AssemblyName}Module";
        var publicTypes = PublicTypes(context.Compilation.Assembly.GlobalNamespace)
            .Select(type => type.Name)
            .OrderBy(name => name, StringComparer.Ordinal)
            .ToImmutableArray();
        if (publicTypes.SequenceEqual([expectedType], StringComparer.Ordinal))
        {
            return;
        }
        var found = publicTypes.IsEmpty ? "no public type" : string.Join(", ", publicTypes);
        context.ReportDiagnostic(Diagnostic.Create(_rule, Location.None, expectedType, found));
    }

    private static IEnumerable<INamedTypeSymbol> PublicTypes(INamespaceOrTypeSymbol container) =>
        container
            .GetMembers()
            .OfType<INamespaceOrTypeSymbol>()
            .SelectMany(member =>
                member switch
                {
                    INamespaceSymbol => PublicTypes(member),
                    INamedTypeSymbol { DeclaredAccessibility: Accessibility.Public } type =>
                        PublicTypes(type).Prepend(type),
                    _ => [],
                }
            );
}
