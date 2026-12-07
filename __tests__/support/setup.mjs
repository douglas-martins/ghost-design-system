// Runs before every unit test file: the scripts under test see the virtual file system.
import { reset } from "./virtual-fs.mjs";

vi.mock("node:fs", async () => {
  const { fs } = await import("./virtual-fs.mjs");
  return { ...fs, default: fs };
});

beforeEach(() => reset());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
