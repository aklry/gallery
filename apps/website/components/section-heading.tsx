import type { ReactNode } from "react";

type SectionHeadingProps = {
    eyebrow?: string;
    title: ReactNode;
    description?: ReactNode;
    align?: "left" | "center";
    id?: string;
};

export function SectionHeading({
    eyebrow,
    title,
    description,
    align = "left",
    id,
}: SectionHeadingProps) {
    return (
        <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            <h2 className="section-title" id={id}>
                {title}
            </h2>
            {description ? <p className="section-description">{description}</p> : null}
        </div>
    );
}
