// Styles are built ahead of time (npm run compile) instead of in the browser on every start.
// Design tokens live here and in styles/tw.css (the CSS variables). Use these names in JSX
// instead of pixel sizes (text-[12px]) or hex colours, so every screen shares one scale.
const cssVar = (name) => `rgb(var(${name}) / <alpha-value>)`;
module.exports = {
  darkMode: 'class',
  content: ['./src/parts/*.{js,jsx}', './index.html'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', '"Readex Pro"', 'ui-sans-serif', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Helvetica', '"Apple Color Emoji"', 'Arial', 'sans-serif'],
        // Numbers use the same typeface with tabular figures (see .font-mono), not a code font.
        mono: ['Geist', '"Readex Pro"', 'ui-sans-serif', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif']
      },
      // Type scale: five text sizes plus two sizes for big money figures.
      // Size only: line height comes from the element (or a leading-* class), as before.
      fontSize: {
        micro: '10.5px',   // badges, chart ticks, tiny icons
        small: '12px',     // labels, hints, secondary lines, most list text
        body: '13px',      // main reading text in cards and lists
        title: '15px',     // card titles, row amounts, inputs
        heading: '18px',   // section headings, KPI values
        figure: '26px',    // a card's key amount
        display: '36px'    // the hero amount and the amount input
      },
      borderRadius: { DEFAULT: '0.5rem', md: '0.625rem', lg: '0.875rem', xl: '1.125rem', '2xl': '1.375rem', card: '26px' },
      colors: {
        // Meaning, not hue: green = money in, red = money out / over plan, amber = needs attention, blue = action / selection.
        income: { DEFAULT: cssVar('--income'), ink: cssVar('--income-ink') },
        expense: { DEFAULT: cssVar('--expense'), ink: cssVar('--expense-ink') },
        warning: { DEFAULT: cssVar('--warning'), ink: cssVar('--warning-ink') },
        accent: cssVar('--accent')
      },
      backgroundColor: {
        app: cssVar('--bg-app'),
        surface: { DEFAULT: cssVar('--bg-surface'), elevated: cssVar('--bg-surface-elevated') },
        subtle: cssVar('--bg-subtle'),
        strong: cssVar('--border-strong'), // sheet drag handle
        primary: cssVar('--text-primary')
      },
      textColor: {
        primary: cssVar('--text-primary'),
        secondary: cssVar('--text-secondary'),
        tertiary: cssVar('--text-tertiary'),
        surface: cssVar('--bg-surface')
      },
      borderColor: {
        subtle: cssVar('--border-subtle'),
        strong: cssVar('--border-strong'),
        primary: cssVar('--text-primary')
      }
    }
  }
};
