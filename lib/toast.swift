// A small "Copied to clipboard" toast with the screenshot thumbnail. It draws its own window,
// so it shows even when Do Not Disturb hides notification banners. Usage: toast <image-path>
import Cocoa
let path = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : ""
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let w: CGFloat = 260, h: CGFloat = 64
let screen = NSScreen.main!.visibleFrame
let win = NSPanel(contentRect: NSRect(x: screen.maxX - w - 16, y: screen.maxY - h - 16, width: w, height: h),
                  styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
win.level = .statusBar; win.isOpaque = false; win.backgroundColor = .clear; win.hasShadow = true
win.ignoresMouseEvents = true; win.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
let bg = NSVisualEffectView(frame: NSRect(x: 0, y: 0, width: w, height: h))
bg.material = .hudWindow; bg.state = .active; bg.wantsLayer = true; bg.layer?.cornerRadius = 14
win.contentView = bg
let img = NSImageView(frame: NSRect(x: 10, y: 8, width: 64, height: 48))
img.image = NSImage(contentsOfFile: path); img.imageScaling = .scaleProportionallyUpOrDown
img.wantsLayer = true; img.layer?.cornerRadius = 6; img.layer?.masksToBounds = true
bg.addSubview(img)
let title = NSTextField(labelWithString: "Copied to clipboard")
title.font = .boldSystemFont(ofSize: 13); title.frame = NSRect(x: 84, y: 32, width: w - 92, height: 18)
bg.addSubview(title)
let sub = NSTextField(labelWithString: (path as NSString).lastPathComponent)
sub.font = .systemFont(ofSize: 11); sub.textColor = .secondaryLabelColor; sub.lineBreakMode = .byTruncatingMiddle
sub.frame = NSRect(x: 84, y: 14, width: w - 92, height: 16)
bg.addSubview(sub)
win.alphaValue = 0; win.orderFrontRegardless()
NSAnimationContext.runAnimationGroup { $0.duration = 0.15; win.animator().alphaValue = 1 }
DispatchQueue.main.asyncAfter(deadline: .now() + 1.8) {
  NSAnimationContext.runAnimationGroup({ $0.duration = 0.3; win.animator().alphaValue = 0 }) { app.terminate(nil) }
}
app.run()
