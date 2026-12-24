export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // Dependabot writes long lines.
    "body-max-line-length": [0],
  },
};
