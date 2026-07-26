import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import HomePage from "./page";

test("links the home download CTA directly to the configured installer", () => {
    const downloadUrl = "https://downloads.example.com/yingke-setup.exe";
    const previousUrl = process.env.NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL;
    const reactGlobal = globalThis as typeof globalThis & { React?: typeof React };
    const previousReact = reactGlobal.React;
    process.env.NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL = downloadUrl;
    reactGlobal.React = React;

    try {
        const markup = renderToStaticMarkup(React.createElement(HomePage));

        assert.match(markup, new RegExp(`href="${downloadUrl}"`));
        assert.match(markup, /download=""/);
        assert.doesNotMatch(markup, /href="\/download\/"/);
    } finally {
        if (previousUrl === undefined) {
            delete process.env.NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL;
        } else {
            process.env.NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL = previousUrl;
        }

        reactGlobal.React = previousReact;
    }
});
