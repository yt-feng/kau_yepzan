// Native watermark and subtitle compositor for 720x1280 videos.
// Build with swiftc -O Caption.swift -o caption
// Run ./caption /absolute/path/jobs.json
import Foundation
import CoreText
import CoreGraphics
import ImageIO
import AppKit

struct Job: Decodable {
    let file: String
    let font: String
    let ar: String
    let hint: String
    let label: String
    let credit: String
}

enum Failure: Error {
    case font(String), image(String), layout(String), input(String)
}
let dim = CGSize(width: 720, height: 1280)
let rgb = CGColorSpace(name: CGColorSpace.sRGB)!
let mid = dim.width / 2
let height = dim.height

func color(_ hex: Int, _ alpha: CGFloat = 1) -> CGColor {
    CGColor(colorSpace: rgb, components: [CGFloat(hex >> 16 & 255)/255,
        CGFloat(hex >> 8 & 255)/255, CGFloat(hex & 255)/255, alpha])!
}

var fonts = [String:CGFont]()
func loadFont(_ path: String) throws -> CGFont {
    if let cached = fonts[path] { return cached }
    let url = URL(fileURLWithPath: path)
    guard let source = CGDataProvider(url: url as CFURL), let font = CGFont(source)
        else { throw Failure.font(path) }
    fonts[path] = font
    return font
}
func isArabic(_ s: String) -> Bool {
    s.unicodeScalars.contains(where: { (0x600...0x6ff).contains($0.value)
        || (0x750...0x77f).contains($0.value) || (0x8a0...0x8ff).contains($0.value) })
}
func hasHan(_ s: String) -> Bool {
    s.unicodeScalars.contains(where:{ (0x3400...0x9fff).contains($0.value) })
}
struct Piece {
    let line: CTLine
    let ink: CGRect
    let baseline: CGFloat // Distance below the top of the block in screen coordinates.
}
struct Block {
    let lines: [Piece]
    let height: CGFloat
    let width: CGFloat
    func draw(_ ctx: CGContext, centerY: CGFloat, shadow: CGFloat = 0.72) {
        let top = centerY - height/2
        ctx.saveGState()
        ctx.setShadow(offset: CGSize(width: 0, height: -2), blur: 6, color: color(0x00091a, shadow))
        for item in lines {
            ctx.textPosition = CGPoint(x: mid-item.ink.midX, y: dim.height-top-item.baseline)
            CTLineDraw(item.line,ctx)
        }
        ctx.restoreGState()
    }
}
struct Typesetter {
    let context: CGContext
    let naskh: CGFont

    func layout(_ s: String, size: CGFloat, maxWidth: CGFloat,
                ink: Int, arabic: Bool, tracking: CGFloat) -> Block {
        let font: CTFont
        if arabic {
            font = CTFontCreateWithGraphicsFont(naskh, size, nil, nil)
        } else {
            let latin = hasHan(s) ? "PingFangSC-Medium" : "AvenirNext-Medium"
            font = CTFontCreateWithName(latin as CFString, size, nil)
        }
        let para = NSMutableParagraphStyle()
        para.baseWritingDirection = arabic ? .rightToLeft : .leftToRight
        para.alignment = .center
        var attr: [NSAttributedString.Key:Any] = [
            NSAttributedString.Key(kCTFontAttributeName as String): font,
            NSAttributedString.Key(kCTForegroundColorAttributeName as String): color(ink),
            .paragraphStyle: para
        ]
        // Never add tracking to Arabic joins or reposition combining characters manually.
        if !arabic && tracking != 0 { attr[.kern] = tracking }
        let text = NSAttributedString(string: s, attributes: attr)
        let typesetter = CTTypesetterCreateWithAttributedString(text)
        var i = 0
        var lines = [Piece]()
        var h: CGFloat = 0, w: CGFloat = 0
        while i < text.length {
            let n = CTTypesetterSuggestLineBreak(typesetter, i, Double(maxWidth))
            if n == 0 { return Block(lines: [],height: .infinity, width: .infinity) }
            let part = CTTypesetterCreateLine(typesetter, CFRange(location:i,length:n))
            context.textPosition = .zero
            let bounds = CTLineGetImageBounds(part, context)
            // Respect the painted bounds of above-line and below-line vowel marks.
            if !bounds.isEmpty && bounds.width.isFinite && bounds.height.isFinite && !bounds.isNull {
                var baseline = h + bounds.maxY
                if let prev = lines.last {
                    let minGap = size * (arabic ? 0.23 : 0.25)
                    let lineAdvance = size * (arabic ? 1.47 : 1.26)
                    baseline = max(prev.baseline + lineAdvance, baseline + minGap)
                }
                lines.append(Piece(line:part,ink:bounds,baseline:baseline))
                w = max(w,bounds.width)
                h = baseline - bounds.minY
            }
            i += n
        }
        return Block(lines: lines,height:h,width:w)
    }

    func fit(_ s: String, maxSize: Int, minSize: Int, width: CGFloat, height: CGFloat,
             ink: Int, tracking: CGFloat = 0, balance: Bool = false) throws -> Block {
        let text = s.trimmingCharacters(in: .whitespacesAndNewlines)
        if text.isEmpty { return Block(lines: [],height:0,width:0) }
        let arabic = isArabic(text)
        for size in stride(from: maxSize, through: minSize, by: -1) {
            let v = layout(text, size:CGFloat(size), maxWidth:width, ink:ink, arabic:arabic, tracking:tracking)
            if v.width > width || v.height > height || v.lines.isEmpty { continue }
            if !balance || v.lines.count <= 1 { return v }
            var best = v
            func score(_ b: Block) -> CGFloat {
                let lengths = b.lines.map{$0.ink.width}
                return lengths.reduce(0){$0 + pow($1 - b.width,2)} + 0.03*pow(width-b.width,2)
            }
            // Narrow the lines to keep a last word from being stranded.
            for k in 1...10 {
                let z = layout(text,size:CGFloat(size),maxWidth:width*CGFloat(1-Double(k)*0.035),ink:ink,arabic:arabic,tracking:tracking)
                if z.lines.count != v.lines.count || z.height>height { continue }
                if score(z) < score(best) { best = z }
            }
            return best
        }
        throw Failure.layout(text)
    }
}

func gradient(_ ctx: CGContext, _ y: CGFloat, _ y2: CGFloat, _ alpha: CGFloat, _ alpha2: CGFloat) {
    let colors = [color(0x020a1b,alpha),color(0x020a1b,alpha2)] as CFArray
    let grad = CGGradient(colorsSpace: rgb, colors: colors, locations: [0,1])!
    ctx.drawLinearGradient(grad, start: CGPoint(x:0,y:height-y),end: CGPoint(x:0,y:height-y2),options: [])
}
func separator(_ ctx: CGContext, _ y: CGFloat, _ span: CGFloat) {
    let center = CGPoint(x:mid,y:height-y)
    ctx.saveGState()
    ctx.translateBy(x:center.x,y:center.y)
    ctx.setStrokeColor(color(0xffdf9d,0.7))
    ctx.setLineWidth(1.2)
    for x in [-1,1] as [CGFloat] {
        ctx.move(to: CGPoint(x:15*x,y:0))
        ctx.addLine(to: CGPoint(x:span*x,y:0))
    }
    ctx.strokePath()
    for k in 0...16 {
        let a=CGFloat(k) * .pi/8
        let radius:CGFloat=k%2 == 0 ? 8 : 3.8
        let point = CGPoint(x:radius*cos(a),y:radius*sin(a))
        if k==0 {ctx.move(to:point)}else{ctx.addLine(to:point)}
    }
    ctx.setFillColor(color(0xffe3ad))
    ctx.fillPath()
    ctx.restoreGState()
}
func render(_ job: Job) throws {
    let w=Int(dim.width),h=Int(dim.height)
    let flags=CGBitmapInfo.byteOrder32Big.rawValue | CGImageAlphaInfo.premultipliedLast.rawValue
    guard let ctx=CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,space:rgb,bitmapInfo:flags)
        else {throw Failure.image(job.file)}
    ctx.textMatrix = .identity
    ctx.setAllowsAntialiasing(true)
    ctx.setShouldAntialias(true)
    ctx.setShouldSmoothFonts(false)
    ctx.clear(CGRect(origin:.zero,size:dim))
    let engine = Typesetter(context:ctx,naskh:try loadFont(job.font))
    let label = try engine.fit(job.label,maxSize:isArabic(job.label) ? 31:25,minSize:16,
                        width:600,height:55,ink:0xf9f7ef,tracking:0.7)
    let hint = try engine.fit(job.hint,maxSize:isArabic(job.hint) ? 36:30,minSize:17,
                        width:595,height:118,ink:0xffdfac,balance:true)
    let arHeight = min(298, 414-hint.height-30)
    let ar = try engine.fit(job.ar,maxSize:68,minSize:17,width:619,height:arHeight,ink:0xfffcf4,balance:true)
    guard !ar.lines.isEmpty else { throw Failure.input("Missing Arabic for "+job.file) }
    let gap:CGFloat = ar.lines.count < 3 ? 40:28
    let blockHeight:CGFloat=ar.height+gap+hint.height
    let top = max(164,min(334-blockHeight/2,573-blockHeight))
    gradient(ctx,0,418,0.11,0.14)
    gradient(ctx,418,577,0.14,0.21)
    gradient(ctx,577,691,0.21,0)
    gradient(ctx,944,1199,0,0.46)
    gradient(ctx,1199,1280,0.46,0.5)
    label.draw(ctx,centerY:86)
    separator(ctx,132,88)
    ar.draw(ctx,centerY:top+ar.height/2)
    hint.draw(ctx,centerY:top+ar.height+gap+hint.height/2)
    let parts=job.credit.components(separatedBy:" / ")
    if parts.count==2 {
        let reciter = try engine.fit(parts[0],maxSize:22,minSize:13,width:602,height:52,ink:0xe1e5e2,tracking:0.32)
        let site = try engine.fit(parts[1],maxSize:24,minSize:15,width:602,height:32,ink:0xffe2af,tracking:1.25)
        reciter.draw(ctx,centerY:1143)
        site.draw(ctx,centerY:1192)
    } else {
        let credit = try engine.fit(job.credit,maxSize:22,minSize:13,width:596,height:78,ink:0xf4e5c8,tracking:0.35)
        credit.draw(ctx,centerY:1160)
    }
    let url = URL(fileURLWithPath:job.file)
    try FileManager.default.createDirectory(at:url.deletingLastPathComponent(),withIntermediateDirectories:true)
    let data=NSMutableData()
    guard let image=ctx.makeImage(), let dest=CGImageDestinationCreateWithData(data,"public.png" as CFString,1,nil)
        else {throw Failure.image(job.file)}
    CGImageDestinationAddImage(dest,image,nil)
    guard CGImageDestinationFinalize(dest) else {throw Failure.image(job.file)}
    try (data as Data).write(to:url,options:.atomic)
}
do {
    guard CommandLine.arguments.count==2 else {throw Failure.input("Usage: caption /absolute/path/jobs.json")}
    let path = URL(fileURLWithPath:CommandLine.arguments[1])
    let jobs = try JSONDecoder().decode([Job].self,from:Data(contentsOf:path))
    for job in jobs {
        do {try autoreleasepool {try render(job)}}
        catch {fputs("Could not render \(job.file)\n",stderr); throw error}
    }
    print("Rendered \(jobs.count) caption overlays")
} catch {
    fputs("\(error)\n",stderr)
    exit(1)
}
