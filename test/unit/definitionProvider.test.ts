// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT license.

import { strict as assert } from "assert";
import { join } from "path";
import proxyquire = require("proxyquire");
import type * as vscode from "vscode";

describe("POM definition link ranges", () => {
    for (const element of ["dependency", "plugin"]) {
        it(`includes the closing bracket of the ${element} without reaching the next tag`, async () => {
            const pomPath = join("repository", "artifact-1.0.pom");
            const { definitionProvider }: typeof import("../../src/definition/definitionProvider") = proxyquire.noCallThru().noPreserveCache()(
                "../../src/definition/definitionProvider", {
                    fs: { existsSync: (path: string) => path === pomPath },
                    vscode: {
                        Range: class {
                            constructor(public readonly start: vscode.Position, public readonly end: vscode.Position) { }
                        },
                        Uri: {
                            file: (fsPath: string) => ({ with: (changes: object) => ({ fsPath, ...changes }) })
                        }
                    },
                    "../project/MavenProjectManager": { MavenProjectManager: { get: () => undefined } },
                    "../utils/contextUtils": { localPomPath: () => pomPath }
                });

            const tag = `<${element}><groupId>example</groupId><artifactId>artifact</artifactId><version>1.0</version></${element}>`;
            const source = `<project>${tag}<next/></project>`;
            const positionAt = (offset: number): vscode.Position => ({ line: 0, character: offset } as vscode.Position);
            const document = {
                getText: () => source,
                positionAt,
                offsetAt: (position: vscode.Position) => position.character,
                uri: { fsPath: "pom.xml" }
            } as unknown as vscode.TextDocument;

            const links = await definitionProvider.provideDefinition(
                document, positionAt(source.indexOf("artifact</")), {} as vscode.CancellationToken
            );
            assert.ok(Array.isArray(links));
            assert.equal(links.length, 1);
            const link = links[0] as vscode.LocationLink;
            const range = link.originSelectionRange;
            assert.ok(range);
            assert.equal(source.slice(range.start.character, range.end.character), tag);
            assert.equal(link.targetUri.fsPath, pomPath);
        });
    }
});
