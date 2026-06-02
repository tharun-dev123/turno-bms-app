/**
 * Client for the Turno SMS OTP service (`/otp/v2` controller).
 *
 * Talks directly to OTP_BASE_URL — separate from the mocked apiClient and from
 * the battery-backend client. The contract mirrors the backend exactly:
 *   POST /otp/v2/initiate  { mobile, name? }  -> ResponseDTO<Void>
 *   POST /otp/v2/verify    { mobile, otpCode } -> ResponseDTO<Void>
 *
 * Both wrap a ResponseDTO: { payload?, statusCode?, status, message }.
 * Cooldown maps to HTTP 429 statusCode "312", resend-limit to "313".
 */

import { OTP_BASE_URL } from '@/config/api';

type ResponseDTO = {
  payload?: unknown;
  statusCode?: string;
  status?: string;
  message?: string;
};

export type OtpErrorKind = 'cooldown' | 'resend_limit' | 'invalid' | 'network' | 'unknown';

export class OtpError extends Error {
  kind: OtpErrorKind;
  statusCode?: string;
  httpStatus?: number;
  constructor(message: string, kind: OtpErrorKind, opts?: { statusCode?: string; httpStatus?: number }) {
    super(message);
    this.name = 'OtpError';
    this.kind = kind;
    this.statusCode = opts?.statusCode;
    this.httpStatus = opts?.httpStatus;
  }
}

async function postOtp(path: string, body: Record<string, unknown>): Promise<ResponseDTO> {
  const url = `${OTP_BASE_URL}${path}`;
  console.log(`[API] → POST ${url}`, body);

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    console.log(`[API] ← POST ${url} (network error)`);
    throw new OtpError('Network error. Check your connection and try again.', 'network');
  }

  let data: ResponseDTO = {};
  try {
    data = (await res.json()) as ResponseDTO;
  } catch {
    // Some error responses may not be JSON — fall through to status handling.
  }
  console.log(`[API] ← POST ${url} ${res.status}`, data);

  if (res.ok) return data;

  const message = data.message || 'Something went wrong. Please try again.';
  if (res.status === 429 && data.statusCode === '312') {
    throw new OtpError(message, 'cooldown', { statusCode: data.statusCode, httpStatus: res.status });
  }
  if (res.status === 429 && data.statusCode === '313') {
    throw new OtpError(message, 'resend_limit', { statusCode: data.statusCode, httpStatus: res.status });
  }
  throw new OtpError(message, res.status === 400 ? 'invalid' : 'unknown', {
    statusCode: data.statusCode,
    httpStatus: res.status,
  });
}

/** Sends an OTP to the given mobile (e.g. "+919876543210"). */
export async function initiateOtp(mobile: string, name?: string): Promise<void> {
  await postOtp('/otp/v2/initiate', { mobile, name });
}

/** Verifies the OTP. Throws OtpError (kind "invalid") on a wrong/expired code. */
export async function verifyOtp(mobile: string, otpCode: string): Promise<void> {
  await postOtp('/otp/v2/verify', { mobile, otpCode });
}
