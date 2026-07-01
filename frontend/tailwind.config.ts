import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background:  "hsl(var(--background))",
        foreground:  "hsl(var(--foreground))",
        card: {
          DEFAULT:    "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        popover: {
          DEFAULT:    "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        primary: {
          DEFAULT:    "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT:    "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT:    "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT:    "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        destructive: {
          DEFAULT:    "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        border: "hsl(var(--border))",
        input:  "hsl(var(--input))",
        ring:   "hsl(var(--ring))",
        // Cognition event colours — matrix/cyber palette
        "event-new":        "#00ff41",
        "event-updated":    "#00e5ff",
        "event-reinforced": "#ccff00",
        "event-weakened":   "#ff6600",
        "event-forgotten":  "#004400",
        "event-conflict":   "#ff3300",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "monospace"],
        mono: ["var(--font-sans)", "monospace"],
      },
      animation: {
        "pulse-slow":   "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "fade-in":      "fadeIn 0.2s ease-out",
        "slide-up":     "slideUp 0.2s ease-out",
        "matrix-glow":  "matrixGlow 2s ease-in-out infinite",
        "blink":        "blink 1s step-end infinite",
        "flicker":      "flicker 5s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%":   { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%":   { opacity: "0", transform: "translateY(4px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        blink: {
          "0%, 100%": { opacity: "1" },
          "50%":       { opacity: "0" },
        },
        matrixGlow: {
          "0%, 100%": { boxShadow: "0 0 4px #00ff41, 0 0 10px #00ff4155" },
          "50%":       { boxShadow: "0 0 10px #00ff41, 0 0 20px #00ff4199, 0 0 36px #00ff4133" },
        },
        flicker: {
          "0%, 93%, 100%": { opacity: "1" },
          "94%":            { opacity: "0.88" },
          "95%":            { opacity: "1" },
          "97%":            { opacity: "0.93" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
