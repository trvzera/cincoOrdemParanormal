// macOS: swift scripts/retratos.swift /caminho/para/LIVROREGRAS\(MAIO-26\).pdf
// Uso local. As miniaturas ficam fora do controle de versão.
import PDFKit

// Página impressa da ficha, página do PDF com a arte, x, y e lado em uma grade 178 × 256.
let portraits = [
    (182,193,16,16,126), (186,194,19,17,141), (188,199,29,91,121),
    (190,201,48,120,85), (193,202,36,28,108), (194,205,21,52,125),
    (197,206,20,25,124), (199,208,83,28,67), (201,211,42,5,115),
    (202,212,44,4,80), (203,213,60,132,77), (206,214,17,25,146),
    (209,218,34,57,106), (211,220,45,20,83), (213,222,70,103,56),
    (214,224,9,91,78), (216,225,46,80,60), (217,227,89,94,83),
    (219,228,27,12,122), (221,230,33,83,117), (224,233,6,30,152),
    (226,235,42,38,42), (227,237,73,128,93), (230,239,24,12,131),
    (234,243,6,29,136), (237,246,42,93,101), (238,249,20,76,132),
    (241,250,78,49,18), (242,252,76,91,15), (243,253,105,30,54),
    (244,254,72,38,17), (246,255,60,129,77), (248,257,82,16,80),
    (250,259,54,46,38), (251,261,16,8,68), (254,262,40,10,98),
    (257,267,15,85,76), (259,268,10,25,70), (261,270,22,49,129),
    (263,272,88,80,84), (265,274,65,85,49), (267,276,19,83,130),
    (268,278,4,129,96), (269,279,116,126,59), (271,280,29,42,111),
    (273,282,17,58,137), (274,285,30,6,114), (278,287,36,52,119),
    (282,290,27,102,122)
]
guard CommandLine.arguments.count == 2,
      let book = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1])),
      book.page(at:215)?.string?.contains("O DIABO") == true,
      book.page(at:291)?.string?.contains("DEGOLIFICADA") == true else {
    print("Informe o PDF do livro básico de maio de 2026 com a paginação original.")
    exit(1)
}
let dir = URL(fileURLWithPath:"frontend/assets/bestiario")
try FileManager.default.createDirectory(at:dir, withIntermediateDirectories:true)
for (id, pageNumber, x, y, size) in portraits {
    try autoreleasepool {
        let page = book.page(at:pageNumber-1)!
        let bounds = page.bounds(for:.mediaBox)
        let scale = 360.0 / Double(size)
        let ctx = CGContext(data:nil, width:360, height:360, bitsPerComponent:8,
                            bytesPerRow:0, space:CGColorSpaceCreateDeviceRGB(),
                            bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue)!
        ctx.translateBy(x:-Double(x)*scale, y:-Double(256-y-size)*scale)
        ctx.scaleBy(x:178*scale/bounds.width, y:256*scale/bounds.height)
        page.draw(with:.mediaBox, to:ctx)
        let image = NSBitmapImageRep(cgImage:ctx.makeImage()!)
        try image.representation(using:.jpeg,properties:[.compressionFactor:0.84])!
            .write(to:dir.appendingPathComponent("\(id).jpg"))
    }
}
print("\(portraits.count) retratos disponíveis localmente.")
