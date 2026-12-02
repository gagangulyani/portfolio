import { afterEach, describe, expect, it, vi } from "vitest";
import { photoPlane, type Lazy } from "./kit";

describe("photoPlane", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("asks for photos with CORS, so a photo from another site can go on the GPU", () => {
    // without crossOrigin the canvas it is drawn into is tainted and WebGL refuses it: the frame stays black
    const made: { crossOrigin: string | null; src: string }[] = [];
    vi.stubGlobal(
      "Image",
      class {
        crossOrigin: string | null = null;
        src = "";
        decoding = "";
        constructor() {
          made.push(this);
        }
        decode() {
          return new Promise<void>(() => {});
        }
      },
    );
    const lazy: Lazy[] = [];
    photoPlane("https://images.unsplash.com/photo-1?w=700", 1, 1, lazy);
    lazy[0].load();
    expect(made).toHaveLength(1);
    expect(made[0].crossOrigin).toBe("anonymous");
  });
});
