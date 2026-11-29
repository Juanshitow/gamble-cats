// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/', 'screenshots/', 'public/assets/generated/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // TypeScript ya detecta variables no definidas; esta regla da falsos positivos en TS.
      'no-undef': 'off',
    },
  },
  {
    // Regla de arquitectura #6 (CLAUDE.md): toda la aleatoriedad pasa por core/rng.ts.
    files: ['src/**/*.ts'],
    ignores: ['src/core/rng.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Usa core/rng.ts (PRNG con semilla).' },
      ],
    },
  },
  {
    // Regla de arquitectura #1 (CLAUDE.md): src/core es lógica pura y nunca importa Phaser.
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [{ name: 'phaser', message: 'src/core no puede depender de Phaser.' }] },
      ],
    },
  },
  prettier,
);
