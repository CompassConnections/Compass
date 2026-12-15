import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import next from '@next/eslint-plugin-next'
import lodash from 'eslint-plugin-lodash'
import unusedImports from 'eslint-plugin-unused-imports'
import simpleImportSort from 'eslint-plugin-simple-import-sort'
import eslintConfigPrettier from 'eslint-config-prettier'

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: {
      react,
      'react-hooks': reactHooks,
      '@next/next': next,
      lodash,
      'unused-imports': unusedImports,
      'simple-import-sort': simpleImportSort,
    },
    languageOptions: {
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        window: 'readonly',
        document: 'readonly',
        navigator: 'readonly',
        console: 'readonly',
        process: 'readonly',
        module: 'readonly',
        require: 'readonly',
        __dirname: 'readonly',
        setTimeout: 'readonly',
        clearTimeout: 'readonly',
        setInterval: 'readonly',
        clearInterval: 'readonly',
        fetch: 'readonly',
        URL: 'readonly',
        URLSearchParams: 'readonly',
        Blob: 'readonly',
        File: 'readonly',
        FormData: 'readonly',
        Headers: 'readonly',
        Request: 'readonly',
        Response: 'readonly',
        AbortController: 'readonly',
        AbortSignal: 'readonly',
        localStorage: 'readonly',
        sessionStorage: 'readonly',
        IntersectionObserver: 'readonly',
        ResizeObserver: 'readonly',
        MutationObserver: 'readonly',
        performance: 'readonly',
        Image: 'readonly',
        Audio: 'readonly',
        HTMLElement: 'readonly',
        Event: 'readonly',
        CustomEvent: 'readonly',
        MessageEvent: 'readonly',
        ErrorEvent: 'readonly',
        ProgressEvent: 'readonly',
        WebSocket: 'readonly',
        Worker: 'readonly',
        import: 'readonly',
      },
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
    rules: {
      'react/prop-types': 'off',
      'react/display-name': 'off',
      'react/no-unescaped-entities': 'off',
      'react/jsx-no-target-blank': 'off',
      'react/no-unstable-nested-components': ['error', {allowAsProps: true}],
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],
      '@next/next/no-img-element': 'off',
      'linebreak-style': ['error', process.platform === 'win32' ? 'windows' : 'unix'],
      'lodash/import-scope': [2, 'member'],
      'unused-imports/no-unused-imports': 'warn',
      'no-constant-condition': 'off',
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      // Sentry is started from `@sentry/nextjs` (instrumentation-client.ts). `@sentry/node` is the
      // API's package, at its own version, and Sentry keeps its client per version: a report or a tag
      // sent through it reaches nobody and raises no error. The error screen did this from 2.0.0 to
      // 2.2.0 (docs/sentry.md §5).
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@sentry/node',
              message: "Import Sentry from '@sentry/nextjs': the web never starts '@sentry/node'.",
            },
          ],
        },
      ],
      // Styling goes through the role tokens in styles/tokens.css (docs/ui-guidelines.md §1), so the
      // look of the app is changed in one file. These catch a class that names a palette step or an
      // off-scale size instead. `white` and `black` are allowed: they are for things that must not
      // follow the theme (a scrim over a photo, a QR code, a third-party sign-in button). For a
      // genuine exception, disable the rule on that line and say why.
      'no-restricted-syntax': [
        'error',
        ...['Literal[value', 'TemplateElement[value.raw'].flatMap((node) => [
          {
            selector: `${node}=/(^|[\\s:])(text|bg|border|border-[tblrxy]|ring|ring-offset|divide|fill|stroke|from|to|via|decoration|outline|placeholder|shadow)-(ink|canvas|primary|gray|red|green|yellow|teal|scarlet|rose|stone|blue|amber|orange|sky|indigo|purple|pink|fuchsia|emerald|neutral|slate|zinc|violet|cyan|lime)-[0-9]+/]`,
            message:
              'Use a role colour (bg-surface, text-fg, border-line, text-danger-fg, ...) instead of a palette step. See docs/ui-guidelines.md.',
          },
          {
            selector: `${node}=/(^|[\\s:])-?(w|h|size|min-w|min-h|max-w|max-h|p[xytblr]?|m[xytblr]?|gap(-[xy])?|top|left|right|bottom|inset(-[xy])?|space-[xy])-\\[-?[0-9.]+(px|rem)\\]/]`,
            message:
              'Use the spacing scale (h-4.5 is 18px, w-50 is 200px): one unit is 4px and half steps exist. Square brackets are for computed values such as calc().',
          },
          {
            selector: `${node}=/(^|[\\s:])shadow-\\[/]`,
            message:
              'Cards have no shadow; anything that floats uses shadow-overlay (or the `overlay` recipe in components/widgets/surface.tsx).',
          },
          {
            selector: `${node}=/(^|[\\s:])text-\\[clamp/]`,
            message:
              'Use a fluid step of the type scale: text-title, text-headline, text-page-title, text-display.',
          },
          {
            selector: `${node}=/(^|[\\s:])(text|bg|border|ring|fill|stroke|from|to|via)-\\[(#|rgb|hsl)/]`,
            message: 'Use a role colour instead of a literal one. See docs/ui-guidelines.md.',
          },
          {
            selector: `${node}=/(^|[\\s:])rounded(-[trblse]{1,2})?(-(xs|sm|md|lg|xl|2xl|3xl)|-\\[[^\\]]*\\])?([\\s!]|$)/]`,
            message:
              'Use a radius role: rounded-control, rounded-field, rounded-card, rounded-media, rounded-detail (or rounded-full / rounded-none).',
          },
          {
            selector: `${node}=/(^|[\\s:])text-(xs|sm|base|lg|xl|[2-9]xl|\\[[0-9.]+(px|rem)\\])([\\s!\\/]|$)/]`,
            message:
              'Use the named type scale: text-caption, text-small, text-body, text-lead, text-title, text-headline, text-display.',
          },
          {
            selector: `${node}=/(^|[\\s:])duration-([0-9]+|\\[[0-9.]+m?s\\])([\\s!]|$)/]`,
            message:
              'Use a duration token: duration-(--duration-instant), duration-(--duration-fast), duration-(--duration-base) or duration-(--duration-slow). See styles/tokens.css.',
          },
        ]),
      ],
    },
  },
  {
    // Service workers run in a ServiceWorkerGlobalScope, not a window. Matched by a
    // cwd-independent glob so this applies whether eslint runs from web/ or the repo root.
    files: ['**/public/service-worker.js'],
    languageOptions: {
      globals: {
        self: 'readonly',
        clients: 'readonly',
        caches: 'readonly',
        skipWaiting: 'readonly',
        registration: 'readonly',
      },
    },
  },
  {
    ignores: [
      'public/mtg/*',
      '.next/*',
      'node_modules/*',
      'eslint.config.mjs',
      'out/*',
      'coverage/*',
      'pages_unused/*',
    ],
  },
  eslintConfigPrettier,
)
