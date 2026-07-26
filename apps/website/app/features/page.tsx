import type { Metadata } from "next";
import { ButtonLink } from "@/components/button-link";
import { FeatureGrid } from "@/components/feature-grid";
import { SectionHeading } from "@/components/section-heading";
import { getDesktopDownloadUrl, getGalleryUrl } from "@/lib/site";

export const metadata: Metadata = {
    title: "图片管理、私人空间与 AI 图片工具",
    description: "了解映刻图库的公共图库浏览、图片标签与分类、私人图片空间、AI 图片工具，以及 Windows 桌面端批量导入和原图保存能力。",
    alternates: { canonical: "/features/" },
};

const capabilityDetails = [
    {
        title: "发现与保存公共图库中的图片",
        text: "在公共图库中按分类、标签和关键词浏览图片。看到值得保留的作品时，可以收藏、下载，并让它成为下一次创作的参考。",
    },
    {
        title: "通过标签和分类整理图片",
        text: "图片数量增长后，依靠文件夹往往不够。映刻图库用标签、分类和批量操作帮助你更快定位素材，保持图库可查找、可复用。",
    },
    {
        title: "用私人空间保存自己的作品",
        text: "为个人拍摄、创作素材和长期收藏建立私人空间。图片与公开图库分开管理，依然可以按照自己的方式组织内容。",
    },
    {
        title: "把 AI 图片工具放进工作流",
        text: "需要继续探索图片创意时，可以使用 AI 编辑、扩图和生成能力，让灵感、处理和保存不再分散在多个工具之间。",
    },
] as const;

export default function FeaturesPage() {
    const desktopDownloadUrl = getDesktopDownloadUrl();
    const galleryUrl = getGalleryUrl();

    return (
        <>
            <section className="page-hero">
                <div className="container narrow-content">
                    <p className="eyebrow">映刻图库功能</p>
                    <h1>从发现灵感到管理作品，围绕图片长期使用而设计</h1>
                    <p>
                        映刻图库将公共图库、个人图片管理、私人空间、AI 图片工具和 Windows
                        桌面端连接在一起，帮助个人创作者建立自己的视觉资料库。
                    </p>
                    <div className="hero-actions">
                        {desktopDownloadUrl ? (
                            <ButtonLink download href={desktopDownloadUrl}>下载 Windows 桌面端</ButtonLink>
                        ) : null}
                        <ButtonLink href={galleryUrl} target="_blank" variant="secondary">
                            在线体验
                        </ButtonLink>
                    </div>
                </div>
            </section>

            <section className="content-section">
                <div className="container">
                    <SectionHeading
                        description="每项能力都从真实的图片使用习惯出发：先发现，再收集，持续整理，最后在需要时快速找到。"
                        eyebrow="核心能力"
                        title="图片管理不该只是存放"
                    />
                    <FeatureGrid variant="list" />
                </div>
            </section>

            <section className="content-section section-tint">
                <div className="container detail-grid">
                    {capabilityDetails.map((detail, index) => (
                        <article className="detail-card" key={detail.title}>
                            <span>{String(index + 1).padStart(2, "0")}</span>
                            <h2>{detail.title}</h2>
                            <p>{detail.text}</p>
                        </article>
                    ))}
                </div>
            </section>

            <section className="content-section">
                <div className="container product-bridge">
                    <div>
                        <p className="eyebrow">Windows 桌面端</p>
                        <h2>从本地批量导入，继续在云端整理</h2>
                        <p>
                            当图片主要留在电脑中时，使用桌面端一次导入本地文件；需要保存时，也能把原图直接下载到本机。
                        </p>
                    </div>
                    {desktopDownloadUrl ? (
                        <ButtonLink download href={desktopDownloadUrl}>了解桌面端下载 <span aria-hidden="true">→</span></ButtonLink>
                    ) : null}
                </div>
            </section>
        </>
    );
}
