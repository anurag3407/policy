export async function loadEveClient() {
  return (await import("eve/client")).Client;
}
