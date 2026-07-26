import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SiteFooter } from "./site-footer";

test("renders the same legal links as the web footer", () => {
    const markup = renderToStaticMarkup(createElement(SiteFooter));

    assert.match(markup, new RegExp(`\u00a9 aklry ${new Date().getFullYear()}`));
    assert.ok(markup.includes('href="https://www.aklry.com"'));
    assert.ok(markup.includes('href="https://beian.miit.gov.cn"'));
    assert.ok(markup.includes("\u7ca4\u0049\u0043\u0050\u5907\u0032\u0030\u0032\u0034\u0032\u0034\u0034\u0030\u0033\u0039\u53f7"));
});
