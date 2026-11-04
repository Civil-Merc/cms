export const MAX_SOURCE_IMAGE_BYTES = 25 * 1024 * 1024
export const MAX_SOURCE_IMAGE_LABEL = "25 MB"

const MAX_EDGE_PX = 2560
const WEBP_QUALITY = 0.82

function stripExtension(name: string) {
  const base = name.replace(/\.[^.]+$/, "").trim()
  return base || "image"
}

export async function compressImageToWebp(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose an image file (PNG, JPG, or similar).")
  }
  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    throw new Error(`Image must be ${MAX_SOURCE_IMAGE_LABEL} or smaller.`)
  }

  const bitmap = await createImageBitmap(file)
  try {
    const longest = Math.max(bitmap.width, bitmap.height)
    const scale = longest > MAX_EDGE_PX ? MAX_EDGE_PX / longest : 1
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext("2d")
    if (!context) {
      throw new Error("Could not process the image in this browser.")
    }
    context.drawImage(bitmap, 0, 0, width, height)

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result)
          else reject(new Error("Could not compress the image to WebP."))
        },
        "image/webp",
        WEBP_QUALITY,
      )
    })

    return new File([blob], `${stripExtension(file.name)}.webp`, { type: "image/webp" })
  } finally {
    bitmap.close()
  }
}
