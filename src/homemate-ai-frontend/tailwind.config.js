/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      colors: {
        brand: {
          blue: "#1E64FF",
          blueHover: "#1550DB",
          blueLight: "#EFF6FF",
          navy: "#0F172A",
          bg: "#F8FAFC",
          textDark: "#1E293B",
          textSecondary: "#475569",
          textMuted: "#64748B",
          border: "#E2E8F0",
        },
      },
    },
  },
  plugins: [],
};
