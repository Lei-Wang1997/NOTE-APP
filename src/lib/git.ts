import { config } from "./config";

let queue: Promise<void> = Promise.resolve();

/** Commit all changes in DATA_DIR when GIT_AUTOCOMMIT=true. Serialised and never throws. */
export async function autoCommit(message: string) {
  if (!config.gitAutocommit) return;
  queue = queue.then(async () => {
    try {
      const { simpleGit } = await import("simple-git");
      const git = simpleGit(config.dataDir);
      if (!(await git.checkIsRepo())) return;
      await git.add("-A");
      const status = await git.status();
      if (status.files.length === 0) return;
      await git.commit(message);
    } catch (e) {
      console.error("[git] autocommit failed:", (e as Error).message);
    }
  });
  await queue;
}
