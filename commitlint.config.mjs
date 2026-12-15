export default {
  extends: ["@commitlint/config-conventional"],
  ignores: [
    // Dependabot writes "chore(deps-dev): Bump …" and cannot lowercase it.
    (message) => /^chore\(deps(-dev)?\): Bump /.test(message),
  ],
};
