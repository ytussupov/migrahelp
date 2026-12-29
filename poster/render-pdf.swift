// Renders poster.html to an A0 PDF with WebKit.
// Usage: swift render-pdf.swift poster.html MigraHelp-poster-A0.pdf
import AppKit
import WebKit

let args = CommandLine.arguments
let input = URL(fileURLWithPath: args[1]).standardizedFileURL
let output = URL(fileURLWithPath: args[2]).standardizedFileURL
// A0 portrait in PostScript points (841 × 1189 mm). The page is laid out at 1 CSS px = 1 pt.
let size = NSSize(width: 2384, height: Double(ProcessInfo.processInfo.environment["POSTER_H"] ?? "3370")!)

final class Renderer: NSObject, WKNavigationDelegate {
    let webView = WKWebView(frame: NSRect(origin: .zero, size: size))

    func start() {
        webView.navigationDelegate = self
        webView.loadFileURL(input, allowingReadAccessTo: input.deletingLastPathComponent())
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // Give fonts and images a moment to settle before capturing.
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
            webView.evaluateJavaScript("JSON.stringify({footerBottom: Math.round([...document.querySelectorAll('.col > section:last-child, body > *')].reduce((m,e)=>Math.max(m,e.getBoundingClientRect().bottom),0)), sections: [...document.querySelectorAll('header, main > section, main > .col, footer')].map(e => Math.round(e.getBoundingClientRect().height))})") { value, _ in
                print("Layout: \(value ?? "?") — target \(Int(size.height))")
            }
            let config = WKPDFConfiguration()
            config.rect = NSRect(origin: .zero, size: size)
            webView.createPDF(configuration: config) { result in
                switch result {
                case .success(let data):
                    try! data.write(to: output)
                    print("Wrote \(output.path)")
                    exit(0)
                case .failure(let error):
                    print("PDF failed: \(error)")
                    exit(1)
                }
            }
        }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        print("Load failed: \(error)"); exit(1)
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let renderer = Renderer()
renderer.start()
app.run()
