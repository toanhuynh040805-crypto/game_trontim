import { build } from "esbuild";
import { icon } from "../icons.js";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const read = (p) => readFileSync(p, "utf8");
const dir = "dist/android";
for (const name of ["res/drawable", "assets", "classes"])
  mkdirSync(dir + "/" + name, { recursive: true });
const js = await build({
  entryPoints: ["app.js"],
  bundle: true,
  plugins: [
    {
      name: "three",
      setup(b) {
        b.onResolve({ filter: /three\.module\.js$/ }, () => ({
          path: process.cwd() + "/node_modules/three/build/three.module.js",
        }));
      },
    },
  ],
  minify: true,
  write: false,
  format: "iife",
});
let html = read("index.html")
  .replace(/<link[^>]+>/g, "")
  .replace("<body>", "<style>" + read("style.css") + "</style><body>")
  .replace(
    /<script[^>]+><\/script>/,
    () =>
      '<script>window.gameURL="https://nap-di-3d-toan.onrender.com/";' +
      js.outputFiles[0].text.replaceAll("</script", "<\\/script") +
      "</script>",
  );
writeFileSync(dir + "/assets/index.html", html);
writeFileSync(
  dir + "/assets/THREE-LICENSE.txt",
  read("node_modules/three/LICENSE"),
);
writeFileSync(dir + "/res/drawable/icon.png", icon(192));
