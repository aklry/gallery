import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BrandIcon } from "@/components/brand-icon";
import { SiteFooter } from "@/components/site-footer";
import "./globals.css";
import { getSiteUrl, siteNavigation } from "@/lib/site";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
    metadataBase: new URL(siteUrl),
    title: {
        default: "映刻图库｜图片收藏、管理与分享",
        template: "%s｜映刻图库",
    },
    description:
        "映刻图库为个人创作者和摄影爱好者提供公共图库、图片管理、私人空间、AI 图片工具和 Windows 桌面端。",
    applicationName: "映刻图库",
    alternates: { canonical: "/" },
    openGraph: {
        type: "website",
        locale: "zh_CN",
        siteName: "映刻图库",
        title: "映刻图库｜图片收藏、管理与分享",
        description:
            "公共图库、私人空间与 Windows 桌面端，帮助你更好地收藏、管理与分享图片。",
        url: "/",
    },
    twitter: {
        card: "summary",
        title: "映刻图库｜图片收藏、管理与分享",
        description:
            "公共图库、私人空间与 Windows 桌面端，帮助你更好地收藏、管理与分享图片。",
    },
};

export default function RootLayout({
    children,
}: Readonly<{ children: ReactNode }>) {
    return (
        <html lang="zh-CN">
            <body>
                <div className="site-shell">
                    <header className="site-header">
                        <div className="container nav-wrap">
                            <a
                                aria-label="映刻图库首页"
                                className="brand"
                                href="/"
                            >
                                <BrandIcon />
                                <span>映刻图库</span>
                            </a>
                            <nav aria-label="主导航" className="site-nav">
                                {siteNavigation.map((item) => (
                                    <a href={item.href} key={item.href}>
                                        {item.label}
                                    </a>
                                ))}
                            </nav>
                        </div>
                    </header>
                    <main>{children}</main>
                    <SiteFooter />
                </div>
            </body>
        </html>
    );
}
