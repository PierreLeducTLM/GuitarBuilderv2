// The parts of web-push the app uses; the package ships no types.
declare module "web-push" {
  export interface PushTarget {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  }
  export interface PushSendOptions {
    vapidDetails: { subject: string; publicKey: string; privateKey: string };
    TTL?: number;
    topic?: string;
    timeout?: number;
  }
  export function sendNotification(
    target: PushTarget,
    payload: string,
    options: PushSendOptions,
  ): Promise<{ statusCode: number }>;
  export function generateRequestDetails(
    target: PushTarget,
    payload: string,
    options: PushSendOptions,
  ): { endpoint: string; headers: Record<string, string | number>; body: Buffer };
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
}
