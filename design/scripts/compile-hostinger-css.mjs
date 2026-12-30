// Run after changing globals.css or adding Tailwind utility classes. The generated
// stylesheet is checked in so the Hostinger server does not need Tailwind native bindings.
import fs from "node:fs";
import path from "node:path";
import loader from "@tailwindcss/turbopack";

const file = path.resolve("app/globals.css");
const input = fs.readFileSync(file, "utf8");
await new Promise((resolve, reject) => {
  const context = {
    resourcePath: file,
    resource: file,
    getOptions: () => ({ base: process.cwd(), optimize: false }),
    addDependency() {},
    addContextDependency() {},
    async() {
      return (error, css) => {
        if (error) return reject(error);
        fs.writeFileSync("app/globals.hostinger.css", css);
        console.log("Generated app/globals.hostinger.css");
        resolve();
      };
    },
  };
  loader.call(context, input).catch(reject);
});
