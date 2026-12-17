import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  Search,
  Send,
} from 'lucide-react';
import {
  ELC_REGISTER_URL,
  getActiveAppsScriptUrl,
  isConfiguredDeployUrl,
  REFERENCE_ID_EXAMPLE,
  REFERENCE_ID_REGEX,
} from '../config/appsScript';
import {
  checkReferenceIdUnique,
  lookupSchoolByUdise,
  submitElcRecord,
} from '../services/elcApi';
import type { ElcFormationOption, SchoolRecord, SheetName } from '../types/elc';

interface ElcFormWorkspaceProps {
  resetSignal: number;
  onOpenSetup: () => void;
}

export function ElcFormWorkspace({ resetSignal, onOpenSetup }: ElcFormWorkspaceProps) {
  const [udiseInput, setUdiseInput] = useState('');
  const [lookupStatus, setLookupStatus] = useState<
    'idle' | 'loading' | 'found' | 'not_found' | 'error'
  >('idle');
  const [lookupError, setLookupError] = useState('');

  const [fetchedSchool, setFetchedSchool] = useState<SchoolRecord | null>(null);
  const [matchedSheet, setMatchedSheet] = useState<SheetName | null>(null);
  const [matchedRowNumber, setMatchedRowNumber] = useState<number | null>(null);

  const [elcFormed, setElcFormed] = useState<ElcFormationOption>('');
  const [referenceId, setReferenceId] = useState('');

  const [submitStatus, setSubmitStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>(
    'idle'
  );
  const [submitMessage, setSubmitMessage] = useState('');

  const [refUniqueStatus, setRefUniqueStatus] = useState<
    'idle' | 'checking' | 'unique' | 'duplicate'
  >('idle');
  const [refDuplicateMessage, setRefDuplicateMessage] = useState('');

  const debounceRef = useRef<number | null>(null);
  const refCheckDebounceRef = useRef<number | null>(null);
  const lastQueriedUdiseRef = useRef<string>('');
  const lastCheckedRefRef = useRef<string>('');

  const activeDeployUrl = getActiveAppsScriptUrl();
  const isDeployConfigured = isConfiguredDeployUrl(activeDeployUrl);

  useEffect(() => {
    if (resetSignal === 0) return;
    setUdiseInput('');
    setLookupStatus('idle');
    setLookupError('');
    setFetchedSchool(null);
    setMatchedSheet(null);
    setMatchedRowNumber(null);
    setElcFormed('');
    setReferenceId('');
    setSubmitStatus('idle');
    setSubmitMessage('');
    setRefUniqueStatus('idle');
    setRefDuplicateMessage('');
    lastQueriedUdiseRef.current = '';
    lastCheckedRefRef.current = '';
  }, [resetSignal]);

  const executeLookup = async (rawCode: string) => {
    const code = rawCode.trim();
    if (!code) {
      setLookupStatus('idle');
      setLookupError('');
      setFetchedSchool(null);
      setMatchedSheet(null);
      setMatchedRowNumber(null);
      return;
    }

    lastQueriedUdiseRef.current = code;
    setLookupStatus('loading');
    setLookupError('');
    setSubmitStatus('idle');
    setSubmitMessage('');

    try {
      const result = await lookupSchoolByUdise(code);
      if (lastQueriedUdiseRef.current !== code) return;

      if (!result.found || !result.school || !result.sheetName) {
        setLookupStatus('not_found');
        setLookupError(
          result.message ||
            `UDISE Code "${code}" was not found in Govt_School or Private_School.`
        );
        setFetchedSchool(null);
        setMatchedSheet(null);
        setMatchedRowNumber(null);
        setElcFormed('');
        setReferenceId('');
        return;
      }

      setFetchedSchool(result.school);
      setMatchedSheet(result.sheetName);
      setMatchedRowNumber(result.rowNumber ?? null);
      setLookupStatus('found');

      const existingElc = result.school.elcFormed.trim();
      if (existingElc === 'Yes' || existingElc === 'No') {
        setElcFormed(existingElc);
      } else {
        setElcFormed('');
      }
      setReferenceId(result.school.referenceId.trim().toUpperCase());
    } catch (err) {
      if (lastQueriedUdiseRef.current !== code) return;
      setLookupStatus('error');
      setLookupError(err instanceof Error ? err.message : 'Unable to fetch school record.');
      setFetchedSchool(null);
      setMatchedSheet(null);
      setMatchedRowNumber(null);
    }
  };

  useEffect(() => {
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }

    const trimmed = udiseInput.trim();
    if (!trimmed) {
      setLookupStatus('idle');
      setLookupError('');
      setFetchedSchool(null);
      setMatchedSheet(null);
      setMatchedRowNumber(null);
      setElcFormed('');
      setReferenceId('');
      setSubmitStatus('idle');
      setSubmitMessage('');
      lastQueriedUdiseRef.current = '';
      return;
    }

    if (!isDeployConfigured) {
      return;
    }

    if (trimmed.length >= 9 && trimmed !== lastQueriedUdiseRef.current) {
      debounceRef.current = window.setTimeout(() => {
        void executeLookup(trimmed);
      }, 500);
    }

    return () => {
      if (debounceRef.current) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, [udiseInput, isDeployConfigured]);

  const handleManualLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }
    void executeLookup(udiseInput);
  };

  const normalizedRefId = referenceId.trim().toUpperCase();
  const isRefIdValid = REFERENCE_ID_REGEX.test(normalizedRefId);

  // Check Reference ID uniqueness across Govt_School and Private_School whenever format is valid
  useEffect(() => {
    if (refCheckDebounceRef.current) {
      window.clearTimeout(refCheckDebounceRef.current);
    }

    if (!fetchedSchool || elcFormed !== 'Yes' || !isRefIdValid || !isDeployConfigured) {
      setRefUniqueStatus('idle');
      setRefDuplicateMessage('');
      lastCheckedRefRef.current = '';
      return;
    }

    const checkKey = `${fetchedSchool.udiseCode}:${normalizedRefId}`;
    setRefUniqueStatus('checking');
    setRefDuplicateMessage('');
    lastCheckedRefRef.current = checkKey;

    refCheckDebounceRef.current = window.setTimeout(async () => {
      try {
        const res = await checkReferenceIdUnique(normalizedRefId, fetchedSchool.udiseCode);
        if (lastCheckedRefRef.current !== checkKey) return;

        if (!res.ok) {
          // If an older Apps Script deployment doesn't support check_ref yet, let server doPost validate
          setRefUniqueStatus('idle');
          return;
        }

        if (res.isDuplicate) {
          setRefUniqueStatus('duplicate');
          setRefDuplicateMessage(
            res.message ||
              `Reference ID "${normalizedRefId}" is already assigned to another school.`
          );
        } else {
          setRefUniqueStatus('unique');
          setRefDuplicateMessage('');
        }
      } catch {
        if (lastCheckedRefRef.current !== checkKey) return;
        setRefUniqueStatus('idle');
      }
    }, 300);

    return () => {
      if (refCheckDebounceRef.current) {
        window.clearTimeout(refCheckDebounceRef.current);
      }
    };
  }, [fetchedSchool, elcFormed, normalizedRefId, isRefIdValid, isDeployConfigured]);

  const canSubmit =
    lookupStatus === 'found' &&
    fetchedSchool !== null &&
    matchedSheet !== null &&
    elcFormed === 'Yes' &&
    isRefIdValid &&
    refUniqueStatus !== 'checking' &&
    refUniqueStatus !== 'duplicate' &&
    submitStatus !== 'submitting';

  const handleElcChange = (value: ElcFormationOption) => {
    setElcFormed(value);
    setSubmitStatus('idle');
    setSubmitMessage('');
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !fetchedSchool || !matchedSheet) return;

    setSubmitStatus('submitting');
    setSubmitMessage('');

    try {
      const response = await submitElcRecord({
        udiseCode: fetchedSchool.udiseCode,
        elcFormed: 'Yes',
        referenceId: normalizedRefId,
      });

      const savedSheet = response.sheetName ?? matchedSheet;
      const savedRow = response.rowNumber ?? matchedRowNumber ?? 0;

      setFetchedSchool((prev) =>
        prev
          ? {
              ...prev,
              elcFormed: 'Yes',
              referenceId: normalizedRefId,
            }
          : null
      );

      setSubmitStatus('success');
      setSubmitMessage(
        response.message ||
          `Saved to ${savedSheet}${savedRow ? ` (Row ${savedRow})` : ''} for UDISE ${fetchedSchool.udiseCode}.`
      );
    } catch (err) {
      setSubmitStatus('error');
      setSubmitMessage(err instanceof Error ? err.message : 'Failed to save record.');
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
      <div className="mb-5 sm:mb-8">
        <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
          Electoral Literacy Club (ELC) Verification
        </h1>
        <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
          Enter your school UDISE Code to fetch verified details from{' '}
          <span className="font-mono text-slate-800">Govt_School</span> or{' '}
          <span className="font-mono text-slate-800">Private_School</span>, then fill your ELC
          status and Reference ID.
        </p>
      </div>

      {!isDeployConfigured && (
        <div className="mb-5 bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                Google Apps Script Web App URL required
              </p>
              <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">
                Deploy <span className="font-mono">code.js</span> in Google Sheets and paste the
                Web App URL in <span className="font-mono">src/config/appsScript.ts</span>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenSetup}
            className="min-h-[44px] px-4 py-2 text-xs font-medium text-amber-950 bg-white border border-amber-300 rounded-xl hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
          >
            Configure Apps Script
          </button>
        </div>
      )}

      {/* Responsive Card Grid: Vertical Card Stack on Mobile, 2-Column Card Layout on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Column on Desktop / Top Cards on Mobile: Card 1 (Lookup) + Card 2 (Auto-Fetched School Card) */}
        <div className="lg:col-span-5 space-y-4 sm:space-y-6 min-w-0">
          {/* Card 1: UDISE Lookup (Royal Blue) */}
          <section
            aria-labelledby="card-udise-heading"
            className="bg-gradient-to-br from-blue-50/90 via-white to-sky-50/60 border border-blue-200 rounded-2xl overflow-hidden"
          >
            <div className="bg-blue-700 text-white px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
              <label
                id="card-udise-heading"
                htmlFor="udise-code-input"
                className="text-sm font-semibold tracking-tight"
              >
                01. UDISE_Code
              </label>
              {lookupStatus === 'loading' && (
                <span className="text-xs text-blue-100 font-medium">Searching...</span>
              )}
            </div>

            <form onSubmit={handleManualLookupSubmit} className="p-4 sm:p-6 space-y-3.5">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="udise-code-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={udiseInput}
                  onChange={(e) => setUdiseInput(e.target.value.replace(/\s+/g, ''))}
                  placeholder="Enter UDISE Code (e.g. 9050315822)"
                  className="w-full h-12 px-3.5 font-mono tabular-nums text-sm text-slate-900 bg-white border border-blue-200 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
                <button
                  type="submit"
                  disabled={!udiseInput.trim() || lookupStatus === 'loading'}
                  className="inline-flex items-center justify-center gap-2 h-12 px-5 text-sm font-semibold text-white bg-blue-700 rounded-xl hover:bg-blue-800 active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  {lookupStatus === 'loading' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Fetching...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" aria-hidden="true" />
                      <span>Fetch Details</span>
                    </>
                  )}
                </button>
              </div>

              {(lookupStatus === 'not_found' || lookupStatus === 'error') && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{lookupError}</span>
                </div>
              )}
            </form>
          </section>

          {/* Card 2: Auto-Fetched School Identity Card (Teal / Emerald) */}
          <section
            aria-labelledby="card-school-heading"
            className="bg-gradient-to-br from-teal-50/80 via-white to-emerald-50/60 border border-teal-200 rounded-2xl overflow-hidden"
          >
            <div className="bg-teal-700 text-white px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 id="card-school-heading" className="text-sm font-semibold tracking-tight">
                  School Details
                </h2>
                <Lock className="w-3.5 h-3.5 text-teal-100" aria-hidden="true" />
              </div>

              {fetchedSchool && matchedSheet ? (
                <div className="flex items-center gap-1.5 text-xs text-teal-50 font-mono tabular-nums">
                  <span className="font-semibold text-white">{matchedSheet}</span>
                  <span aria-hidden="true">·</span>
                  <span>S.No {fetchedSchool.sNo || '-'}</span>
                  {matchedRowNumber && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Row {matchedRowNumber}</span>
                    </>
                  )}
                </div>
              ) : (
                <span className="text-xs text-teal-100">Read-only · Auto-fetched</span>
              )}
            </div>

            <div className="p-4 sm:p-6">
              {fetchedSchool ? (
                <dl className="space-y-3">
                  <div className="p-3.5 bg-white/90 border border-teal-100 rounded-xl">
                    <dt className="text-xs font-medium text-teal-800">School_Name</dt>
                    <dd className="mt-1 text-sm sm:text-base font-semibold text-slate-900 break-words">
                      {fetchedSchool.schoolName}
                    </dd>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 bg-white/90 border border-teal-100 rounded-xl">
                      <dt className="text-xs font-medium text-teal-800">HoS_Name</dt>
                      <dd className="mt-1 text-sm font-medium text-slate-900 break-words">
                        {fetchedSchool.hosName}
                      </dd>
                    </div>
                    <div className="p-3.5 bg-white/90 border border-teal-100 rounded-xl">
                      <dt className="text-xs font-medium text-teal-800">HoS_Mobile</dt>
                      <dd className="mt-1 font-mono tabular-nums text-sm font-medium text-slate-900">
                        {fetchedSchool.hosMobile}
                      </dd>
                    </div>
                  </div>
                </dl>
              ) : (
                <div className="space-y-3">
                  <div className="p-3.5 bg-white/80 border border-teal-100 rounded-xl">
                    <div className="text-xs font-medium text-teal-800">School_Name</div>
                    <div className="mt-0.5 text-sm text-slate-400">
                      Auto-fetched after UDISE lookup
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 bg-white/80 border border-teal-100 rounded-xl">
                      <div className="text-xs font-medium text-teal-800">HoS_Name</div>
                      <div className="mt-0.5 text-sm text-slate-400">—</div>
                    </div>
                    <div className="p-3.5 bg-white/80 border border-teal-100 rounded-xl">
                      <div className="text-xs font-medium text-teal-800">HoS_Mobile</div>
                      <div className="mt-0.5 font-mono text-sm text-slate-400">—</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column on Desktop / Card 3 on Mobile: Editable Last Two Columns (Indigo) */}
        <section
          aria-labelledby="card-elc-heading"
          className="lg:col-span-7 bg-gradient-to-br from-indigo-50/80 via-white to-violet-50/50 border border-indigo-200 rounded-2xl overflow-hidden min-w-0"
        >
          <div className="bg-indigo-700 text-white px-4 sm:px-6 py-3.5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="card-elc-heading" className="text-sm font-semibold tracking-tight">
              02. ELC Status &amp; Reference ID
            </h2>
            <span className="text-xs text-indigo-100">Only last two columns are editable</span>
          </div>

          <form onSubmit={handleFinalSubmit} className="p-4 sm:p-6 space-y-5">
            <div>
              <label
                htmlFor="elc-formed-select"
                className="block text-sm font-medium text-slate-800 mb-2"
              >
                ELC का गठन किया या नहीं <span className="text-red-600">*</span>
              </label>
              <select
                id="elc-formed-select"
                value={elcFormed}
                disabled={!fetchedSchool}
                onChange={(e) => handleElcChange(e.target.value as ElcFormationOption)}
                className="w-full h-12 px-3.5 text-sm text-slate-900 bg-white border border-indigo-200 rounded-xl disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
              >
                <option value="">-- Select Option (Yes / No) --</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>
            </div>

            {fetchedSchool && elcFormed === 'No' && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3.5">
                <div className="flex items-start gap-2.5">
                  <AlertCircle
                    className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="text-xs text-amber-950 space-y-1 leading-relaxed">
                    <p className="font-semibold">ELC Registration Required Before Submission</p>
                    <p className="text-amber-900">
                      Open the official Election Commission of India ELC portal below to register
                      first. Submission activates only when &ldquo;Yes&rdquo; is selected.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <code className="text-xs font-mono text-amber-950 break-all">
                    {ELC_REGISTER_URL}
                  </code>
                  <a
                    href={ELC_REGISTER_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-xs font-semibold text-white bg-amber-700 rounded-xl hover:bg-amber-800 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
                  >
                    <span>Open ELC Portal</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            )}

            {fetchedSchool && elcFormed === 'Yes' && (
              <div className="space-y-2.5">
                <label
                  htmlFor="reference-id-input"
                  className="block text-sm font-medium text-slate-800"
                >
                  यदि किया है तो Reference ID <span className="text-red-600">*</span>
                </label>
                <input
                  id="reference-id-input"
                  type="text"
                  required
                  maxLength={17}
                  autoComplete="off"
                  value={referenceId}
                  onChange={(e) => {
                    setReferenceId(e.target.value.toUpperCase().replace(/\s+/g, ''));
                    setSubmitStatus('idle');
                    setSubmitMessage('');
                  }}
                  placeholder={`e.g. ${REFERENCE_ID_EXAMPLE}`}
                  className={`w-full h-12 px-3.5 font-mono tabular-nums text-sm bg-white border rounded-xl focus:outline-none focus:ring-2 ${
                    normalizedRefId.length === 0
                      ? 'border-indigo-200 text-slate-900 focus:ring-indigo-600 focus:border-indigo-600'
                      : refUniqueStatus === 'duplicate' || !isRefIdValid
                      ? 'border-red-400 text-slate-900 focus:ring-red-600 focus:border-red-600'
                      : 'border-green-500 text-slate-900 focus:ring-green-600 focus:border-green-600'
                  }`}
                />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span className="text-slate-500">
                    Format:{' '}
                    <span className="font-mono font-medium text-slate-700">
                      {REFERENCE_ID_EXAMPLE}
                    </span>
                  </span>

                  {normalizedRefId.length > 0 &&
                    (!isRefIdValid ? (
                      <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Must match {REFERENCE_ID_EXAMPLE}</span>
                      </span>
                    ) : refUniqueStatus === 'checking' ? (
                      <span className="inline-flex items-center gap-1 text-indigo-700 font-medium">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        <span>Checking uniqueness...</span>
                      </span>
                    ) : refUniqueStatus === 'duplicate' ? (
                      <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Duplicate Reference ID</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-green-700 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {refUniqueStatus === 'unique' ? 'Valid & unique ID' : 'Valid format'}
                        </span>
                      </span>
                    ))}
                </div>

                {refUniqueStatus === 'duplicate' && refDuplicateMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 leading-relaxed"
                  >
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{refDuplicateMessage}</span>
                  </div>
                )}
              </div>
            )}

            {submitStatus === 'success' && (
              <div
                role="status"
                className="flex items-start gap-2.5 p-3.5 bg-green-50 border border-green-200 rounded-xl text-xs text-green-900 leading-relaxed"
              >
                <CheckCircle2
                  className="w-4 h-4 text-green-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{submitMessage}</span>
              </div>
            )}

            {submitStatus === 'error' && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800 leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{submitMessage}</span>
              </div>
            )}

            <div className="pt-3 border-t border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              <p className="text-xs text-slate-600">
                {matchedSheet ? (
                  <>
                    Target sheet:{' '}
                    <span className="font-mono font-semibold text-indigo-800">{matchedSheet}</span>
                  </>
                ) : (
                  'Fetch a school record to enable saving'
                )}
              </p>

              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-12 px-6 text-sm font-semibold text-white bg-indigo-700 rounded-xl hover:bg-indigo-800 active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
              >
                {submitStatus === 'submitting' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Saving to Sheet...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>Submit ELC Details</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
