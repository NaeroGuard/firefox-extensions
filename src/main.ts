import { mount } from "svelte";
import "./app.css";
import App from "./App.svelte";

// Prefer system dark mode without ModeWatcher (extension popup).
if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
  document.documentElement.classList.add("dark");
}

const app = mount(App, {
  target: document.getElementById("app")!,
});

export default app;
