import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BrandIcon } from "./brand-icon";

test("renders the application icon as a decorative brand image", () => {
    const markup = renderToStaticMarkup(createElement(BrandIcon));

    assert.match(markup, /class="brand-icon"/);
    assert.match(markup, /src="\/icon\.svg"/);
    assert.match(markup, /alt=""/);
});
