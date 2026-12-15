export type Mp3Tags = {
  title: string;
  artist: string;
  album: string;
  lyrics?: string | null;
};

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const result = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function utf16Le(value: string): Uint8Array {
  const bytes = new Uint8Array(value.length * 2);
  const view = new DataView(bytes.buffer);
  for (let index = 0; index < value.length; index += 1) {
    view.setUint16(index * 2, value.charCodeAt(index), true);
  }
  return bytes;
}

function textFrame(id: string, value: string): Uint8Array {
  return frame(id, concatBytes([
    new Uint8Array([1, 0xff, 0xfe]),
    utf16Le(value),
  ]));
}

function lyricsFrame(value: string): Uint8Array {
  return frame("USLT", concatBytes([
    new Uint8Array([1, 0x65, 0x6e, 0x67, 0xff, 0xfe, 0, 0]),
    utf16Le(value),
  ]));
}

function frame(id: string, content: Uint8Array): Uint8Array {
  const header = new Uint8Array(10);
  for (let index = 0; index < 4; index += 1) {
    header[index] = id.charCodeAt(index);
  }
  new DataView(header.buffer).setUint32(4, content.length, false);
  return concatBytes([header, content]);
}

function syncSafeSize(size: number): Uint8Array {
  return new Uint8Array([
    (size >> 21) & 0x7f,
    (size >> 14) & 0x7f,
    (size >> 7) & 0x7f,
    size & 0x7f,
  ]);
}

function existingTagEnd(bytes: Uint8Array, audioSize: number): number {
  if (
    bytes.length < 10 ||
    bytes[0] !== 0x49 ||
    bytes[1] !== 0x44 ||
    bytes[2] !== 0x33 ||
    (bytes[6] & 0x80) !== 0 ||
    (bytes[7] & 0x80) !== 0 ||
    (bytes[8] & 0x80) !== 0 ||
    (bytes[9] & 0x80) !== 0
  ) {
    return 0;
  }
  const size =
    (bytes[6] << 21) | (bytes[7] << 14) | (bytes[8] << 7) | bytes[9];
  return Math.min(audioSize, size + 10);
}

export async function addMp3Tags(
  audio: Blob,
  tags: Mp3Tags,
  cover?: Blob | null,
): Promise<Blob> {
  const audioHeader = new Uint8Array(await audio.slice(0, 10).arrayBuffer());
  const audioStart = existingTagEnd(audioHeader, audio.size);
  let audioEnd = audio.size;
  if (audioEnd - audioStart >= 128) {
    const lastTag = new Uint8Array(
      await audio.slice(audioEnd - 128, audioEnd - 125).arrayBuffer(),
    );
    if (lastTag[0] === 0x54 && lastTag[1] === 0x41 && lastTag[2] === 0x47) {
      audioEnd -= 128;
    }
  }
  const content = [
    tags.title.trim() && textFrame("TIT2", tags.title.trim()),
    tags.artist.trim() && textFrame("TPE1", tags.artist.trim()),
    tags.album.trim() && textFrame("TALB", tags.album.trim()),
    tags.lyrics?.trim() && lyricsFrame(tags.lyrics.trim()),
  ].filter((part): part is Uint8Array => part instanceof Uint8Array);

  if (cover && cover.size > 0) {
    const pictureBytes = new Uint8Array(await cover.arrayBuffer());
    const mimeType = cover.type.startsWith("image/") ? cover.type : "image/jpeg";
    const mimeBytes = new TextEncoder().encode(mimeType);
    content.push(frame("APIC", concatBytes([
      new Uint8Array([1]),
      mimeBytes,
      new Uint8Array([0, 3, 1, 0xff, 0xfe, 0, 0]),
      pictureBytes,
    ])));
  }

  const frames = concatBytes(content);
  const header = concatBytes([
    new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0]),
    syncSafeSize(frames.length),
  ]);
  return new Blob([header, frames, audio.slice(audioStart, audioEnd)], {
    type: "audio/mpeg",
  });
}
