const wait = (ms) => new Promise(res => setTimeout(res, ms));

export async function slowFetch(delayMs, ...args) {
  const [response] = await Promise.all([
    fetch(...args),
    wait(delayMs)
  ]);
  return response;
}