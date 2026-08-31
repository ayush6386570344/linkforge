import js from "@eslint/js";
import globals from "globals";
import react from "eslint-plugin-react";

export default [
  {
    ignores: ["node_modules", "client/dist"],
  },
  js.configs.recommended,
  {
    files: ["server/**/*.js", "scripts/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: { ...globals.node },
    },
  },
  {
    files: ["client/**/*.{js,jsx}"],
    plugins: { react },
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser },
    },
    rules: {
      // Without these, espree does not count a JSX element name as a use, so
      // `no-unused-vars` would flag every imported component.
      "react/jsx-uses-vars": "error",
      "react/jsx-uses-react": "off",
    },
  },
];