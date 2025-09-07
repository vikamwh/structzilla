// ESLint flat config (v9)
const jsGlobals = require('globals');

module.exports = [
  {
    files: ['**/*.js'],
    ignores: ['dist/**', 'build/**', 'node_modules/**', '**/vendor/**'],
    languageOptions: {
      ecmaVersion: 2021,
      sourceType: 'script',
      globals: {
        ...jsGlobals.es2021,
      }
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-undef': 'error',
      'no-var': 'error',
      'prefer-const': 'warn',
      'semi': ['error', 'always']
    }
  },
  // Renderer (browser) overrides
  {
    files: ['src/renderer/**/*.js'],
    languageOptions: {
      globals: {
        ...jsGlobals.browser,
        monaco: 'readonly',
        require: 'readonly'
      }
    }
  },
  // Main/Preload (Node) overrides
  {
    files: ['src/main/**/*.js', 'src/preload.js'],
    languageOptions: {
      globals: {
        ...jsGlobals.node
      }
    }
  },
  // Node/CommonJS files and tests
  {
    files: ['playwright.config.js', 'tests/**/*.js', 'src/renderer/lib/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        ...jsGlobals.node,
        ...jsGlobals.browser,
        require: 'readonly',
        module: 'readonly',
        __dirname: 'readonly',
        process: 'readonly',
        window: 'readonly',
        document: 'readonly'
      }
    },
    rules: {
      'no-undef': 'off'
    }
  },
  {
    files: ['tests/unit/**/*.js'],
    languageOptions: {
      sourceType: 'module',
      globals: {
        ...jsGlobals.node
      }
    }
  }
];
