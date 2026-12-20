import type { Config } from "tailwindcss";

/** Every theme value points at a CSS variable in src/styles/brand-tokens.css.
 *  Re-skin = edit brand-tokens.css; never put hex codes here. */
const v = (name: string) => `var(--${name})`;

export default {
  content: ["./src/**/*.{ts,tsx}", "./config/**/*.ts"],
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      navy: { DEFAULT: v("pid-navy"), light: v("pid-navy-light"), dark: v("pid-navy-dark") },
      sage: { DEFAULT: v("pid-sage"), light: v("pid-sage-light"), dark: v("pid-sage-dark") },
      gold: { DEFAULT: v("pid-gold"), light: v("pid-gold-light") },
      cream: { DEFAULT: v("pid-cream"), dark: v("pid-cream-dark") },
      white: v("pid-white"),
      ink: { DEFAULT: v("pid-text"), muted: v("pid-text-muted") },
      success: v("pid-success"),
      warning: v("pid-warning"),
      danger: v("pid-danger"),
    },
    fontFamily: { display: v("font-display"), body: v("font-body") },
    borderRadius: { none: "0", sm: v("radius-sm"), md: v("radius-md"), lg: v("radius-lg"), full: v("radius-full") },
    boxShadow: { sm: v("shadow-sm"), md: v("shadow-md"), lg: v("shadow-lg"), none: "none" },
    extend: {
      maxWidth: { container: v("container-max") },
      fontSize: {
        xs: v("text-xs"), sm: v("text-sm"), base: v("text-base"), lg: v("text-lg"),
        xl: v("text-xl"), "2xl": v("text-2xl"), "3xl": v("text-3xl"), "4xl": v("text-4xl"),
      },
    },
  },
  plugins: [],
} satisfies Config;
