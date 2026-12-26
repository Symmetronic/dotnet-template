import { createBackendFixture } from "#/utils/dotnet-fixture.ts";
import { createFixtureProject } from "#/utils/fixture-project.ts";
import { NPM_PACKAGE_DIRECTORIES } from "#/utils/npm-packages.ts";
import { REPOSITORY_DIRECTORY } from "#/utils/repository-directory.ts";
import {
  readRepositoryFile,
  readRepositoryJson,
} from "#/utils/repository-files.ts";
import assert from "node:assert/strict";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { join } from "node:path";
import { describe, it } from "node:test";
import { z } from "zod";

const COPYRIGHT = /^Copyright \(c\) \d{4} (?<holder>.+)$/mu;

const AUTHOR_NAME = /^(?<name>[^<(]+?)\s*(?:[<(]|$)/u;

const DEPENDENCY = { name: "dependency", version: "1.0.0" } as const;

const COPYLEFT_LICENSES = ["GPL-3.0", "MPL-2.0"] as const;

const LICENSE_CHECKS = [
  { packageDirectory: ".", script: "license:check:root" },
  { packageDirectory: "frontend", script: "license:check" },
  { packageDirectory: "tests", script: "license:check" },
] as const;

const PACKAGE_WITH_COMMERCIAL_LICENSE = "MediatR";

const PROJECT_WITH_COMMERCIAL_PACKAGE = `<Project Sdk="Microsoft.NET.Sdk">
  <ItemGroup>
    <PackageReference Include="${PACKAGE_WITH_COMMERCIAL_LICENSE}" />
  </ItemGroup>
</Project>
`;

const license = readRepositoryFile("LICENSE");

function runNpmLicenseCheck(
  { packageDirectory, script }: (typeof LICENSE_CHECKS)[number],
  dependencyLicense: string | undefined,
): SpawnSyncReturns<string> {
  using project = createFixtureProject({
    filesToWrite: {
      "package.json": JSON.stringify({
        name: "fixture",
        version: "1.0.0",
        private: true,
        dependencies: { [DEPENDENCY.name]: DEPENDENCY.version },
      }),
      [`node_modules/${DEPENDENCY.name}/package.json`]: JSON.stringify({
        ...DEPENDENCY,
        license: dependencyLicense,
      }),
    },
  });

  return spawnSync("npm", ["run", script, "--", "--start", project.directory], {
    cwd: join(REPOSITORY_DIRECTORY, packageDirectory),
    encoding: "utf8",
  });
}

function runNuGetLicenseCheckWithCommercialPackage(): SpawnSyncReturns<string> {
  const { scripts } = readRepositoryJson(
    "package.json",
    z.object({ scripts: z.object({ "license:check:backend": z.string() }) }),
  );
  using fixture = createBackendFixture({
    "App.slnx": `<Solution><Project Path="Fixture/Fixture.csproj" /></Solution>`,
    "Fixture/Fixture.csproj": PROJECT_WITH_COMMERCIAL_PACKAGE,
    "Directory.Packages.props": readRepositoryFile(
      "backend/Directory.Packages.props",
    ).replace(
      "  </ItemGroup>",
      `<PackageVersion Include="${PACKAGE_WITH_COMMERCIAL_LICENSE}" Version="[13.0.0]" /></ItemGroup>`,
    ),
    ".config/dotnet-tools.json": readRepositoryFile(
      "backend/.config/dotnet-tools.json",
    ),
    "allowed-licenses.json": readRepositoryFile(
      "backend/allowed-licenses.json",
    ),
    "license-url-mappings.json": readRepositoryFile(
      "backend/license-url-mappings.json",
    ),
  });

  fixture.run("dotnet", ["restore"]);

  return fixture.run("sh", [
    "-c",
    scripts["license:check:backend"].replace("cd backend && ", ""),
  ]);
}

describe("licenses", () => {
  describe("project license", () => {
    for (const packageDirectory of NPM_PACKAGE_DIRECTORIES) {
      const packageFile = join(packageDirectory, "package.json");
      const packageJson = readRepositoryJson(
        packageFile,
        z.object({ author: z.string(), license: z.string() }),
      );

      it(`LICENSE matches the license in ${packageFile}`, () => {
        const [title] = license.split("\n");

        assert.equal(title, `${packageJson.license} License`);
      });

      it(`LICENSE names the author from ${packageFile} as copyright holder`, () => {
        assert.equal(
          COPYRIGHT.exec(license)?.groups?.["holder"],
          AUTHOR_NAME.exec(packageJson.author)?.groups?.["name"],
        );
      });
    }
  });

  for (const check of LICENSE_CHECKS) {
    describe(`license check of npm package ${check.packageDirectory}`, () => {
      it("accepts dependencies with a permissive license", () => {
        const result = runNpmLicenseCheck(check, "MIT");

        assert.equal(result.status, 0, result.stderr);
      });

      for (const copyleftLicense of COPYLEFT_LICENSES) {
        it(`rejects dependencies licensed under ${copyleftLicense}`, () => {
          const result = runNpmLicenseCheck(check, copyleftLicense);

          assert.notEqual(result.status, 0);
          assert.match(result.stderr, /which is not permitted/u);
        });
      }

      it("rejects dependencies without a license", () => {
        const result = runNpmLicenseCheck(check, undefined);

        assert.notEqual(result.status, 0);
        assert.match(result.stderr, /"UNKNOWN" which is not permitted/u);
      });
    });
  }

  it("license check of backend rejects packages with a commercial license", () => {
    const { status, stdout } = runNuGetLicenseCheckWithCommercialPackage();

    assert.notEqual(status, 0);
    assert.match(stdout, new RegExp(PACKAGE_WITH_COMMERCIAL_LICENSE, "u"));
  });
});
