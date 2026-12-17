import { useState } from 'react';
import { Check, CheckCircle2, Copy, Download, AlertCircle, Loader2 } from 'lucide-react';
import codeJsRaw from '../../code.js?raw';
import {
  APPS_SCRIPT_DEPLOY_URL,
  getActiveAppsScriptUrl,
  isConfiguredDeployUrl,
  saveAppsScriptUrlOverride,
} from '../config/appsScript';
import { pingAppsScript } from '../services/elcApi';

export function AppsScriptGuide() {
  const [copied, setCopied] = useState(false);
  const [testUrl, setTestUrl] = useState(() => {
    const active = getActiveAppsScriptUrl();
    return isConfiguredDeployUrl(active) ? active : '';
  });
  const [pingState, setPingState] = useState<'idle' | 'testing' | 'ok' | 'error'>('idle');
  const [pingMessage, setPingMessage] = useState('');

  const codeInFileConfigured = isConfiguredDeployUrl(APPS_SCRIPT_DEPLOY_URL);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeJsRaw);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([codeJsRaw], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'code.js';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleTestAndSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setPingState('testing');
    setPingMessage('');

    try {
      const result = await pingAppsScript(testUrl);
      if (!result.ok) {
        setPingState('error');
        setPingMessage(result.error || 'Apps Script responded with an error.');
        return;
      }

      saveAppsScriptUrlOverride(testUrl);
      const sheetsText =
        result.availableSheets && result.availableSheets.length > 0
          ? `Detected sheets: ${result.availableSheets.join(', ')}.`
          : 'Web App reachable.';
      setPingState('ok');
      setPingMessage(`${result.message || 'Connected!'} ${sheetsText}`);
    } catch (err) {
      setPingState('error');
      setPingMessage(
        err instanceof Error
          ? err.message
          : 'Failed to reach Google Apps Script URL. Verify deployment access is set to "Anyone".'
      );
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
      <div>
        <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Google Apps Script Backend (code.js)
        </h1>
        <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-slate-600 max-w-3xl leading-relaxed">
          Copy the <span className="font-mono text-slate-800">code.js</span> script below into your
          Google Spreadsheet&rsquo;s Apps Script editor, deploy it as a Web App, and paste the
          generated <span className="font-mono text-slate-800">/exec</span> URL into{' '}
          <span className="font-mono text-slate-800">src/config/appsScript.ts</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        <div className="lg:col-span-5 space-y-4 sm:space-y-6 min-w-0">
          <div className="bg-gradient-to-br from-blue-50/80 via-white to-sky-50/50 border border-blue-200 rounded-2xl overflow-hidden">
            <div className="bg-blue-700 text-white px-4 sm:px-6 py-3.5">
              <h2 className="text-sm font-semibold">01. Deployment Checklist</h2>
            </div>
            <ol className="p-4 sm:p-6 space-y-3 text-xs text-slate-700 list-decimal list-inside leading-relaxed">
              <li>
                Open your Google Spreadsheet containing the{' '}
                <span className="font-mono font-medium text-slate-900">Govt_School</span> and{' '}
                <span className="font-mono font-medium text-slate-900">Private_School</span>{' '}
                sheets.
              </li>
              <li>
                Click <span className="font-medium text-slate-900">Extensions &rarr; Apps Script</span>.
              </li>
              <li>
                Replace the contents of <span className="font-mono">Code.gs</span> with the{' '}
                <span className="font-mono">code.js</span> script on the right and save.
              </li>
              <li>
                Click <span className="font-medium text-slate-900">Deploy &rarr; New deployment</span>{' '}
                and choose <span className="font-medium text-slate-900">Web app</span>.
              </li>
              <li>
                Set <span className="font-medium text-slate-900">Execute as: Me</span> and{' '}
                <span className="font-medium text-slate-900">Who has access: Anyone</span>, then
                click <span className="font-medium text-slate-900">Deploy</span>.
              </li>
              <li>
                Paste the copied <span className="font-mono">https://script.google.com/.../exec</span>{' '}
                URL into <span className="font-mono text-slate-900">APPS_SCRIPT_DEPLOY_URL</span> inside{' '}
                <span className="font-mono text-slate-900">src/config/appsScript.ts</span>.
              </li>
            </ol>
          </div>

          <div className="bg-gradient-to-br from-teal-50/80 via-white to-emerald-50/50 border border-teal-200 rounded-2xl overflow-hidden">
            <div className="bg-teal-700 text-white px-4 sm:px-6 py-3.5 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">
                02. Test &amp; Verify Deploy URL
              </h2>
              <span className="text-xs text-teal-100">
                {codeInFileConfigured ? 'Configured in code' : 'Using manual/test URL'}
              </span>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              <form onSubmit={handleTestAndSaveUrl} className="space-y-3">
                <div>
                  <label
                    htmlFor="deploy-url-test"
                    className="block text-xs font-medium text-teal-900 mb-1.5"
                  >
                    Google Apps Script Web App URL
                  </label>
                  <input
                    id="deploy-url-test"
                    type="url"
                    value={testUrl}
                    onChange={(e) => setTestUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="w-full h-12 px-3.5 font-mono text-xs text-slate-900 bg-white border border-teal-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!testUrl.trim() || pingState === 'testing'}
                  className="w-full inline-flex items-center justify-center gap-2 h-12 px-4 text-xs font-semibold text-white bg-teal-700 rounded-xl hover:bg-teal-800 active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  {pingState === 'testing' ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Testing Connection...</span>
                    </>
                  ) : (
                    <span>Test &amp; Save for This Browser</span>
                  )}
                </button>
              </form>

              {pingState === 'ok' && (
                <div
                  role="status"
                  className="flex items-start gap-2 p-3 bg-green-50 border border-green-200 rounded-xl text-xs text-green-900"
                >
                  <CheckCircle2 className="w-4 h-4 text-green-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{pingMessage}</span>
                </div>
              )}

              {pingState === 'error' && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800"
                >
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{pingMessage}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-indigo-200 rounded-2xl overflow-hidden min-w-0">
          <div className="px-4 sm:px-5 py-3.5 border-b border-indigo-800 flex items-center justify-between gap-4 bg-indigo-700 text-white">
            <span className="font-mono text-xs font-semibold">code.js</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download</span>
              </button>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy code.js</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <pre className="p-5 overflow-x-auto max-h-[620px] text-xs leading-relaxed font-mono text-slate-800 bg-white">
            <code>{codeJsRaw}</code>
          </pre>
        </div>
      </div>
    </main>
  );
}
