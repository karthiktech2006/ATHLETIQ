/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        display: ["Manrope", "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        navy: {
          DEFAULT: "#050B18",
          950: "#050B18",
          900: "#0A1428",
          800: "#101D32",
          700: "#1E293B",
        },
        canvas: {
          DEFAULT: "#F5F7FA",
          warm: "#FAF9F6",
        },
        electric: {
          DEFAULT: "#087BFF",
          light: "#DBEAFE",
          dark: "#0563D1",
        },
        cyanbrand: {
          DEFAULT: "#00C8FF",
        },
        athletic: {
          DEFAULT: "#20C997",
          light: "#D1FAE5",
          dark: "#12A178",
        },
        mutedgray: "#98A6B8",
        warning: "#FFAD42",
        danger: "#F05252",
      },
    },
  },
  plugins: [],
};
