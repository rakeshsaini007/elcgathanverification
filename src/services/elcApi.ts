import {
  getActiveAppsScriptUrl,
  isConfiguredDeployUrl,
  REFERENCE_ID_REGEX,
} from '../config/appsScript';
import type { CheckRefResponse, LookupResponse, PingResponse, SubmitResponse } from '../types/elc';

function assertDeployUrl(): string {
  const url = getActiveAppsScriptUrl();
  if (!isConfiguredDeployUrl(url)) {
    throw new Error(
      'Google Apps Script Web App URL is not configured. Paste your deployed ".../exec" URL in src/config/appsScript.ts or in the Apps Script Setup tab.'
    );
  }
  return url;
}

export async function pingAppsScript(customUrl?: string): Promise<PingResponse> {
  const baseUrl = customUrl ? customUrl.trim() : assertDeployUrl();
  if (!isConfiguredDeployUrl(baseUrl)) {
    throw new Error('Please enter a valid https://script.google.com/.../exec Web App URL.');
  }

  const endpoint = new URL(baseUrl);
  endpoint.searchParams.set('action', 'ping');

  const response = await fetch(endpoint.toString(), {
    method: 'GET',
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`Apps Script returned HTTP ${response.status}`);
  }

  const data = (await response.json()) as PingResponse;
  return data;
}

export async function lookupSchoolByUdise(udiseCode: string): Promise<LookupResponse> {
  const baseUrl = assertDeployUrl();
  const trimmedUdise = udiseCode.trim();

  if (!trimmedUdise) {
    throw new Error('Please enter a UDISE Code.');
  }

  const endpoint = new URL(baseUrl);
  endpoint.searchParams.set('action', 'lookup');
  endpoint.searchParams.set('udise', trimmedUdise);

  const response = await fetch(endpoint.toString(), {
    method: 'GET',
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`Lookup failed with HTTP ${response.status}`);
  }

  const data = (await response.json()) as LookupResponse;
  if (!data.ok && data.error) {
    throw new Error(data.error);
  }
  return data;
}

export async function checkReferenceIdUnique(
  referenceId: string,
  currentUdiseCode?: string
): Promise<CheckRefResponse> {
  const baseUrl = assertDeployUrl();
  const normalizedRef = referenceId.trim().toUpperCase();

  const endpoint = new URL(baseUrl);
  endpoint.searchParams.set('action', 'check_ref');
  endpoint.searchParams.set('ref', normalizedRef);
  if (currentUdiseCode && currentUdiseCode.trim()) {
    endpoint.searchParams.set('udise', currentUdiseCode.trim());
  }

  const response = await fetch(endpoint.toString(), {
    method: 'GET',
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`Reference ID check failed with HTTP ${response.status}`);
  }

  const data = (await response.json()) as CheckRefResponse;
  return data;
}

export async function submitElcRecord(params: {
  udiseCode: string;
  elcFormed: 'Yes';
  referenceId: string;
}): Promise<SubmitResponse> {
  const baseUrl = assertDeployUrl();
  const normalizedRefId = params.referenceId.trim().toUpperCase();

  if (!REFERENCE_ID_REGEX.test(normalizedRefId)) {
    throw new Error('Reference ID must match the exact format S24D20A034E174288.');
  }

  // Send as text/plain so Google Apps Script receives JSON without CORS preflight OPTIONS
  const response = await fetch(baseUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify({
      udiseCode: params.udiseCode.trim(),
      elcFormed: params.elcFormed,
      referenceId: normalizedRefId,
    }),
  });

  if (!response.ok) {
    throw new Error(`Submission failed with HTTP ${response.status}`);
  }

  const data = (await response.json()) as SubmitResponse;
  if (!data.ok) {
    throw new Error(data.error || 'Failed to save data to Google Sheets.');
  }
  return data;
}
