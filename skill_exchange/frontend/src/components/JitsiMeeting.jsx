import React, { useEffect, useRef, useState } from 'react';
import LoadingSpinner from './LoadingSpinner';

const scriptPromises = new Map();

function loadJitsiScript(domain) {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window is unavailable.'));
  }

  if (window.JitsiMeetExternalAPI) {
    return Promise.resolve(window.JitsiMeetExternalAPI);
  }

  const normalizedDomain = (domain || 'meet.jit.si').trim();
  const scriptSrc = `https://${normalizedDomain}/external_api.js`;

  if (scriptPromises.has(normalizedDomain)) {
    return scriptPromises.get(normalizedDomain);
  }

  const promise = new Promise((resolve, reject) => {
    const existingScript = document.getElementById('jitsi-external-api-script');
    if (existingScript) {
      if (existingScript.src === scriptSrc && window.JitsiMeetExternalAPI) {
        resolve(window.JitsiMeetExternalAPI);
        return;
      }
      // Remove stale or mismatched script tag before retrying/loading cleanly
      existingScript.remove();
    }

    const script = document.createElement('script');
    script.id = 'jitsi-external-api-script';
    script.src = scriptSrc;
    script.async = true;

    script.onload = () => {
      if (window.JitsiMeetExternalAPI) {
        resolve(window.JitsiMeetExternalAPI);
      } else {
        scriptPromises.delete(normalizedDomain);
        script.remove();
        reject(new Error(`Jitsi External API loaded from ${normalizedDomain} without JitsiMeetExternalAPI.`));
      }
    };

    script.onerror = () => {
      scriptPromises.delete(normalizedDomain);
      script.remove();
      reject(new Error(`Failed to load Jitsi API script from https://${normalizedDomain}`));
    };

    document.body.appendChild(script);
  });

  scriptPromises.set(normalizedDomain, promise);
  return promise;
}

export default function JitsiMeeting({
  domain = 'meet.jit.si',
  roomName,
  meetingUrl = '',
  displayName = 'Member',
  userEmail = '',
  avatarUrl = '',
  onLeave,
  onError,
  onConnectionStateChange,
}) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);

  const onLeaveRef = useRef(onLeave);
  const onErrorRef = useRef(onError);
  const onStateChangeRef = useRef(onConnectionStateChange);
  const userPropsRef = useRef({ displayName, userEmail, avatarUrl });

  const [loading, setLoading] = useState(true);
  const [connectionState, setConnectionState] = useState('connecting'); // 'connecting' | 'ready' | 'joined' | 'error'
  const [permissionError, setPermissionError] = useState(null);
  const [connectionError, setConnectionError] = useState(null);
  const [authNotice, setAuthNotice] = useState(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const effectiveMeetingUrl =
    meetingUrl || (roomName ? `https://${domain}/${roomName}` : '');

  useEffect(() => {
    onLeaveRef.current = onLeave;
    onErrorRef.current = onError;
    onStateChangeRef.current = onConnectionStateChange;
  }, [onLeave, onError, onConnectionStateChange]);

  useEffect(() => {
    userPropsRef.current = { displayName, userEmail, avatarUrl };
  }, [displayName, userEmail, avatarUrl]);

  useEffect(() => {
    if (!apiRef.current || connectionState !== 'joined') return;
    try {
      if (displayName) {
        apiRef.current.executeCommand('displayName', displayName);
      }
      if (avatarUrl) {
        apiRef.current.executeCommand('avatarUrl', avatarUrl);
      }
    } catch {
      // Ignore runtime sync errors if iframe has already closed
    }
  }, [displayName, avatarUrl, connectionState]);

  useEffect(() => {
    let isMounted = true;
    let loadWatchdogId = null;

    const updateState = (nextState) => {
      if (!isMounted) return;
      setConnectionState(nextState);
      onStateChangeRef.current?.(nextState);
    };

    const clearWatchdog = () => {
      if (loadWatchdogId) {
        clearTimeout(loadWatchdogId);
        loadWatchdogId = null;
      }
    };

    async function initJitsi() {
      if (!roomName) {
        setLoading(false);
        setConnectionError('No valid meeting room identifier was provided for this session.');
        updateState('error');
        return;
      }

      setLoading(true);
      setPermissionError(null);
      setConnectionError(null);
      setAuthNotice(null);
      updateState('connecting');

      try {
        const ExternalAPI = await loadJitsiScript(domain);
        if (!isMounted || !containerRef.current) return;

        // Guarantee strictly one active Jitsi iframe per room mount
        if (apiRef.current) {
          try {
            apiRef.current.dispose();
          } catch {
            // Ignore disposal errors
          }
          apiRef.current = null;
        }
        containerRef.current.innerHTML = '';

        const { displayName: initialName, userEmail: initialEmail, avatarUrl: initialAvatar } =
          userPropsRef.current;

        const options = {
          roomName,
          width: '100%',
          height: '100%',
          parentNode: containerRef.current,
          userInfo: {
            displayName: initialName || 'Member',
            ...(initialEmail ? { email: initialEmail } : {}),
          },
          configOverwrite: {
            startWithAudioMuted: false,
            startWithVideoMuted: false,
            prejoinConfig: {
              enabled: true,
            },
            prejoinPageEnabled: true,
            disableDeepLinking: true,
            enableWelcomePage: false,
            enableClosePage: false,
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            DEFAULT_REMOTE_DISPLAY_NAME: 'Peer',
          },
          onload: () => {
            if (!isMounted) return;
            clearWatchdog();
            setLoading(false);
            setConnectionState((prev) => {
              const next = prev === 'joined' ? 'joined' : 'ready';
              onStateChangeRef.current?.(next);
              return next;
            });
          },
        };

        const api = new ExternalAPI(domain, options);
        apiRef.current = api;

        const iframe = typeof api.getIFrame === 'function' ? api.getIFrame() : null;
        if (iframe) {
          iframe.style.width = '100%';
          iframe.style.height = '100%';
          iframe.style.border = '0';
          iframe.addEventListener('load', () => {
            if (!isMounted) return;
            clearWatchdog();
            setLoading(false);
            setConnectionState((prev) => {
              const next = prev === 'joined' ? 'joined' : 'ready';
              onStateChangeRef.current?.(next);
              return next;
            });
          });
        }

        // Fail honestly if Jitsi fails to initialize within 18 seconds
        loadWatchdogId = setTimeout(() => {
          if (!isMounted) return;
          setLoading(false);
          setConnectionError(
            `The video frame from ${domain} took too long to respond. Check your network, ad-blocker, or open the meeting directly in a new tab.`
          );
          updateState('error');
        }, 18000);

        api.addEventListener('videoConferenceJoined', () => {
          if (!isMounted) return;
          clearWatchdog();
          setLoading(false);
          setConnectionError(null);
          setAuthNotice(null);
          updateState('joined');

          try {
            const latest = userPropsRef.current;
            if (latest.avatarUrl) {
              api.executeCommand('avatarUrl', latest.avatarUrl);
            }
          } catch {
            // Ignore optional avatar sync errors
          }
        });

        api.addEventListener('videoConferenceLeft', () => {
          clearWatchdog();
          onLeaveRef.current?.();
        });

        api.addEventListener('readyToClose', () => {
          clearWatchdog();
          onLeaveRef.current?.();
        });

        api.addEventListener('cameraError', (err) => {
          console.warn('Jitsi camera error:', err);
          if (isMounted) {
            setPermissionError(
              'Camera access was blocked or the camera is currently in use by another application.'
            );
          }
          onErrorRef.current?.(err);
        });

        api.addEventListener('micError', (err) => {
          console.warn('Jitsi microphone error:', err);
          if (isMounted) {
            setPermissionError(
              'Microphone access was blocked or the microphone is currently in use by another application.'
            );
          }
          onErrorRef.current?.(err);
        });

        const handleRuntimeFailure = (event) => {
          console.warn('Jitsi runtime error event:', event);
          if (!isMounted) return;
          clearWatchdog();
          setLoading(false);

          const rawCode = String(
            event?.error?.name || event?.error || event?.name || event?.message || ''
          ).toLowerCase();

          if (
            rawCode.includes('authentication') ||
            rawCode.includes('membersonly') ||
            rawCode.includes('members_only') ||
            rawCode.includes('moderator')
          ) {
            setAuthNotice(
              `${domain} requires a signed-in moderator to start this room. Click "Log-in" inside the Jitsi screen or open the room in a new tab to authenticate.`
            );
          } else if (rawCode) {
            setConnectionError(
              `Video service reported an error (${event?.error?.name || event?.name || 'connection error'}). You can retry or open the room directly in Jitsi.`
            );
            updateState('error');
          }

          onErrorRef.current?.(event);
        };

        api.addEventListener('errorOccurred', handleRuntimeFailure);
        api.addEventListener('conferenceFailed', handleRuntimeFailure);

        if (initialAvatar) {
          try {
            api.executeCommand('avatarUrl', initialAvatar);
          } catch {
            // Will retry cleanly after videoConferenceJoined
          }
        }
      } catch (err) {
        console.error('Failed to initialize Jitsi Meet:', err);
        clearWatchdog();
        if (isMounted) {
          setLoading(false);
          setConnectionError(
            err?.message ||
              `Unable to load the video calling service from ${domain}. Please check your internet connection and retry.`
          );
          updateState('error');
        }
        onErrorRef.current?.(err);
      }
    }

    initJitsi();

    return () => {
      isMounted = false;
      clearWatchdog();
      if (apiRef.current) {
        try {
          apiRef.current.dispose();
        } catch {
          // Ignore disposal errors on unmount
        }
        apiRef.current = null;
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, [domain, roomName, retryNonce]);

  const handleRetry = () => {
    setRetryNonce((prev) => prev + 1);
  };

  return (
    <div className="absolute inset-0 w-full h-full bg-gray-950 overflow-hidden">
      {/* Jitsi Meet full-bleed container */}
      <div
        id="jitsi-meet-container"
        ref={containerRef}
        className="absolute inset-0 w-full h-full [&>iframe]:!w-full [&>iframe]:!h-full [&>iframe]:!border-0"
      />

      {/* Loading overlay while Jitsi script and iframe initialize */}
      {loading && !connectionError && (
        <div className="absolute inset-0 z-30 bg-gray-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
          <LoadingSpinner message="Connecting to video room..." size="lg" />
          <p className="text-xs text-gray-400 mt-1 max-w-sm">
            Loading camera preview and Jitsi Meet controls from {domain}...
          </p>
        </div>
      )}

      {/* Explicit Connection Error & Recovery Overlay */}
      {connectionError && (
        <div className="absolute inset-0 z-40 bg-gray-950/95 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6">
          <div className="max-w-md w-full bg-white text-gray-900 rounded-2xl border border-gray-200 p-6 sm:p-7 shadow-xl text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center mx-auto">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-gray-900">Unable to Connect to Video Room</h3>
              <p className="text-sm text-gray-600 leading-relaxed">{connectionError}</p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                id="retry-jitsi-btn"
                onClick={handleRetry}
                className="w-full sm:w-auto px-4 py-2 rounded-xl text-sm font-semibold bg-peach-500 hover:bg-peach-600 text-white transition-colors shadow-sm"
              >
                Retry Connection
              </button>
              {effectiveMeetingUrl && (
                <a
                  href={effectiveMeetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto px-4 py-2 rounded-xl text-sm font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-200 transition-colors"
                >
                  Open in Jitsi Tab
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Moderator / Auth Notice */}
      {authNotice && !connectionError && (
        <div className="absolute top-3 left-3 right-3 z-30 bg-white/95 text-gray-900 border border-peach-200 px-4 py-2.5 rounded-xl shadow-lg flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-peach-500 shrink-0" />
            <span className="text-gray-700">{authNotice}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {effectiveMeetingUrl && (
              <a
                href={effectiveMeetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-peach-500 hover:bg-peach-600 text-white transition-colors"
              >
                Open Jitsi Directly
              </a>
            )}
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              className="text-gray-400 hover:text-gray-700 px-1.5 py-0.5 font-bold"
              aria-label="Dismiss notice"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Permission / Hardware Error Banner */}
      {permissionError && !connectionError && (
        <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-md z-30 bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-xl shadow-lg flex items-start justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-start gap-2.5">
            <svg
              className="w-5 h-5 text-amber-600 shrink-0 mt-0.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <div>
              <p className="font-semibold text-amber-900">{permissionError}</p>
              <p className="text-xs text-amber-700 mt-0.5">
                Allow camera and microphone permissions in your browser address bar, then retry.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleRetry}
              className="px-2 py-1 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white transition-colors"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => setPermissionError(null)}
              className="text-amber-700 hover:text-amber-950 px-1 font-bold"
              aria-label="Dismiss permission warning"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
