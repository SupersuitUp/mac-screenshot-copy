// watch: run rename-copy.sh the moment the screenshot folder changes.
// launchd's WatchPaths can take 40+ seconds to notice a new file and drops events while a job runs,
// so a launch agent keeps this tiny watcher alive instead. It asks the kernel to report every change
// to the folder (a vnode watch, no polling) and runs the script; changes during a run queue one rerun.
// Usage: watch <dir> <rename-copy.sh> [toast-binary]
import Foundation

let args = CommandLine.arguments
guard args.count >= 3 else { FileHandle.standardError.write("usage: watch <dir> <script> [toast]\n".data(using: .utf8)!); exit(2) }
let dir = args[1], script = args[2], rest = Array(args.dropFirst(3))
let queue = DispatchQueue(label: "watch")
var running = false, pending = false

func run() {
  if running { pending = true; return }
  running = true
  let p = Process()
  p.executableURL = URL(fileURLWithPath: "/bin/bash")
  p.arguments = [script, dir] + rest
  p.terminationHandler = { _ in queue.async { running = false; if pending { pending = false; run() } } }
  do { try p.run() } catch { running = false; FileHandle.standardError.write("watch: \(error)\n".data(using: .utf8)!) }
}

let fd = open(dir, O_EVTONLY)
guard fd >= 0 else { FileHandle.standardError.write("watch: cannot open \(dir)\n".data(using: .utf8)!); exit(1) }
let source = DispatchSource.makeFileSystemObjectSource(fileDescriptor: fd, eventMask: [.write, .rename, .delete], queue: queue)
source.setEventHandler {
  if source.data.contains(.delete) || source.data.contains(.rename) { exit(1) } // folder moved: launchd restarts us
  run()
}
source.resume()
queue.async { run() } // handle anything that landed while we were not running
dispatchMain()
