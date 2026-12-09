// Styles are built ahead of time (npm run compile) instead of in the browser on every start.
const cssVar = (name) => `rgb(var(${name}) / <alpha-value>)`;
module.exports = Object.assign({
      darkMode: 'class',
      theme: {
        extend: {
          fontFamily: {
            sans: ['Geist', '"Readex Pro"', 'ui-sans-serif', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Helvetica', '"Apple Color Emoji"', 'Arial', 'sans-serif'],
            // Numbers use the same typeface with tabular figures (see .font-mono), not a code font.
            mono: ['Geist', '"Readex Pro"', 'ui-sans-serif', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif']
          },
          borderRadius: { DEFAULT: '0.5rem', md: '0.625rem', lg: '0.875rem', xl: '1.125rem', '2xl': '1.375rem' },
          colors: {
            notion: {
              blue: '#3b82f6',
              green: '#10b981',
              red: '#ef4444',
              amber: '#f59e0b',
              tagGray: 'rgba(120, 119, 116, 0.15)',
              tagBlue: 'rgba(35, 131, 226, 0.12)',
              tagGreen: 'rgba(15, 123, 108, 0.12)',
              tagAmber: 'rgba(223, 171, 1, 0.15)',
              tagRed: 'rgba(224, 62, 62, 0.12)',
              tagPurple: 'rgba(105, 64, 165, 0.12)'
            }
          },
          backgroundColor: {
            app: cssVar('--bg-app'),
            surface: { DEFAULT: cssVar('--bg-surface'), elevated: cssVar('--bg-surface-elevated') },
            subtle: cssVar('--bg-subtle'),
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
    }, { content: ['./src/parts/*.{js,jsx}', './index.html'] });
