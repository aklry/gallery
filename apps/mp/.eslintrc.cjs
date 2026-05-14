module.exports = {
    root: true,
    env: {
        browser: true,
        es2021: true,
        node: true
    },
    parser: 'vue-eslint-parser',
    parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        parser: '@typescript-eslint/parser',
        extraFileExtensions: ['.vue']
    },
    extends: [
        'eslint:recommended',
        'plugin:vue/vue3-essential',
        'plugin:@typescript-eslint/recommended',
        'plugin:prettier/recommended'
    ],
    plugins: ['vue', '@typescript-eslint', 'unused-imports'],
    ignorePatterns: ['dist', 'node_modules', 'uni_modules'],
    globals: {
        uni: 'readonly',
        wx: 'readonly',
        my: 'readonly',
        swan: 'readonly',
        tt: 'readonly',
        qq: 'readonly',
        getApp: 'readonly',
        getCurrentPages: 'readonly',
        Page: 'readonly',
        Component: 'readonly',
        App: 'readonly'
    },
    rules: {
        'no-var': 'error',
        'no-console': process.env.NODE_ENV === 'production' ? 'error' : 'off',
        'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'off',
        'no-undef': 'off',
        'no-unused-vars': 'off',
        'no-useless-escape': 'off',

        '@typescript-eslint/no-unused-vars': 'off',
        '@typescript-eslint/no-explicit-any': 'off',
        '@typescript-eslint/no-non-null-assertion': 'off',
        '@typescript-eslint/no-namespace': 'off',
        '@typescript-eslint/no-empty-object-type': 'off',
        '@typescript-eslint/ban-ts-comment': 'off',
        '@typescript-eslint/prefer-ts-expect-error': 'off',

        'vue/multi-word-component-names': 'off',
        'vue/no-mutating-props': 'off',
        'vue/attribute-hyphenation': 'off',
        'unused-imports/no-unused-imports': 'error'
    }
}
