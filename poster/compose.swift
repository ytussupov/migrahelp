// Puts the official conference header on top of the rendered poster.
// Usage: swift compose.swift template.pdf content.pdf output.pdf headerHeightPt
import Foundation
import CoreGraphics

let args = CommandLine.arguments
guard args.count == 5,
      let template = CGPDFDocument(URL(fileURLWithPath: args[1]) as CFURL)?.page(at: 1),
      let content = CGPDFDocument(URL(fileURLWithPath: args[2]) as CFURL)?.page(at: 1),
      let headerHeight = Double(args[4]) else {
    print("Usage: swift compose.swift template.pdf content.pdf output.pdf headerHeightPt"); exit(1)
}
var box = template.getBoxRect(.mediaBox)
guard let context = CGContext(URL(fileURLWithPath: args[3]) as CFURL, mediaBox: &box, nil) else { exit(1) }
context.beginPDFPage(nil)
context.drawPDFPage(content)
// PDF coordinates start at the bottom-left, so the header band is the top strip of the page.
context.saveGState()
context.clip(to: CGRect(x: box.minX, y: box.maxY - headerHeight, width: box.width, height: headerHeight))
context.drawPDFPage(template)
context.restoreGState()
context.endPDFPage()
context.closePDF()
print("Wrote \(args[3])")
