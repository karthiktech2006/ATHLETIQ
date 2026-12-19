/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      colors: {
        navy: {
          DEFAULT: "#0F172A",
          900: "#0A192F",
          800: "#1E293B",
          700: "#334155",
        },
        canvas: {
          DEFAULT: "#F8FAFC",
          warm: "#FAF9F6",
        },
        athletic: {
          DEFAULT: "#16A34A",
          light: "#DCFCE7",
          dark: "#15803D",
        },
        electric: {
          DEFAULT: "#2563EB",
          light: "#DBEAFE",
          dark: "#1D4ED8",
        },
      },
    },
  },
  plugins: [],
};
