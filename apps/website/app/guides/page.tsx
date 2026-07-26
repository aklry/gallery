import type { Metadata } from "next";
import { ButtonLink } from "@/components/button-link";
import { SectionHeading } from "@/components/section-heading";
import { getDesktopDownloadUrl, getGalleryUrl } from "@/lib/site";

export const metadata: Metadata = {
    title: "图片整理与桌面端使用指南",
    description: "从整理个人图片、建立私人空间到 Windows 桌面端批量导入，快速了解如何开始使用映刻图库。",
    alternates: { canonical: "/guides/" },
};

const guides = [
    {
        title: "如何整理个人图片", 
        description: "先按创作主题或使用目的建立分类，再为常用图片补充标签。这样即使图片越来越多，也能通过搜索和筛选快速找到。",
        tag: "图片管理",
    },
    {
        title: "如何建立私人图片空间",
        description: "将自己的拍摄作品、设计素材或长期收藏放进私人空间，与公共图库浏览分开，形成更稳定的个人资料库。",
        tag: "私人空间",
    },
    {
        title: "如何从电脑批量导入图片",
        description: "安装并登录 Windows 桌面端后，在上传入口选择本地图片。批量导入能减少逐张上传的重复操作。",
        tag: "桌面端",
    },
    {
        title: "如何查找并保存需要的图片",
        description: "从公共图库按标签或分类发现图片。你可以先收藏有价值的内容，之后在需要时再保存原图或继续作为创作参考。",
        tag: "公共图库",
    },
] as const;

export default function GuidesPage() {
    const desktopDownloadUrl = getDesktopDownloadUrl();
    const galleryUrl = getGalleryUrl();

    return (
        <>
            <section className="page-hero">
                <div className="container narrow-content">
                    <p className="eyebrow">映刻图库使用指南</p>
                    <h1>从第一张图片开始，建立自己的视觉资料库</h1>
                    <p>
                        用更少的步骤完成收藏、整理、查找和保存。下面的使用指南帮助你从线上图库和 Windows
                        桌面端快速开始。
                    </p>
                </div>
            </section>

            <section className="content-section">
                <div className="container">
                    <SectionHeading
                        description="这些内容采用可持续扩展的结构，后续可继续补充更具体的图文教程和使用案例。"
                        eyebrow="从这里开始"
                        title="四个高频使用场景"
                    />
                    <div className="guide-grid">
                        {guides.map((guide, index) => (
                            <article className="guide-card" key={guide.title}>
                                <span className="guide-index">{String(index + 1).padStart(2, "0")}</span>
                                <p className="guide-tag">{guide.tag}</p>
                                <h2>{guide.title}</h2>
                                <p>{guide.description}</p>
                                {guide.tag === "桌面端" && desktopDownloadUrl ? (
                                    <a download href={desktopDownloadUrl}>
                                        查看相关功能 <span aria-hidden="true">→</span>
                                    </a>
                                ) : (
                                    <a href="/features/">
                                        查看相关功能 <span aria-hidden="true">→</span>
                                    </a>
                                )}
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className="content-section section-tint">
                <div className="container product-bridge">
                    <div>
                        <p className="eyebrow">马上开始</p>
                        <h2>先在线浏览，或直接准备桌面端</h2>
                        <p>在线体验适合先了解产品；当需要批量处理电脑中的图片时，再下载 Windows 桌面端。</p>
                    </div>
                    <div className="hero-actions">
                        <ButtonLink href={galleryUrl} target="_blank" variant="secondary">在线体验</ButtonLink>
                        {desktopDownloadUrl ? (
                            <ButtonLink download href={desktopDownloadUrl}>下载桌面端</ButtonLink>
                        ) : null}
                    </div>
                </div>
            </section>
        </>
    );
}
