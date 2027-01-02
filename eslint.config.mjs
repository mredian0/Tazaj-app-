import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: [
      'dist/**/*',
      'android/**/*',
      'node_modules/**/*',
      'src/**/*',
      '*.ts',
      '*.tsx',
      '*.mjs',
      '*.js',
    ],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
