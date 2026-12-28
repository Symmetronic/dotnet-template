import { buildBackendFixture } from "#/utils/dotnet-fixture.ts";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const PROJECT = "src/Sample/Sample.csproj";

const PROJECT_FILE = `<Project Sdk="Microsoft.NET.Sdk">
  <ItemGroup>
    <FrameworkReference Include="Microsoft.AspNetCore.App" />
  </ItemGroup>
</Project>
`;

const ENTITY_FRAMEWORK_PROJECT =
  "stand-ins/Microsoft.EntityFrameworkCore/Microsoft.EntityFrameworkCore.csproj";

const ENTITY_FRAMEWORK_PROJECT_FILE = `<Project Sdk="Microsoft.NET.Sdk" />
`;

const PROJECT_FILE_WITH_ENTITY_FRAMEWORK = PROJECT_FILE.replace(
  "</ItemGroup>",
  `  <ProjectReference Include="../../${ENTITY_FRAMEWORK_PROJECT}" />
  </ItemGroup>`,
);

const VALID_MODULE = `using Microsoft.Extensions.DependencyInjection;

namespace Sample;

public static class SampleModule
{
    public static void AddSample(this IServiceCollection services) => services.AddValidation();
}

internal static class Hidden;
`;

const MODULE_WITH_ENDPOINTS = VALID_MODULE.replace(
  "using Microsoft.Extensions",
  "using Microsoft.AspNetCore.Routing;\nusing Microsoft.Extensions",
).replace(
  "services.AddValidation();\n",
  `services.AddValidation();

    public static void MapSample(this IEndpointRouteBuilder endpoints) =>
        ArgumentNullException.ThrowIfNull(endpoints);
`,
);

const MODULE_WITH_WRONG_MAP_METHOD = MODULE_WITH_ENDPOINTS.replace(
  "MapSample",
  "MapEverything",
);

const MODULE_WITH_WRONG_ADD_METHOD = VALID_MODULE.replace(
  "AddSample",
  "AddEverything",
);

const MODULE_WITHOUT_VALIDATION = VALID_MODULE.replace(
  "services.AddValidation()",
  "services.AddOptions()",
);

const MODULE_WITH_INTERFACE = `${VALID_MODULE}
public interface ISample
{
    public SampleResult Find(string name);
}

public sealed record SampleResult(string Name);
`;

const MODULE_WITH_INTERNAL_REGISTRATION = `${VALID_MODULE.replace(
  "public static class SampleModule",
  "internal static class SampleModule",
)}
public interface ISample;
`;

const ENTITY_FRAMEWORK_STAND_IN = `namespace Microsoft.EntityFrameworkCore;

public class DbContext;
`;

const INTERNAL_CONTEXTS = `using Microsoft.EntityFrameworkCore;

namespace Sample;

internal class DirectContext : DbContext;

internal sealed class IndirectContext : DirectContext;

internal static class HiddenContainer
{
    public sealed class NestedContext : DbContext;
}
`;

const VISIBLE_CONTEXTS = `using Microsoft.EntityFrameworkCore;

namespace Sample;

public class DirectContext : DbContext;

public sealed class IndirectContext : DirectContext;

public class Container
{
    public sealed class NestedContext : DbContext;

    protected sealed class ProtectedContext : DbContext;

    internal sealed class InternalContext : DbContext;
}
`;

const MODULE_WITH_WRONG_NAME = VALID_MODULE.replace(
  "class SampleModule",
  "class SampleFeature",
);

function buildModule(
  source: string,
  otherFiles: Readonly<Record<string, string>> = {},
): ReturnType<typeof buildBackendFixture> {
  return buildBackendFixture(PROJECT, {
    [PROJECT]: PROJECT_FILE,
    "src/Sample/SampleModule.cs": source,
    ...otherFiles,
  });
}

function buildModuleWithContexts(
  contexts: string,
): ReturnType<typeof buildBackendFixture> {
  return buildModule(VALID_MODULE, {
    [PROJECT]: PROJECT_FILE_WITH_ENTITY_FRAMEWORK,
    [ENTITY_FRAMEWORK_PROJECT]: ENTITY_FRAMEWORK_PROJECT_FILE,
    "stand-ins/Microsoft.EntityFrameworkCore/DbContext.cs":
      ENTITY_FRAMEWORK_STAND_IN,
    "src/Sample/DirectContext.cs": contexts,
  });
}

describe("modules", () => {
  it("may expose only their registration and enable validation", () => {
    const { succeeded, output } = buildModule(VALID_MODULE);

    assert.ok(succeeded, output);
  });

  it("may map endpoints", () => {
    const { succeeded, output } = buildModule(MODULE_WITH_ENDPOINTS);

    assert.ok(succeeded, output);
  });

  it("must name their registration methods after the module", () => {
    assert.match(
      buildModule(MODULE_WITH_WRONG_ADD_METHOD).output,
      /error STD0011:.*AddEverything/u,
    );
    assert.match(
      buildModule(MODULE_WITH_WRONG_MAP_METHOD).output,
      /error STD0011:.*AddSample, MapEverything/u,
    );
  });

  it("may expose an interface and its result types to other modules", () => {
    const { succeeded, output } = buildModule(MODULE_WITH_INTERFACE);

    assert.ok(succeeded, output);
  });

  it("must expose their registration", () => {
    const { output } = buildModule(MODULE_WITH_INTERNAL_REGISTRATION);

    assert.match(output, /error STD0006:.*SampleModule.*found: ISample/u);
  });

  it("must name their registration after the module", () => {
    const { output } = buildModule(MODULE_WITH_WRONG_NAME);

    assert.match(output, /error STD0006:.*SampleModule.*SampleFeature/u);
  });

  it("may contain internal database contexts", () => {
    const { succeeded, output } = buildModuleWithContexts(INTERNAL_CONTEXTS);

    assert.ok(succeeded, output);
  });

  it("must not expose database contexts, not even indirectly or nested", () => {
    const { output } = buildModuleWithContexts(VISIBLE_CONTEXTS);

    assert.match(output, /error STD0015:.*Sample\.DirectContext/u);
    assert.match(output, /error STD0015:.*Sample\.IndirectContext/u);
    assert.match(output, /error STD0015:.*Sample\.Container\.NestedContext/u);
    assert.match(
      output,
      /error STD0015:.*Sample\.Container\.ProtectedContext/u,
    );
    assert.doesNotMatch(output, /error STD0015:.*InternalContext/u);
  });

  it("must enable validation themselves, so that validation is not skipped silently", () => {
    const { output } = buildModule(MODULE_WITHOUT_VALIDATION);

    assert.match(output, /error STD0007:/u);
  });
});
