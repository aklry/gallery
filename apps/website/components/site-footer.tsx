import React from "react";

export function SiteFooter() {
    return (
        <footer className="site-footer">
            <div className="site-footer-content">
                <a href="https://www.aklry.com" rel="noreferrer" target="_blank">
                    © aklry {new Date().getFullYear()}
                </a>
                <a href="https://beian.miit.gov.cn" rel="noreferrer" target="_blank">
                    粤ICP备2024244039号
                </a>
            </div>
        </footer>
    );
}
