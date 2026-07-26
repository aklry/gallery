import type { ReactNode } from "react";

export type Feature = {
    number: string;
    title: string;
    description: string;
    icon: ReactNode;
};

export const productFeatures: Feature[] = [
    {
        number: "01",
        title: "公共图库",
        description: "按分类和标签发现图片，在需要时直接浏览、收藏与保存。",
        icon: "✦",
    },
    {
        number: "02",
        title: "图片管理",
        description: "用标签、分类和批量操作整理不断增长的灵感与作品。",
        icon: "⌘",
    },
    {
        number: "03",
        title: "私人空间",
        description: "为个人图片建立清晰的专属空间，按自己的方式保存与管理。",
        icon: "◫",
    },
    {
        number: "04",
        title: "AI 图片工具",
        description: "使用 AI 编辑、扩图和生成能力，让图片创作流程更连贯。",
        icon: "✧",
    },
    {
        number: "05",
        title: "Windows 桌面端",
        description: "从本地批量导入图片，并将需要的原图直接保存到电脑。",
        icon: "▣",
    },
];

type FeatureGridProps = {
    features?: Feature[];
    variant?: "cards" | "list";
};

export function FeatureGrid({ features = productFeatures, variant = "cards" }: FeatureGridProps) {
    return (
        <div className={variant === "cards" ? "feature-grid" : "feature-list"}>
            {features.map((feature) => (
                <article className="feature-card" key={feature.number}>
                    <div className="feature-card-top">
                        <span aria-hidden="true" className="feature-icon">
                            {feature.icon}
                        </span>
                        <span className="feature-number">{feature.number}</span>
                    </div>
                    <h3>{feature.title}</h3>
                    <p>{feature.description}</p>
                </article>
            ))}
        </div>
    );
}
