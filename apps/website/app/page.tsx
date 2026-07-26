import type { Metadata } from "next";
import { ButtonLink } from "@/components/button-link";
import { FaqList } from "@/components/faq-list";
import { FeatureGrid } from "@/components/feature-grid";
import { JsonLd } from "@/components/json-ld";
import { SectionHeading } from "@/components/section-heading";
import { frequentlyAskedQuestions, getDesktopDownloadUrl, getGalleryUrl, getSiteUrl } from "@/lib/site";

export const metadata: Metadata = {
    title: "图片收藏、管理与分享",
    description: "映刻图库将公共图库、图片管理、私人空间、AI 图片工具和 Windows 桌面端集中在一起，让个人创作者更好地整理和分享图片。",
    alternates: { canonical: "/" },
};

const scenarios = [
    {
        title: "整理灵感与作品",
        description: "把分散在不同设备和文件夹中的图片集中起来，用标签、分类和收藏建立自己的视觉资料库。",
        index: "01",
    },
    {
        title: "保存私人图片",
        description: "在私人空间中组织个人作品、拍摄素材和参考图，让每一张图片都有清晰的位置。",
        index: "02",
    },
    {
        title: "在电脑上批量导入",
        description: "使用 Windows 桌面端一次导入本地图片，也能将需要的原图原生保存到电脑。",
        index: "03",
    },
] as const;

export default function HomePage() {
    const desktopDownloadUrl = getDesktopDownloadUrl();
    const galleryUrl = getGalleryUrl();
    const siteUrl = getSiteUrl();
    const softwareSchema = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "映刻图库",
        applicationCategory: "PhotographyApplication",
        operatingSystem: "Windows",
        url: siteUrl,
        description: "面向个人创作者和摄影爱好者的云端图片管理、收藏、分享与 Windows 桌面端工具。",
        featureList: ["公共图库浏览", "图片标签与分类", "私人图片空间", "AI 图片工具", "本地批量导入", "原图保存"],
    };
    const faqSchema = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: frequentlyAskedQuestions.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: {
                "@type": "Answer",
                text: item.answer,
            },
        })),
    };

    return (
        <>
            <JsonLd data={softwareSchema} />
            <JsonLd data={faqSchema} />
            <section className="hero-section">
                <div className="container">
                    <div className="hero-panel">
                        <div className="hero-copy">
                            <p className="eyebrow">云端图片管理 · 桌面端协作</p>
                            <h1>让图片被更好地收藏、管理与分享</h1>
                            <p className="hero-description">
                                公共图库、个人空间与 AI 图片工具，集中在一个更适合长期使用的云端图片空间。
                            </p>
                            <div className="hero-actions">
                                {desktopDownloadUrl ? (
                                    <ButtonLink download href={desktopDownloadUrl}>免费下载 Windows 版</ButtonLink>
                                ) : null}
                                <ButtonLink href={galleryUrl} target="_blank" variant="secondary">
                                    在线体验
                                </ButtonLink>
                            </div>
                            <p className="hero-note">当前桌面端支持 Windows x64，需要网络连接。</p>
                        </div>
                        <div aria-hidden="true" className="hero-art">
                            <div className="hero-art-glow" />
                            <div className="hero-window">
                                <div className="window-bar"><span /><span /><span /></div>
                                <div className="window-content">
                                    <div className="window-sidebar">图库<br />收藏<br />空间</div>
                                    <div className="window-gallery">
                                        <div className="art-card art-card-large" />
                                        <div className="art-card art-card-warm" />
                                        <div className="art-card art-card-cool" />
                                        <div className="art-card art-card-dark" />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="hero-summary-grid">
                        <article><span>图片管理</span><p>标签、分类与批量操作</p></article>
                        <article><span>私人空间</span><p>按自己的方式保存作品</p></article>
                        <article><span>桌面端</span><p>本地批量导入与原图保存</p></article>
                    </div>
                </div>
            </section>

            <section className="content-section" id="scenarios">
                <div className="container split-section">
                    <SectionHeading
                        description="无论是积累灵感、整理拍摄素材，还是保存个人作品，映刻图库都让图片拥有更容易查找和使用的结构。"
                        eyebrow="为个人创作者而设"
                        title="让图片不再散落在各处"
                    />
                    <div className="scenario-list">
                        {scenarios.map((scenario) => (
                            <article className="scenario-item" key={scenario.index}>
                                <span>{scenario.index}</span>
                                <div><h3>{scenario.title}</h3><p>{scenario.description}</p></div>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className="content-section section-tint" id="features">
                <div className="container">
                    <SectionHeading
                        description="从寻找灵感、整理图片到本地导入，围绕图片长期使用的每个环节提供清晰能力。"
                        eyebrow="产品功能"
                        title="一个更有条理的图片空间"
                    />
                    <FeatureGrid />
                    <div className="inline-action">
                        <ButtonLink href="/features/" variant="text">查看全部功能 <span aria-hidden="true">→</span></ButtonLink>
                    </div>
                </div>
            </section>

            <section className="content-section faq-section">
                <div className="container split-section">
                    <SectionHeading
                        description="关于使用范围、桌面端和下载方式的常见问题，都可以在这里快速了解。"
                        eyebrow="常见问题"
                        title="开始使用前，先了解这些"
                    />
                    <FaqList questions={frequentlyAskedQuestions} />
                </div>
            </section>
        </>
    );
}
