import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Surfaces — deep, never pure black
        ink: {
          900: "#070512",  // page background bottom
          800: "#0d0a1f",  // page background mid
          700: "#15102e",  // raised surface
          600: "#1d1640",  // overlay surface
          500: "#2a2155",  // hairline borders
        },
        // Brand accents — violet-leaning, slightly desaturated
        iris: {
          400: "#a78bfa",
          500: "#8b6df0",
          600: "#6b4ee0",
          700: "#5538c4",
        },
        cobalt: {
          400: "#7ba6ff",
          500: "#5a87f5",
          600: "#3d68d8",
        },
        // Soft warm for highlights / her name
        cream: {
          50: "#fdfbf6",
          100: "#f5efdf",
        },
      },
      fontFamily: {
        // Distinctive choices, loaded via next/font in layout
        display: ["var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-geist)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "1.25rem",
        sheet: "1.75rem",
      },
      boxShadow: {
        soft: "0 1px 0 0 rgba(255,255,255,0.04) inset, 0 0 0 1px rgba(255,255,255,0.04)",
        glow: "0 12px 40px -12px rgba(139, 109, 240, 0.5)",
        fab: "0 8px 28px -8px rgba(139, 109, 240, 0.7), 0 0 0 1px rgba(255,255,255,0.08)",
      },
      animation: {
        "fade-in": "fade-in 0.4s ease-out",
        "slide-up": "slide-up 0.35s cubic-bezier(0.32, 0.72, 0, 1)",
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "slide-up": {
          from: { transform: "translateY(100%)" },
          to: { transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
