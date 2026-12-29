import SwiftUI
import WebKit
import UIKit

@main
struct KstatApp: App {
    var body: some Scene {
        WindowGroup {
            CourseView()
                .preferredColorScheme(.light)
                .background(Color.white.ignoresSafeArea())
        }
    }
}

struct CourseView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "kstat")
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        view.backgroundColor = .white
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.scrollView.bounces = false
        view.allowsLinkPreview = false
        context.coordinator.load(in: view)
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}
    static func dismantleUIView(_ view: WKWebView, coordinator: Coordinator) {
        view.configuration.userContentController.removeScriptMessageHandler(forName: "kstat", contentWorld: .page)
        view.navigationDelegate = nil
    }

    @MainActor
    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
        private let document = Bundle.module.url(forResource: "index", withExtension: "html", subdirectory: "Web")
        private lazy var file = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Kstat.json")
        private var ready = false

        func load(in view: WKWebView) {
            ready = false
            guard let document else {
                view.loadHTMLString("<h2>没有找到本机课程，请重新安装完整的 Kstat 包。</h2>", baseURL: nil)
                return
            }
            view.loadFileURL(document, allowingReadAccessTo: document.deletingLastPathComponent())
        }

        private func local(_ candidate: URL?) -> Bool {
            guard let url = candidate, url.isFileURL, let document else { return false }
            return url.standardizedFileURL.path == document.standardizedFileURL.path
        }

        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            let url = action.request.url
            if local(url) && action.targetFrame?.isMainFrame == true {
                decisionHandler(.allow)
                return
            }
            if document == nil && url?.absoluteString == "about:blank" {
                decisionHandler(.allow)
                return
            }
            decisionHandler(.cancel)
            guard let url, action.navigationType == .linkActivated, action.sourceFrame.isMainFrame,
                  local(action.sourceFrame.request.url) else { return }
            if ["https://gitee.com/mselab/PriBioStatR", "https://kstat-4q2.pages.dev/"].contains(url.absoluteString) {
                UIApplication.shared.open(url)
            }
        }

        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load(in: webView) }

        private func revision(_ bytes: Data) throws -> Int64 {
            guard bytes.count <= 8_000_000,
                  let json = try JSONSerialization.jsonObject(with: bytes) as? [String: Any],
                  json["app"] as? String == "Kstat", json["schema"] as? Int == 1,
                  let stamp = json["updated"] as? Int64, stamp >= 0 else {
                throw CocoaError(.fileReadCorruptFile)
            }
            return stamp
        }

        private func export(_ data: Data, from view: WKWebView?) throws {
            guard let view, var owner = view.window?.rootViewController else { throw CocoaError(.userCancelled) }
            while let next = owner.presentedViewController { owner = next }
            let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
            let fm = FileManager.default
            let folder = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
            try fm.createDirectory(at: folder, withIntermediateDirectories: true)
            let url = folder.appendingPathComponent("Kstat v\(version).json")
            try data.write(to: url, options: [.atomic, .completeFileProtection])
            let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            share.popoverPresentationController?.sourceView = view
            share.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            share.completionWithItemsHandler = { _,_,_,_ in try? FileManager.default.removeItem(at: folder) }
            owner.present(share, animated: true)
        }

        func userContentController(_ userContentController: WKUserContentController,
                                   didReceive message: WKScriptMessage,
                                   replyHandler reply: @escaping (Any?, String?) -> Void) {
            guard message.frameInfo.isMainFrame, local(message.frameInfo.request.url),
                  let body = message.body as? [String: Any], let task = body["task"] as? String,
                  let payload = body["payload"] as? String, let bytes = payload.data(using: .utf8) else {
                reply(nil, "当前页面无法访问学习记录。")
                return
            }
            do {
                let fm = FileManager.default
                switch task {
                case "load":
                    if !fm.fileExists(atPath: file.path) { ready = true; reply("null", nil); return }
                    let existing = try Data(contentsOf: file)
                    _ = try revision(existing)
                    guard let text = String(data: existing, encoding: .utf8) else { throw CocoaError(.fileReadCorruptFile) }
                    ready = true
                    reply(text, nil)
                case "save":
                    let stamp = try revision(bytes)
                    // Compare on disk inside the main actor so simultaneous windows cannot overwrite one another.
                    let current = fm.fileExists(atPath: file.path) ? try revision(Data(contentsOf: file)) : 0
                    guard ready, let expected = body["expected"] as? Int64, expected == current, stamp > current else {
                        reply(nil, "其他窗口已保存进度。请先导出本页记录，再重新打开并合并。")
                        return
                    }
                    try fm.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
                    try bytes.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                    reply("ok", nil)
                case "export":
                    _ = try revision(bytes)
                    try export(bytes, from: message.webView)
                    reply("ok", nil)
                default:
                    reply(nil, "未知操作。")
                }
            } catch {
                reply(nil, "无法读写本机记录。请保留备份并检查可用空间。")
            }
        }
    }
}
