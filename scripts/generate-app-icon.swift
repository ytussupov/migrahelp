// Regenerates the app icon: swift scripts/generate-app-icon.swift ios/MigraHelp/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers
import Foundation
let size = 1024
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0, space: cs, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
let grad = CGGradient(colorsSpace: cs, colors: [CGColor(srgbRed: 0.20, green: 0.22, blue: 0.70, alpha: 1), CGColor(srgbRed: 0.42, green: 0.47, blue: 0.98, alpha: 1)] as CFArray, locations: [0, 1])!
ctx.drawLinearGradient(grad, start: .zero, end: CGPoint(x: 1024, y: 1024), options: [])
let c = CGPoint(x: 492, y: 492), r: CGFloat = 290
ctx.setStrokeColor(CGColor(srgbRed: 1, green: 1, blue: 1, alpha: 1)); ctx.setLineCap(.round)
ctx.setFillColor(CGColor(srgbRed: 1, green: 1, blue: 1, alpha: 0.12))
ctx.fillEllipse(in: CGRect(x: c.x - r, y: c.y - r, width: 2*r, height: 2*r))
ctx.setLineWidth(44); ctx.strokeEllipse(in: CGRect(x: c.x - r, y: c.y - r, width: 2*r, height: 2*r))
ctx.saveGState()
ctx.addEllipse(in: CGRect(x: c.x - r, y: c.y - r, width: 2*r, height: 2*r)); ctx.clip()
ctx.setLineWidth(30)
ctx.strokeEllipse(in: CGRect(x: c.x - r*0.45, y: c.y - r, width: r*0.9, height: 2*r))
ctx.move(to: CGPoint(x: c.x, y: c.y - r)); ctx.addLine(to: CGPoint(x: c.x, y: c.y + r)); ctx.strokePath()
for dy in [-r*0.5, 0, r*0.5] { ctx.move(to: CGPoint(x: c.x - r, y: c.y + dy)); ctx.addLine(to: CGPoint(x: c.x + r, y: c.y + dy)); ctx.strokePath() }
ctx.restoreGState()
func sparkle(_ p: CGPoint, _ s: CGFloat) {
    let path = CGMutablePath()
    path.move(to: CGPoint(x: p.x, y: p.y + s))
    path.addQuadCurve(to: CGPoint(x: p.x + s, y: p.y), control: CGPoint(x: p.x + s*0.18, y: p.y + s*0.18))
    path.addQuadCurve(to: CGPoint(x: p.x, y: p.y - s), control: CGPoint(x: p.x + s*0.18, y: p.y - s*0.18))
    path.addQuadCurve(to: CGPoint(x: p.x - s, y: p.y), control: CGPoint(x: p.x - s*0.18, y: p.y - s*0.18))
    path.addQuadCurve(to: CGPoint(x: p.x, y: p.y + s), control: CGPoint(x: p.x - s*0.18, y: p.y + s*0.18))
    ctx.addPath(path); ctx.setFillColor(CGColor(srgbRed: 1, green: 0.83, blue: 0.36, alpha: 1)); ctx.fillPath()
}
sparkle(CGPoint(x: 790, y: 790), 120)
sparkle(CGPoint(x: 900, y: 640), 48)
let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: CommandLine.arguments[1]) as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dest, ctx.makeImage()!, nil); CGImageDestinationFinalize(dest)
