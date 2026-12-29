import { revision } from "./course.ts";
import { localEdition } from "./storage.ts";
export type Offline = "校验中" | "可离线学习" | "离线未就绪" | "新版已下载" | "本地课程";
export async function connect(report: (s: Offline) => void) {
  if (localEdition) {
    report("本地课程");
    return;
  }
  if (!("serviceWorker" in navigator)) {
    report("离线未就绪");
    return;
  }
  const api = navigator.serviceWorker;
  const verify = async () => {
    const worker = api.controller;
    if (!worker) return;
    const channel = new MessageChannel();
    const timer = setTimeout(() => {
      channel.port1.close();
      report("离线未就绪");
    }, 20000);
    channel.port1.onmessage = (e) => {
      clearTimeout(timer);
      channel.port1.close();
      report(e.data?.ready ? (e.data.version === revision ? "可离线学习" : "新版已下载") : "离线未就绪");
    };
    worker.postMessage("check", [channel.port2]);
  };
  api.addEventListener("controllerchange", verify);
  if (api.controller) verify();
  try {
    const reg = await api.register("./sw.js", { updateViaCache: "none" });
    if (reg.installing)
      reg.installing.addEventListener("statechange", () => {
        if (!reg.active && reg.installing?.state === "redundant") report("离线未就绪");
      });
    const alert = setTimeout(() => {
      if (!api.controller) report("离线未就绪");
    }, 20000);
    await api.ready;
    clearTimeout(alert);
    verify();
    window.addEventListener("online", () => {
      reg.update().catch(() => {});
      verify();
    });
  } catch {
    if (!api.controller) report("离线未就绪");
  }
}
