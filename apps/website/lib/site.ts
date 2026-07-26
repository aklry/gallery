export type PublicEnvironment = Record<string, string | undefined>;

const DEFAULT_SITE_URL = "https://www.yingketuku.cn";
const DEFAULT_GALLERY_URL = "https://yingketuku.cn";

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, "");

const getConfiguredUrl = (value: string | undefined, fallback: string) => {
    const normalized = value?.trim();
    return trimTrailingSlash(normalized || fallback);
};

export const getSiteUrl = (environment: PublicEnvironment = process.env) =>
    getConfiguredUrl(environment.NEXT_PUBLIC_SITE_URL, DEFAULT_SITE_URL);

export const getGalleryUrl = (environment: PublicEnvironment = process.env) =>
    getConfiguredUrl(environment.NEXT_PUBLIC_GALLERY_URL, DEFAULT_GALLERY_URL);

export const getDesktopDownloadUrl = (environment: PublicEnvironment = process.env) => {
    const value = environment.NEXT_PUBLIC_DESKTOP_DOWNLOAD_URL?.trim();
    return value ? trimTrailingSlash(value) : null;
};

export const siteNavigation = [
    { href: "/features/", label: "功能" },
    { href: "/#scenarios", label: "使用场景" },
    { href: "/guides/", label: "帮助" },
] as const;

export const frequentlyAskedQuestions = [
    {
        question: "映刻图库适合谁使用？",
        answer: "映刻图库面向希望长期整理、收藏和分享图片的个人创作者与摄影爱好者。你可以浏览公共图库，也可以在私人空间中管理自己的图片。",
    },
    {
        question: "桌面端支持哪些系统？",
        answer: "当前桌面端首发支持 Windows x64。它需要联网，并通过线上映刻图库服务提供登录和图库能力。",
    },
    {
        question: "桌面端能做什么？",
        answer: "桌面端支持从本地批量导入图片，并可将需要的图片原生保存到电脑；登录后可继续使用线上图库的浏览、管理与收藏能力。",
    },
    {
        question: "没有下载地址时怎么办？",
        answer: "官网会在安装包地址配置完成后显示下载按钮。此前你仍可通过在线体验入口使用映刻图库。",
    },
] as const;
