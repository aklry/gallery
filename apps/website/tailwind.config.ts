import type { Config } from "tailwindcss";

const config: Config = {
    content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],
    theme: {
        extend: {
            boxShadow: {
                soft: "0 20px 50px rgba(37, 67, 173, 0.1)",
            },
        },
    },
    plugins: [],
};

export default config;
