// Next preserves JSX for its compiler. Vitest needs executable components instead.
export default {
  oxc: { jsx: { runtime: "automatic" } },
};
