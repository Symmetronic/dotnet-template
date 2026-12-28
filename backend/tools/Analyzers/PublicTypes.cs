using System.Collections.Immutable;
using Microsoft.CodeAnalysis;

namespace Analyzers;

internal static class PublicTypes
{
    public static ImmutableArray<string> NamesIn(Compilation compilation) =>
        [
            .. In(compilation.Assembly.GlobalNamespace, accessibility =>
                    accessibility == Accessibility.Public
                )
                .Select(type => type.Name)
                .OrderBy(name => name, StringComparer.Ordinal),
        ];

    public static string Describe(ImmutableArray<string> names) =>
        names.IsEmpty ? "no public type" : string.Join(", ", names);

    public static IEnumerable<INamedTypeSymbol> VisibleOutside(Compilation compilation) =>
        In(compilation.Assembly.GlobalNamespace, accessibility =>
            accessibility
                is Accessibility.Public
                    or Accessibility.Protected
                    or Accessibility.ProtectedOrInternal
        );

    private static IEnumerable<INamedTypeSymbol> In(
        INamespaceOrTypeSymbol container,
        Func<Accessibility, bool> isIncluded
    ) =>
        container
            .GetMembers()
            .OfType<INamespaceOrTypeSymbol>()
            .SelectMany(member =>
                member switch
                {
                    INamespaceSymbol => In(member, isIncluded),
                    INamedTypeSymbol type when isIncluded(type.DeclaredAccessibility) => In(
                            type,
                            isIncluded
                        )
                        .Prepend(type),
                    _ => [],
                }
            );
}
