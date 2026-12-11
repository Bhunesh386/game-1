import { cp } from "node:fs/promises";

const source = new URL("../assets/", import.meta.url);
const destination = new URL("../public/assets/", import.meta.url);
await cp(source, destination, { recursive: true, dereference: true });
