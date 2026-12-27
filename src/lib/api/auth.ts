import { request } from "./client";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type CurrentUser = Schemas["CurrentUser"];
export type OtpChallenge = Schemas["OtpChallenge"];

export const getCurrentUser = () => request<CurrentUser>("GET", "me/");

export const login = (body: Schemas["LoginRequest"]) =>
  request<CurrentUser>("POST", "auth/login/", body);

export const logout = () => request("POST", "auth/logout/");

export const resendCode = () =>
  request<OtpChallenge>("POST", "auth/otp/resend/");

export const startRegistration = (body: Schemas["RegisterRequest"]) =>
  request<OtpChallenge>("POST", "auth/register/", body);

export const verifyRegistration = (code: string) =>
  request<Schemas["OtpVerified"]>("POST", "auth/register/verify/", { code });

export const completeRegistration = (body: Schemas["SetPasswordRequest"]) =>
  request<CurrentUser>("POST", "auth/register/password/", body);

export const startPasswordReset = (email: string) =>
  request<OtpChallenge>("POST", "auth/password-reset/", { email });

export const verifyPasswordReset = (code: string) =>
  request<Schemas["OtpVerified"]>("POST", "auth/password-reset/verify/", {
    code,
  });

export const completePasswordReset = (body: Schemas["SetPasswordRequest"]) =>
  request("POST", "auth/password-reset/confirm/", body);
