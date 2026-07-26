import type { ReactNode } from "react";

type ButtonLinkProps = {
    children: ReactNode;
    href: string;
    variant?: "primary" | "secondary" | "text";
    className?: string;
    download?: boolean;
    target?: "_blank" | "_self";
};

const variantClasses = {
    primary: "button button-primary",
    secondary: "button button-secondary",
    text: "button button-text",
};

export function ButtonLink({
    children,
    href,
    variant = "primary",
    className = "",
    download,
    target = "_self",
}: ButtonLinkProps) {
    const isExternal = target === "_blank";

    return (
        <a
            className={[variantClasses[variant], className].filter(Boolean).join(" ")}
            download={download}
            href={href}
            rel={isExternal ? "noreferrer" : undefined}
            target={target}
        >
            {children}
        </a>
    );
}
