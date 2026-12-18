import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    // src/lib was missing, so any class defined only there was purged.
    // `bg-rose-500` lives solely in src/lib/colors.ts and is returned by
    // scoreColor() for every value under 50, so every low score in the app
    // drew its bar with no fill at all. The neighbouring amber and emerald
    // survived only because they also appear in component files.
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    fontFamily: {
      serif: ["var(--font-instrument)", "serif"],
      mono: ["var(--font-jetbrains)", "monospace"],
      sans: [
        'var(--font-inter, ui-sans-serif)',
        'ui-sans-serif',
        'system-ui',
        '-apple-system',
        'BlinkMacSystemFont',
        'Segoe UI',
        'Roboto',
        'Helvetica',
        'Arial',
        'sans-serif',
      ],
    },
    extend: {
      colors: {
        obsidian: "rgb(var(--w-obsidian) / <alpha-value>)",
        chalk: "rgb(var(--w-chalk) / <alpha-value>)",
        surface: "rgb(var(--w-surface) / <alpha-value>)",
        ash: "rgb(var(--w-ash) / <alpha-value>)",
        hairline: "rgb(var(--w-hairline) / <alpha-value>)",
        acid: "rgb(var(--w-acid) / <alpha-value>)",
        crimson: "rgb(var(--w-crimson) / <alpha-value>)",

        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // The select menu asks for bg-popover. Without this entry it was not a
        // utility at all, so the menu had no background and the table behind it
        // showed straight through.
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
export default config;
