
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        border: "var(--ef-border-heavy)",
        input: "var(--ef-border-light)",
        ring: "var(--ef-accent-primary)",
        background: "var(--ef-bg-panel)",
        foreground: "var(--ef-text-primary)",
        primary: {
          DEFAULT: "var(--ef-accent-primary)",
          foreground: "#ffffff", // Usually white text on primary looks best
        },
        secondary: {
          DEFAULT: "var(--ef-bg-deep)",
          foreground: "var(--ef-text-primary)",
        },
        destructive: {
          DEFAULT: "#ef4444", // Fallback red
          foreground: "#ffffff",
        },
        muted: {
          DEFAULT: "var(--ef-bg-deep)",
          foreground: "var(--ef-text-muted)",
        },
        accent: {
          DEFAULT: "var(--ef-bg-deep)",
          foreground: "var(--ef-text-primary)",
        },
        popover: {
          DEFAULT: "var(--ef-bg-panel)",
          foreground: "var(--ef-text-primary)",
        },
        card: {
          DEFAULT: "var(--ef-bg-panel)",
          foreground: "var(--ef-text-primary)",
        },
      },
      borderRadius: {
        lg: "var(--geo-radius-lg)",
        md: "var(--geo-radius-md)",
        sm: "var(--geo-radius-sm)",
      },
      fontFamily: {
        sans: ["var(--font-ui)", "sans-serif"],
        mono: ["var(--font-code)", "monospace"],
      },
    },
  },
  plugins: [],
}
