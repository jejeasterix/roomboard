/** Google Drive par la coque (OU4). Null : cette version n'a pas d'identifiant Google, rien ne se montre. */
import type { TauriIpc } from "../platform/host-tauri";
import { CLOUD_MESSAGES, CloudError, type CloudCode, type CloudFile, type CloudPort } from "./port";

const asError = (e: unknown): CloudError => {
  const code = (e as { code?: string } | null)?.code;
  return new CloudError(code !== undefined && Object.hasOwn(CLOUD_MESSAGES, code) ? (code as CloudCode) : "server", { cause: e });
};

export async function tauriCloudPort(ipc: TauriIpc): Promise<CloudPort | null> {
  if (!(await ipc.invoke<boolean>("google_available").catch(() => false))) return null;
  const call = <T>(cmd: string, args?: Record<string, unknown> | Uint8Array, options?: { readonly headers: Readonly<Record<string, string>> }): Promise<T> =>
    ipc.invoke<T>(cmd, args, options).catch((e: unknown) => {
      throw asError(e);
    });
  return {
    account: () => call<string | null>("google_account"),
    connect: (expected) => call<string>("google_connect", { expected: expected ?? null }),
    cancel: () => call<void>("google_cancel"),
    disconnect: () => call<boolean>("google_disconnect"),
    list: () => call<CloudFile[]>("google_list"),
    download: async (id) => new Blob([await call<ArrayBuffer>("google_download", { id })]),
    upload: async (kind, name, props, data) =>
      call<CloudFile>("google_upload", new Uint8Array(await data.arrayBuffer()), {
        headers: { "x-roomboard-cloud": encodeURIComponent(JSON.stringify({ kind, name, props })) },
      }),
    trash: (id) => call<void>("google_trash", { id }),
    keepAside: (id, name) => call<void>("google_keep", { id, name }),
  };
}
