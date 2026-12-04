// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT license.

import { strict as assert } from "assert";
import proxyquire = require("proxyquire");

const loader = proxyquire.noCallThru().noPreserveCache();

function fixture(includedPoms: string[]) {
    const workspaceFolder = { uri: { fsPath: "/workspace" } };
    const excludedPom = "/workspace/target/pom.xml";
    const candidates: string[][] = [];

    class Project {
        public readonly modules: string[] = [];
        public readonly name: string;

        constructor(public readonly pomPath: string) {
            this.name = pomPath;
        }

        public parsePom(): void {
            // These tests exercise discovery and selection, not XML parsing.
        }
    }

    const { MavenProjectManager }: typeof import("../../src/project/MavenProjectManager") =
        loader("../../src/project/MavenProjectManager", {
            "../explorer/model/MavenProject": { MavenProject: Project },
            "../Settings": { Settings: { excludedFolders: () => ["**/target"], Pomfile: { globPattern: () => "**/pom.xml" } } },
            vscode: {
                RelativePattern: class {
                    constructor(public readonly base: typeof workspaceFolder, public readonly pattern: string) { }
                },
                workspace: {
                    workspaceFolders: [workspaceFolder],
                    findFiles: async (include: { base: typeof workspaceFolder; pattern: string }, exclude: string) => {
                        assert.equal(include.base, workspaceFolder);
                        assert.equal(include.pattern, "**/pom.xml");
                        assert.equal(exclude, "{**/target}");
                        return includedPoms.map(fsPath => ({ fsPath }));
                    }
                }
            }
        });

    const { selectProjectIfNecessary }: typeof import("../../src/utils/uiUtils") =
        loader("../../src/utils/uiUtils", {
            "../project/MavenProjectManager": { MavenProjectManager },
            "../mavenOutputChannel": {},
            "./errorUtils": {},
            "vscode-extension-telemetry-wrapper": {},
            vscode: {
                window: {
                    showQuickPick: async (items: { detail: string }[]) => {
                        candidates.push(items.map(item => item.detail));
                        return items[0];
                    }
                }
            }
        });

    // The file watcher can cache a POM that discovery would exclude.
    includedPoms.forEach(pom => MavenProjectManager.add(pom));
    MavenProjectManager.add(excludedPom);
    return { candidates, selectProjectIfNecessary };
}

describe("Maven project picker", () => {
    it("does not offer cached POMs from excluded folders", async () => {
        const first = "/workspace/first/pom.xml";
        const second = "/workspace/second/pom.xml";
        const { candidates, selectProjectIfNecessary } = fixture([first, second]);

        assert.equal((await selectProjectIfNecessary())?.pomPath, first);
        assert.deepEqual(candidates, [[first, second]]);
    });

    it("automatically selects the one eligible POM even if an excluded POM is cached", async () => {
        const eligible = "/workspace/real/pom.xml";
        const { candidates, selectProjectIfNecessary } = fixture([eligible]);

        assert.equal((await selectProjectIfNecessary())?.pomPath, eligible);
        assert.deepEqual(candidates, []);
    });

    it("does not select a project if only an excluded POM is cached", async () => {
        const { candidates, selectProjectIfNecessary } = fixture([]);

        assert.equal(await selectProjectIfNecessary(), undefined);
        assert.deepEqual(candidates, []);
    });
});
