import { createDecipheriv, createECDH, hkdfSync } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { generateRequestDetails, generateVAPIDKeys, type sendNotification } from "web-push";
import { pushOptions, sendStoryPush, storyPushKeys } from "./push";

const TOKEN = "dddddddd-0000-4000-8000-00000000000d";
const KEYS = generateVAPIDKeys();
const MESSAGE = {
  title: "Update: OM #3",
  body: "New",
  tag: `story-${TOKEN}`,
  path: `/story/${TOKEN}`,
};

/** A browser's side of a subscription. */
const browser = createECDH("prime256v1");
browser.generateKeys();
const auth = Buffer.alloc(16, 7);
const SUBSCRIBER = {
  id: "1",
  endpoint: "https://web.push.apple.com/me",
  p256dh: browser.getPublicKey("base64url"),
  auth: auth.toString("base64url"),
};

/** Decrypts a push as a browser does (RFC 8291, aes128gcm). */
function decrypt(body: Buffer): string {
  const salt = body.subarray(0, 16);
  const sender = body.subarray(21, 21 + body.readUInt8(20));
  const derive = (key: Buffer, by: Buffer, info: Buffer, length: number) =>
    Buffer.from(hkdfSync("sha256", key, by, info, length));
  const info = Buffer.concat([Buffer.from("WebPush: info\0"), browser.getPublicKey(), sender]);
  const secret = derive(browser.computeSecret(sender), auth, info, 32);
  const key = derive(secret, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16);
  const nonce = derive(secret, salt, Buffer.from("Content-Encoding: nonce\0"), 12);
  const cipher = body.subarray(21 + sender.length);
  const decipher = createDecipheriv("aes-128-gcm", key, nonce);
  decipher.setAuthTag(cipher.subarray(-16));
  const text = Buffer.concat([decipher.update(cipher.subarray(0, -16)), decipher.final()]);
  return text.subarray(0, text.lastIndexOf(2)).toString();
}

afterEach(() => vi.restoreAllMocks());

describe("storyPushKeys", () => {
  it("needs both keys", () => {
    const env = { STORY_PUSH_PUBLIC_KEY: " pub ", STORY_PUSH_PRIVATE_KEY: "priv" };
    expect(storyPushKeys(env)).toEqual({ publicKey: "pub", privateKey: "priv" });
    expect(storyPushKeys({ ...env, STORY_PUSH_PRIVATE_KEY: "" })).toBeNull();
    expect(storyPushKeys({})).toBeNull();
  });
});

describe("sendStoryPush", () => {
  it("sends a message only the browser can read, and shows the push service no link", async () => {
    const send = vi.fn<typeof sendNotification>(async () => ({ statusCode: 201 }));
    expect(await sendStoryPush(SUBSCRIBER, MESSAGE, KEYS, "https://guitar.example", send)).toBe(
      "sent",
    );
    const [target, payload, options] = send.mock.calls[0] ?? [];
    if (!target || !payload || !options) throw new Error("nothing sent");
    const request = generateRequestDetails(target, payload, options);
    expect(JSON.parse(decrypt(request.body))).toEqual(MESSAGE);
    expect(request.endpoint).toBe(SUBSCRIBER.endpoint);
    expect(request.headers.TTL).toBe(86_400);
    expect(JSON.stringify(request.headers)).not.toContain(TOKEN);
    expect(request.headers.Topic).toMatch(/^[\w-]{32}$/);
  });

  it("keeps one topic per story, so a newer message replaces an undelivered one", () => {
    const topic = (tag: string) => pushOptions(KEYS, "https://guitar.example", tag).topic;
    expect(topic("story-a")).toBe(topic("story-a"));
    expect(topic("story-a")).not.toBe(topic("story-b"));
  });

  it.each([
    [404, "gone"],
    [410, "gone"],
    [500, "failed"],
    [undefined, "failed"],
  ])("reads answer %s as %s, without logging the address", async (statusCode, result) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const refuse = vi
      .fn<typeof sendNotification>()
      .mockRejectedValue(
        Object.assign(new Error("refused"), { statusCode, endpoint: SUBSCRIBER.endpoint }),
      );
    expect(await sendStoryPush(SUBSCRIBER, MESSAGE, KEYS, "https://guitar.example", refuse)).toBe(
      result,
    );
    expect(JSON.stringify(log.mock.calls)).not.toContain(SUBSCRIBER.endpoint);
  });
});
