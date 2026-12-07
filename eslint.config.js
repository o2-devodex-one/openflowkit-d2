import js from '@eslint/js';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import prettier from 'eslint-config-prettier';

const domainImports = {
  patterns: [
    {
      group: [
        'react', 'react-dom', 'react-dom/*', 'react-router-dom', 'pixi.js', 'pixi.js/*',
        'zustand', 'zustand/*', '@tabler/*', '**/presentation/**', '**/infrastructure/**', '**/application/**',
      ],
      message: 'Domain and DSL code is pure TypeScript (AGENTS.md): no React, Pixi, Zustand, or presentation/infrastructure/application imports.',
    },
  ],
};

export default [
  // eslint-plugin-react 7.37 can't auto-detect under ESLint 10; bump with react.
  { settings: { react: { version: '19' } } },
  { ignores: ['**/*.{js,mjs,cjs}', 'docs-site/**', 'node_modules/**', 'dist/**'] },
  js.configs.recommended,
  react.configs.flat.recommended,
  ...tsPlugin.configs['flat/recommended'],
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: { ecmaFeatures: { jsx: true }, ecmaVersion: 'latest', sourceType: 'module' },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react/react-in-jsx-scope': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['e2e/**/*.spec.ts'],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', {
        paths: [{
          name: '@playwright/test',
          allowTypeImports: true,
          message: "Import test/expect from './test': it fails the spec on any uncaught page error.",
        }],
      }],
    },
  },
  {
    files: ['src/opencanvas/domain/**/*.ts', 'src/dsl/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: { 'no-restricted-imports': ['error', domainImports] },
  },
  {
    files: ['src/**/*.{ts,tsx}', 'mcp-server/src/**/*.ts'],
    ignores: ['**/*.test.ts', '**/*.test.tsx', '**/*.d.ts'],
    rules: { 'max-lines': ['error', { max: 500, skipBlankLines: false, skipComments: false }] },
  },
  prettier,
];
