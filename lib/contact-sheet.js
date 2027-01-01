// All photos of a roll on one picture, numbered like their files.

const FRAME_WIDTH = 480;
const GAP = 36;
const LABEL_HEIGHT = 46;
const MAX_AREA = 16_000_000; // iPhones refuse larger canvases

// Six in a row, like a strip of 35mm film, and fewer when there are only a few.
export function sheetLayout(count, aspect) {
  const columns = count <= 4 ? count : count <= 12 ? 4 : 6;
  const rows = Math.ceil(count / columns);
  const frameHeight = FRAME_WIDTH / aspect;
  const stepX = FRAME_WIDTH + GAP;
  const stepY = frameHeight + LABEL_HEIGHT + GAP;
  const width = GAP + columns * stepX;
  const height = GAP + rows * stepY;
  const scale = Math.min(1, Math.sqrt(MAX_AREA / (width * height)));
  return {
    width: Math.floor(width * scale),
    height: Math.floor(height * scale),
    scale,
    frames: Array.from({ length: count }, (_, i) => ({
      x: (GAP + (i % columns) * stepX) * scale,
      y: (GAP + Math.floor(i / columns) * stepY) * scale,
      w: FRAME_WIDTH * scale,
      h: frameHeight * scale,
    })),
  };
}

const middle = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];

// One photo at a time: a whole roll at full size doesn't fit into a phone's memory.
export async function makeContactSheet(shots) {
  const roll = [...shots].sort((a, b) => a.number - b.number);
  const sizes = roll.filter((shot) => shot.width);
  const aspect = sizes.length ? middle(sizes.map(({ width, height }) => width / height)) : 3 / 2;
  const { width, height, scale, frames } = sheetLayout(roll.length, aspect);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#eee";
  ctx.font = `600 ${Math.round(28 * scale)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.imageSmoothingQuality = "high";
  for (const [i, { x, y, w, h }] of frames.entries()) {
    const photo = await createImageBitmap(roll[i].blob);
    const fit = Math.min(w / photo.width, h / photo.height);
    const size = [photo.width * fit, photo.height * fit];
    ctx.drawImage(photo, x + (w - size[0]) / 2, y + (h - size[1]) / 2, ...size);
    photo.close();
    ctx.fillText(roll[i].number, x + w / 2, y + h + 34 * scale);
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("The browser could not encode the contact sheet");
  return { id: "contact-sheet", createdAt: Date.now(), blob, thumb: blob, width, height };
}
