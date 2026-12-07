// Default VitePress theme plus Ghost's own CSS. No Vue components here: the demos are plain HTML
// using the published CSS contract, which is what any app without a framework would do.
import DefaultTheme from "vitepress/theme";
import "@ghost-ds/tokens/css/ghost.css";
import "./components.generated.css"; // every recipe, written by scripts/generate.mjs
import "./demo.css";

export default DefaultTheme;
