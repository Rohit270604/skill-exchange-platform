import React, { useEffect, useRef, useState } from 'react';
import LoadingSpinner from './LoadingSpinner';

export default function JitsiMeeting({
  domain = 'meet.jit.si',
  roomName,
  displayName = 'Member',
  userEmail = '',
  avatarUrl = '',
  onLeave,
  onError,
}) {
  const containerRef = useRef(null);
  const apiRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [permissionError, setPermissionError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    // Load Jitsi Meet External API Script dynamically if not already present
    function loadJitsiScript() {
      return new Promise((resolve, reject) => {
        if (window.JitsiMeetExternalAPI) {
          resolve(window.JitsiMeetExternalAPI);
          return;
        }

        const existingScript = document.getElementById('jitsi-external-api-script');
        if (existingScript) {
          existingScript.addEventListener('load', () => resolve(window.JitsiMeetExternalAPI));
          existingScript.addEventListener('error', (err) => reject(err));
          return;
        }

        const script = document.createElement('script');
        script.id = 'jitsi-external-api-script';
        script.src = `https://${domain}/external_api.js`;
        script.async = true;
        script.onload = () => resolve(window.JitsiMeetExternalAPI);
        script.onerror = (err) => reject(new Error(`Failed to load Jitsi API script from https://${domain}`));
        document.body.appendChild(script);
      });
    }

    async function initJitsi() {
      try {
        await loadJitsiScript();
        if (!isMounted || !containerRef.current) return;

        // Clean up any existing instance
        if (apiRef.current) {
          apiRef.current.dispose();
          apiRef.current = null;
        }

        const options = {
          roomName: roomName,
          width: '100%',
          height: '100%',
          parentNode: containerRef.current,
          userInfo: {
            displayName: displayName,
            email: userEmail,
          },
          configOverwrite: {
            startWithAudioMuted: false,
            startWithVideoMuted: false,
            prejoinPageEnabled: false, // directly jump into room
            disableDeepLinking: true,   // avoid mobile app download prompt
            enableWelcomePage: false,
            enableClosePage: false,
          },
          interfaceConfigOverwrite: {
            TOOLBAR_BUTTONS: [
              'microphone',
              'camera',
              'closedcaptions',
              'desktop', // Screen sharing
              'fullscreen',
              'fodeviceselection',
              'hangup', // Leave meeting
              'profile',
              'chat',
              'recording',
              'livestreaming',
              'etherpad',
              'sharedvideo',
              'settings',
              'raisehand',
              'videoquality',
              'filmstrip',
              'feedback',
              'stats',
              'shortcuts',
              'tileview',
              'select-background',
              'download',
              'help',
              'mute-everyone',
            ],
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            DEFAULT_REMOTE_DISPLAY_NAME: 'Peer',
          },
        };

        const api = new window.JitsiMeetExternalAPI(domain, options);
        apiRef.current = api;

        // Event listeners
        api.addEventListener('videoConferenceJoined', () => {
          if (isMounted) setLoading(false);
        });

        api.addEventListener('videoConferenceLeft', () => {
          if (onLeave) onLeave();
        });

        api.addEventListener('readyToClose', () => {
          if (onLeave) onLeave();
        });

        // Camera / Microphone permission error handling
        api.addEventListener('cameraError', (error) => {
          console.warn('Jitsi camera error:', error);
          if (isMounted) {
            setPermissionError('Camera permission was denied or camera is in use by another application.');
          }
          if (onError) onError(error);
        });

        api.addEventListener('micError', (error) => {
          console.warn('Jitsi microphone error:', error);
          if (isMounted) {
            setPermissionError('Microphone permission was denied or microphone is in use by another application.');
          }
          if (onError) onError(error);
        });

        // Set avatar if available
        if (avatarUrl) {
          api.executeCommand('avatarUrl', avatarUrl);
        }

        // Fallback: stop loading spinner after 4 seconds
        setTimeout(() => {
          if (isMounted) setLoading(false);
        }, 4000);
      } catch (err) {
        console.error('Failed to initialize Jitsi Meet:', err);
        if (isMounted) {
          setLoading(false);
          setPermissionError('Unable to connect to the video service. Please check your network connection.');
        }
        if (onError) onError(err);
      }
    }

    initJitsi();

    return () => {
      isMounted = false;
      if (apiRef.current) {
        try {
          apiRef.current.dispose();
        } catch {
          // Ignore disposal errors on unmount
        }
        apiRef.current = null;
      }
    };
  }, [domain, roomName, displayName, userEmail, avatarUrl]);

  return (
    <div className="relative w-full h-full min-h-[500px] sm:min-h-[600px] lg:min-h-[700px] bg-slate-900 rounded-2xl overflow-hidden shadow-xl flex flex-col">
      {/* Loading overlay */}
      {loading && (
        <div className="absolute inset-0 z-30 bg-slate-900/90 backdrop-blur-sm flex items-center justify-center">
          <LoadingSpinner message="Connecting to secure video call..." size="lg" />
        </div>
      )}

      {/* Permission / Hardware error banner */}
      {permissionError && (
        <div className="absolute top-4 left-4 right-4 z-40 bg-amber-500/90 text-white px-4 py-3 rounded-xl shadow-lg flex items-center justify-between text-xs sm:text-sm animate-fade-in backdrop-blur-sm">
          <div className="flex items-center space-x-2">
            <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{permissionError} (Check your browser's permissions in the URL bar)</span>
          </div>
          <button
            onClick={() => setPermissionError(null)}
            className="text-white hover:text-slate-200 ml-3 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* Jitsi Meet Container */}
      <div
        id="jitsi-meet-container"
        ref={containerRef}
        className="w-full flex-1"
        style={{ width: '100%', height: '100%', minHeight: '500px' }}
      />
    </div>
  );
}
