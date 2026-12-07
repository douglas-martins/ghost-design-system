import { resolve } from "node:path";
import { pathFrom, runScript } from "../../../__tests__/support/script.mjs";

const server = vi.hoisted(() => ({ files: new Map() }));

vi.mock("node:http", () => ({
  createServer: (handler) => ({
    listen: (port, host, ready) => {
      Object.assign(server, { handler, port, host });
      ready();
    },
  }),
}));
vi.mock("node:fs/promises", () => ({
  readFile: async (path) => {
    if (!server.files.has(path)) throw new Error("ENOENT");
    return server.files.get(path);
  },
}));

const PACKAGE = pathFrom(import.meta.url, "../");
const argv = process.argv;

async function start(args = []) {
  process.argv = ["node", "serve.mjs", ...args];
  try {
    return await runScript(() => import("../scripts/serve.mjs"), { cwd: PACKAGE });
  } finally {
    process.argv = argv;
  }
}

async function get(url) {
  const response = { headers: {} };
  const res = {
    writeHead(status, headers = {}) {
      Object.assign(response, { status, headers });
      return res;
    },
    end(body) {
      response.body = body;
    },
  };
  await server.handler({ url }, res);
  return response;
}

test("listens on localhost on the given, configured or default port", async () => {
  vi.stubEnv("PORT", undefined);
  const { output } = await start();
  expect(server).toMatchObject({ port: 4173, host: "127.0.0.1" });
  expect(output).toContain("Gallery at http://localhost:4173/");
  vi.stubEnv("PORT", "5000");
  await start();
  expect(server.port).toBe(5000);
  await start(["6000"]);
  expect(server.port).toBe(6000);
});

test("serves files from dist with their content type", async () => {
  await start();
  server.files.set(resolve(PACKAGE, "dist/index.html"), "<home>");
  server.files.set(resolve(PACKAGE, "dist/ghost/a b.css"), "body{}");
  server.files.set(resolve(PACKAGE, "dist/data.bin"), "x");

  expect(await get("/")).toMatchObject({ status: 200, body: "<home>" });
  expect((await get(undefined)).body).toBe("<home>");
  expect((await get("/ghost/a%20b.css?v=1#top")).headers).toEqual({
    "content-type": "text/css",
    "cache-control": "no-store",
  });
  expect((await get("/data.bin")).headers["content-type"]).toBe("application/octet-stream");
});

test("refuses paths outside dist and reports missing files", async () => {
  await start();
  expect((await get("/..%2f..%2fpackage.json")).status).toBe(403);
  expect(await get("/nope.html")).toMatchObject({ status: 404 });
});

test.each([
  ["html", "text/html; charset=utf-8"],
  ["json", "application/json"],
  ["png", "image/png"],
  ["svg", "image/svg+xml"],
  ["js", "text/javascript"],
])("serves .%s as %s", async (extension, type) => {
  await start();
  server.files.set(resolve(PACKAGE, `dist/file.${extension}`), "x");
  expect((await get(`/file.${extension}`)).headers["content-type"]).toBe(type);
});

test("refuses a sibling folder whose name starts like dist", async () => {
  await start();
  server.files.set(resolve(PACKAGE, "dist-old/secret.txt"), "x");
  expect((await get("/..%2fdist-old%2fsecret.txt")).status).toBe(403);
  expect((await get("/nope")).body).toBe("Not found. Run `node scripts/build.mjs` first?");
});
