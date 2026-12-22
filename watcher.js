import { watch } from "fs";
import { join } from "path";
import { compile } from "./compile";

let watchers = [];

async function startWatcher(){
  watchers = ["pages", "includes"].map((dir) =>
    watch(join(import.meta.dir, dir), { recursive: true }, onChange)
  );
}

function stopWatcher(){
  console.log("Closing watcher...");
  for (const watcher of watchers) {
    watcher.close();
  }
  watchers = [];
}

async function onChange(event, filename){
  stopWatcher();
  console.log('compiling...');
  await compile();
  startWatcher();
}

process.on("SIGINT", () => {
  stopWatcher();
  process.exit(0);
});

startWatcher();
