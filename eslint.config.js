import js from '@eslint/js';
import tseslint from 'typescript-eslint';

const htmlSinks = ['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'srcdoc'];

export default tseslint.config(
  { ignores: ['.wrangler', 'dist', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  tseslint.configs.strict,
  {
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      // The page never needs to parse HTML at run time, so these stay banned.
      'no-restricted-syntax': [
        'error',
        {
          selector: `MemberExpression[property.name=/^(${htmlSinks.join('|')})$/]`,
          message: 'Build DOM nodes or set textContent instead of parsing HTML.',
        },
      ],
    },
  },
);
