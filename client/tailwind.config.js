/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        subtle: "hsl(var(--subtle))",
        dimed: "hsl(var(--dimed))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
          background: "hsl(var(--secondary-background))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
          light: "hsl(var(--muted-light))",
          medium: "hsl(var(--muted-medium))",
          dark: "hsl(var(--muted-dark))",
          darker: "hsl(var(--muted-darker))",
        },
        popover: {
            DEFAULT: "hsl(var(--popover))",
            foreground: "hsl(var(--popover-foreground))",
        },
        card: {
            DEFAULT: "hsl(var(--card))",
            foreground: "hsl(var(--card-foreground))",
        },
        surface: {
            DEFAULT: "hsl(var(--surface))",
            foreground: "hsl(var(--surface-foreground))",
            subtle: "hsl(var(--surface-subtle))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
          blue: {
              DEFAULT: "hsl(var(--accent-blue-default))",
              background: "hsl(var(--accent-blue-background))",
              foreground: "hsl(var(--accent-blue-foreground))",
          },
          cyan: {
            DEFAULT: "hsl(var(--accent-cyan-default))",
            background: "hsl(var(--accent-cyan-background))",
            foreground: "hsl(var(--accent-cyan-foreground))",
          },
          red: {
            DEFAULT: "hsl(var(--accent-red-default))",
            background: "hsl(var(--accent-red-background))",
            foreground: "hsl(var(--accent-red-foreground))",
          },
           green: {
            DEFAULT: "hsl(var(--accent-green-default))",
            background: "hsl(var(--accent-green-background))",
            foreground: "hsl(var(--accent-green-foreground))",
          },
           violet: {
            DEFAULT: "hsl(var(--accent-violet-default))",
            background: "hsl(var(--accent-violet-background))",
            foreground: "hsl(var(--accent-violet-foreground))",
          },
           orange: {
            DEFAULT: "hsl(var(--accent-orange-default))",
            background: "hsl(var(--accent-orange-background))",
            foreground: "hsl(var(--accent-orange-foreground))",
          },
           magenta: {
            DEFAULT: "hsl(var(--accent-magenta-default))",
            background: "hsl(var(--accent-magenta-background))",
            foreground: "hsl(var(--accent-magenta-foreground))",
          },
           gray: {
            DEFAULT: "hsl(var(--accent-gray-default))",
            background: "hsl(var(--accent-gray-background))",
            foreground: "hsl(var(--accent-gray-foreground))",
          },
           yellow: {
            DEFAULT: "hsl(var(--accent-yellow-default))",
            background: "hsl(var(--accent-yellow-background))",
            foreground: "hsl(var(--accent-yellow-foreground))",
          },
        },
        chart: {
            1: "hsl(var(--chart-1))",
            2: "hsl(var(--chart-2))",
            3: "hsl(var(--chart-3))",
            4: "hsl(var(--chart-4))",
            5: "hsl(var(--chart-5))",
        }
      },
      borderRadius: {
        xl: "var(--radius-xlarge)",
        lg: "var(--radius-large)",
        md: "var(--radius-medium)",
        sm: "var(--radius-small)",
      },
      boxShadow: {
        DEFAULT: "var(--shadow)",
        tooltip: "var(--shadow-tooltip)",
      },
      keyframes: {
        "rotate-cube": {
          "0%": { transform: "rotateX(0deg) rotateY(0deg)" },
          "100%": { transform: "rotateX(360deg) rotateY(360deg)" },
        },
      },
      animation: {
        "rotate-cube": "rotate-cube 30s linear infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("tailwind-scrollbar-hide"), require("@tailwindcss/typography")],
}
