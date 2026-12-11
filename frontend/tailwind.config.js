/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "ui-monospace", "monospace"],
      },
      colors: {
        navy: {
          950: "#081021",
          900: "#0D1830",
          800: "#152547",
          700: "#1E3563",
        },
        workspace: "#F4F6F9",
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(15, 23, 42, 0.05), 0 1px 3px 0 rgba(15, 23, 42, 0.04)",
      },
    },
  },
  plugins: [],
};
