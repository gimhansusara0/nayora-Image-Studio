/**
 * kie.ai API client — server-only.
 * Never import this from a client component or page.
 *
 * Docs:
 * - https://docs.kie.ai/market/gpt/gpt-image-2-text-to-image
 * - https://docs.kie.ai/market/gpt/gpt-image-2-image-to-image
 * - https://docs.kie.ai/market/common/get-task-detail
 */

import "server-only";

const BASE_URL = "https://api.kie.ai";

export type AspectRatio = "auto" | "1:1" | "9:16" | "16:9" | "4:3" | "3:4";
export type Resolution = "1K" | "2K" | "4K";

export type KieTaskState =
  | "waiting"
  | "queuing"
  | "generating"
  | "success"
  | "fail";

export interface KieCreateTaskResponse {
  code: number;
  msg: string;
  data: {
    taskId: string;
  };
}

export interface KieTaskDetailResponse {
  code: number;
  msg: string;
  data: {
    taskId: string;
    model: string;
    state: KieTaskState;
    param: string; // JSON-encoded original request
    resultJson: string; // JSON-encoded { resultUrls: string[] }
    failCode: string;
    failMsg: string;
    costTime: number;
    completeTime: number;
    createTime: number;
    updateTime: number;
  };
}

export interface KieResultPayload {
  resultUrls: string[];
}

interface T2IInput {
  prompt: string;
  aspect_ratio?: AspectRatio;
  resolution?: Resolution;
}

interface I2IInput {
  prompt: string;
  input_urls: string[];
  aspect_ratio?: AspectRatio;
  resolution?: Resolution;
}

function getApiKey(): string {
  const key = process.env.KIE_API_KEY;
  if (!key) throw new Error("KIE_API_KEY is not set");
  return key;
}

/**
 * Validate that the (aspect_ratio, resolution) combo is allowed by kie.
 * Throws a descriptive error if invalid — caller should catch and 400 the user.
 */
export function validateRatioResolution(
  aspectRatio?: AspectRatio,
  resolution?: Resolution,
): void {
  if (!resolution) return; // No resolution = defaults to 1K, always fine.

  if (aspectRatio === "1:1" && resolution === "4K") {
    throw new Error("1:1 aspect ratio does not support 4K resolution.");
  }
  if ((aspectRatio === "auto" || !aspectRatio) && resolution !== "1K") {
    throw new Error("'auto' aspect ratio only supports 1K resolution.");
  }
}

async function postCreateTask(body: unknown): Promise<KieCreateTaskResponse> {
  const res = await fetch(`${BASE_URL}/api/v1/jobs/createTask`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  const json = (await res.json()) as KieCreateTaskResponse;

  if (!res.ok || json.code !== 200) {
    throw new KieApiError(json.code ?? res.status, json.msg ?? "Unknown error");
  }
  return json;
}

export async function createTextToImageTask(opts: {
  input: T2IInput;
  callBackUrl: string;
}): Promise<string> {
  validateRatioResolution(opts.input.aspect_ratio, opts.input.resolution);
  const json = await postCreateTask({
    model: "gpt-image-2-text-to-image",
    callBackUrl: opts.callBackUrl,
    input: opts.input,
  });
  return json.data.taskId;
}

export async function createImageToImageTask(opts: {
  input: I2IInput;
  callBackUrl: string;
}): Promise<string> {
  if (opts.input.input_urls.length < 1 || opts.input.input_urls.length > 16) {
    throw new Error("input_urls must contain between 1 and 16 URLs.");
  }
  validateRatioResolution(opts.input.aspect_ratio, opts.input.resolution);
  const json = await postCreateTask({
    model: "gpt-image-2-image-to-image",
    callBackUrl: opts.callBackUrl,
    input: opts.input,
  });
  return json.data.taskId;
}

/**
 * Get task details — fallback if a callback is missed.
 * Used by a periodic recovery sweep, not in the hot path.
 */
export async function getTaskDetails(
  taskId: string,
): Promise<KieTaskDetailResponse> {
  const url = new URL(`${BASE_URL}/api/v1/jobs/recordInfo`);
  url.searchParams.set("taskId", taskId);

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${getApiKey()}` },
    cache: "no-store",
  });

  const json = (await res.json()) as KieTaskDetailResponse;
  if (!res.ok || json.code !== 200) {
    throw new KieApiError(json.code ?? res.status, json.msg ?? "Unknown error");
  }
  return json;
}

/** Parse the resultJson string field into typed urls. Returns empty array on failure. */
export function parseResultUrls(resultJson: string): string[] {
  try {
    const parsed = JSON.parse(resultJson) as KieResultPayload;
    return Array.isArray(parsed.resultUrls) ? parsed.resultUrls : [];
  } catch {
    return [];
  }
}

export class KieApiError extends Error {
  code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
    this.name = "KieApiError";
  }

  /** Map kie's error codes to user-friendly messages */
  toUserMessage(): string {
    switch (this.code) {
      case 402:
        return "Out of points — top up at kie.ai.";
      case 422:
        return "Something about that request wasn't valid. Try again.";
      case 429:
        return "Too many requests right now. Wait a moment and try again.";
      case 433:
        return "API key usage limit reached.";
      case 455:
        return "kie.ai is in maintenance. Try again shortly.";
      case 501:
        return "Generation failed — try rephrasing your prompt.";
      case 505:
        return "This feature is currently disabled.";
      default:
        return "Something went wrong. Please try again.";
    }
  }
}
