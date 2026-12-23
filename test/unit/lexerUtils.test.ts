// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT license.

import * as assert from "assert";
import { getCurrentNode, getNodePath, getNodesByTag } from "../../src/utils/lexerUtils";

describe("POM XML traversal", () => {
    const pom = "<project><dependencies><dependency><artifactId>demo</artifactId></dependency></dependencies></project>";

    it("finds nested dependency elements", () => {
        const nodes = getNodesByTag(pom, "dependency");
        assert.strictEqual(nodes.length, 1);
        assert.strictEqual(getNodePath(nodes[0]), "project.dependencies.dependency");
    });

    it("finds the innermost node at a text offset", () => {
        const node = getCurrentNode(pom, pom.indexOf("demo"));
        assert.ok(node);
        assert.strictEqual(node.type, "text");
        assert.strictEqual(getNodePath(node), "project.dependencies.dependency.artifactId");
    });
});
