import React, { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  X,
  Camera,
  CameraOff,
  RotateCcw,
  Glasses,
  Hand,
  Droplets,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Move,
  Palette,
} from 'lucide-react';
import { analytics } from '../services/analytics';

type IndicatorType = 'fenolftalein' | 'metil-jingga';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const SIM_ID = 'pentitratan-asid-alkali';
const ENDPOINT_VOLUME = 25.0;

// 21-point hand landmark connections for skeleton overlay
const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export const TitrationHandMotionVRModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [indicator, setIndicator] = useState<IndicatorType>('fenolftalein');
  const [buretteVolume, setBuretteVolume] = useState<number>(0.0);
  const [isDripping, setIsDripping] = useState<boolean>(false);
  const [isSwirling, setIsSwirling] = useState<boolean>(false);
  const [vrStereoMode, setVrStereoMode] = useState<boolean>(false);

  // 3D Camera look-around angles (drag or gyroscope)
  const [camRotX, setCamRotX] = useState<number>(8);
  const [camRotY, setCamRotY] = useState<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const lastMouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Webcam & MediaPipe HandLandmarker states
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraLoading, setCameraLoading] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [handDetected, setHandDetected] = useState<boolean>(false);
  const [activeGesture, setActiveGesture] = useState<'none' | 'pinch' | 'point' | 'swirl'>('none');
  const [pinchRatio, setPinchRatio] = useState<number>(0);

  const [endpointCelebrated, setEndpointCelebrated] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handLandmarkerRef = useRef<any>(null);
  const rafRef = useRef<number | null>(null);
  const lastWristXRef = useRef<number | null>(null);
  const swirlCooldownRef = useRef<number>(0);
  const pointCooldownRef = useRef<number>(0);
  const pinchFramesRef = useRef<number>(0);

  // Stop camera and RAF cleanly
  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraLoading(false);
    setHandDetected(false);
    setActiveGesture('none');
    setIsDripping(false);
    setIsSwirling(false);
  }, []);

  // Cleanup when modal closes
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, stopCamera]);

  // Continuous dripping loop when stopcock is open (by pinch gesture or button)
  useEffect(() => {
    if (!isOpen || !isDripping) return;
    const timer = setInterval(() => {
      setBuretteVolume((prev) => {
        if (prev >= 50.0) {
          setIsDripping(false);
          return 50.0;
        }
        // Slow down automatically near endpoint (23.5 - 26.0 cm³) for realistic control
        const step = prev >= 23.0 && prev <= 26.5 ? 0.1 : 0.25;
        return Math.min(50.0, Math.round((prev + step) * 100) / 100);
      });
    }, 180);
    return () => clearInterval(timer);
  }, [isOpen, isDripping]);

  // Celebrate exact endpoint (24.90 - 25.10 cm³) once per run
  useEffect(() => {
    if (
      buretteVolume >= 24.9 &&
      buretteVolume <= 25.1 &&
      !isDripping &&
      !endpointCelebrated
    ) {
      setEndpointCelebrated(true);
      analytics.recordSimulationClick(SIM_ID, 2);
      confetti({
        particleCount: 75,
        spread: 65,
        origin: { y: 0.55 },
      });
    }
  }, [buretteVolume, isDripping, endpointCelebrated]);

  // Optional gyroscope support on mobile/tablet in VR mode
  useEffect(() => {
    if (!isOpen || !vrStereoMode) return;
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta !== null && e.gamma !== null) {
        const clampedX = Math.max(-25, Math.min(25, (e.beta - 45) * 0.4));
        const clampedY = Math.max(-45, Math.min(45, e.gamma * 0.6));
        setCamRotX(clampedX);
        setCamRotY(clampedY);
      }
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [isOpen, vrStereoMode]);

  // Start Webcam & Lazy-Load MediaPipe HandLandmarker
  const startCamera = async () => {
    setCameraError(null);
    setCameraLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      if (!handLandmarkerRef.current) {
        const vision = await import('@mediapipe/tasks-vision');
        const filesetResolver = await vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm'
        );
        handLandmarkerRef.current = await vision.HandLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.65,
          minHandPresenceConfidence: 0.65,
          minTrackingConfidence: 0.65,
        });
      }

      setCameraActive(true);
      setCameraLoading(false);
      analytics.recordSimulationClick(SIM_ID, 3);

      let lastVideoTime = -1;
      const detectFrame = () => {
        const video = videoRef.current;
        const canvas = overlayCanvasRef.current;
        const landmarker = handLandmarkerRef.current;

        if (!video || !canvas || !landmarker || !streamRef.current) return;

        if (video.readyState >= 2 && video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          canvas.width = video.videoWidth || 640;
          canvas.height = video.videoHeight || 480;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const results = landmarker.detectForVideo(video, performance.now());

            if (results.landmarks && results.landmarks.length > 0) {
              // Hanya jejak 1 tangan utama sahaja (tangan pertama/paling hampir)
              const landmarks = results.landmarks[0];
              const thumb = landmarks[4];
              const indexTip = landmarks[8];
              const wrist = landmarks[0];
              const midMcp = landmarks[9];
              const palmSize = Math.hypot(midMcp.x - wrist.x, midMcp.y - wrist.y) || 0;

              // Abaikan tangan yang terlalu jauh di latar belakang (cth: pelajar di belakang kelas)
              if (palmSize < 0.08) {
                setHandDetected(false);
                setActiveGesture('none');
                setIsDripping(false);
                setIsSwirling(false);
                pinchFramesRef.current = 0;
              } else {
                setHandDetected(true);
                let detectedPinch = false;
                let detectedPoint = false;
                let detectedSwirl = false;

                // Draw mirrored skeleton for the single active hand
                ctx.strokeStyle = '#38bdf8';
                ctx.lineWidth = 2.5;
                for (const [a, b] of HAND_CONNECTIONS) {
                  const p1 = landmarks[a];
                  const p2 = landmarks[b];
                  ctx.beginPath();
                  ctx.moveTo((1 - p1.x) * canvas.width, p1.y * canvas.height);
                  ctx.lineTo((1 - p2.x) * canvas.width, p2.y * canvas.height);
                  ctx.stroke();
                }

                for (let i = 0; i < landmarks.length; i++) {
                  const pt = landmarks[i];
                  const isTip = i === 4 || i === 8;
                  ctx.fillStyle = isTip ? '#f43f5e' : '#e0f2fe';
                  ctx.beginPath();
                  ctx.arc((1 - pt.x) * canvas.width, pt.y * canvas.height, isTip ? 5.5 : 3, 0, Math.PI * 2);
                  ctx.fill();
                }

                // 1. Pinch detection (Thumb tip 4 & Index tip 8) normalized by palm size
                const pinchDist = Math.hypot(thumb.x - indexTip.x, thumb.y - indexTip.y);
                const normPinch = pinchDist / palmSize;
                setPinchRatio(Math.max(0, Math.min(100, Math.round((1 - normPinch / 0.8) * 100))));

                if (normPinch < 0.34) {
                  pinchFramesRef.current += 1;
                  // Perlukan sekurang-kurangnya 3 frame berturut-turut untuk sahkan cubitan (elak tersentuh)
                  if (pinchFramesRef.current >= 3) {
                    detectedPinch = true;
                  }
                  const mx = ((1 - thumb.x) + (1 - indexTip.x)) * 0.5 * canvas.width;
                  const my = (thumb.y + indexTip.y) * 0.5 * canvas.height;
                  ctx.strokeStyle = detectedPinch ? '#22c55e' : '#facc15';
                  ctx.lineWidth = 3;
                  ctx.beginPath();
                  ctx.arc(mx, my, 14, 0, Math.PI * 2);
                  ctx.stroke();
                } else {
                  pinchFramesRef.current = 0;
                  // 2. Single-finger point up (Index extended, middle/ring curled) -> +1 drop
                  const indexExtended = landmarks[8].y < landmarks[6].y - 0.04;
                  const middleCurled = landmarks[12].y > landmarks[10].y;
                  const ringCurled = landmarks[16].y > landmarks[14].y;
                  if (indexExtended && middleCurled && ringCurled) {
                    detectedPoint = true;
                  }
                }

                // 3. Lateral hand wave -> Swirl conical flask
                if (lastWristXRef.current !== null) {
                  const dx = Math.abs(wrist.x - lastWristXRef.current);
                  if (dx > 0.032) {
                    detectedSwirl = true;
                    swirlCooldownRef.current = performance.now() + 500;
                  }
                }
                lastWristXRef.current = wrist.x;

                const now = performance.now();
                if (detectedPinch) {
                  setActiveGesture('pinch');
                  setIsDripping(true);
                } else {
                  setIsDripping(false);
                  if (detectedPoint) {
                    setActiveGesture('point');
                    if (now > pointCooldownRef.current) {
                      pointCooldownRef.current = now + 650;
                      setBuretteVolume((prev) =>
                        prev >= 50.0 ? 50.0 : Math.min(50.0, Math.round((prev + 0.05) * 100) / 100)
                      );
                    }
                  } else if (detectedSwirl || now < swirlCooldownRef.current) {
                    setActiveGesture('swirl');
                  } else {
                    setActiveGesture('none');
                  }
                }
                setIsSwirling(detectedSwirl || now < swirlCooldownRef.current);
              }
            } else {
              setHandDetected(false);
              setActiveGesture('none');
              setIsDripping(false);
              setIsSwirling(false);
              pinchFramesRef.current = 0;
              lastWristXRef.current = null;
            }
          }
        }
        rafRef.current = requestAnimationFrame(detectFrame);
      };
      rafRef.current = requestAnimationFrame(detectFrame);
    } catch (err: any) {
      setCameraLoading(false);
      setCameraError(
        err?.name === 'NotAllowedError'
          ? 'Akses kamera ditolak. Sila benarkan kebenaran kamera pada pelayar anda atau guna kawalan sandaran di bawah.'
          : 'Kamera tidak dapat dikesan atau sedang digunakan aplikasi lain. Anda masih boleh mencuba mod 3D/VR dengan kawalan sandaran.'
      );
    }
  };

  const handleReset = () => {
    setIsDripping(false);
    setIsSwirling(false);
    setBuretteVolume(0.0);
    setEndpointCelebrated(false);
  };

  const handleAddSingleDrop = () => {
    setBuretteVolume((prev) =>
      prev >= 50.0 ? 50.0 : Math.min(50.0, Math.round((prev + 0.05) * 100) / 100)
    );
  };

  const triggerManualSwirl = () => {
    setIsSwirling(true);
    setTimeout(() => setIsSwirling(false), 900);
  };

  // Indicator color logic (matches AcidBaseTitration.tsx)
  const getSolutionVisual = () => {
    if (indicator === 'fenolftalein') {
      if (buretteVolume < 24.5) {
        return { fill: '#ec4899', opacity: 0.78, colorName: 'Merah jambu', status: 'Beralkali (OH⁻)' };
      }
      if (buretteVolume < 25.0) {
        return { fill: '#f9a8d4', opacity: 0.58, colorName: 'Merah jambu pudar', status: 'Hampir takat akhir' };
      }
      if (buretteVolume <= 25.1) {
        return { fill: '#bae6fd', opacity: 0.5, colorName: 'Tidak berwarna', status: 'TAKAT AKHIR TEPAT!' };
      }
      return { fill: '#bae6fd', opacity: 0.45, colorName: 'Tidak berwarna', status: 'Terlebih Asid (H⁺)' };
    }
    if (buretteVolume < 24.5) {
      return { fill: '#facc15', opacity: 0.82, colorName: 'Kuning', status: 'Beralkali (OH⁻)' };
    }
    if (buretteVolume < 25.0) {
      return { fill: '#fbbf24', opacity: 0.85, colorName: 'Kuning ke jingga', status: 'Hampir takat akhir' };
    }
    if (buretteVolume <= 25.1) {
      return { fill: '#f97316', opacity: 0.88, colorName: 'Jingga', status: 'TAKAT AKHIR TEPAT!' };
    }
    return { fill: '#ef4444', opacity: 0.85, colorName: 'Merah', status: 'Terlebih HNO₃!' };
  };

  const sol = getSolutionVisual();
  const isAtEndpoint = buretteVolume >= 24.9 && buretteVolume <= 25.1;
  const isOvershot = buretteVolume > 25.1;

  // Burette liquid math
  const meniscusY = 44 + (buretteVolume / 50.0) * 150;
  const acidHeight = Math.max(0, 194 - meniscusY);
  const fillFraction = 0.34 + (buretteVolume / 50.0) * 0.34;
  const flaskLiquidTopY = 361 - fillFraction * 72;
  const progressDownSlope = (flaskLiquidTopY - 278) / (361 - 278);
  const liquidTopHalfWidth = 14 + progressDownSlope * (52 - 14);

  // Reusable 3D Apparatus SVG (rendered once in standard 3D view, or side-by-side in VR Stereo mode)
  const renderApparatusScene = (eyeOffsetDeg: number = 0) => (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden select-none"
      style={{ perspective: '1000px' }}
    >
      {/* 3D Perspective Lab Grid Floor */}
      <div
        className="absolute inset-x-0 bottom-0 h-44 pointer-events-none opacity-35"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(56,189,248,0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.25) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
          transform: `rotateX(68deg) rotateZ(${(camRotY + eyeOffsetDeg) * 0.2}deg) translateY(30px)`,
          transformOrigin: 'bottom center',
        }}
      />

      {/* 3D Transformed Apparatus */}
      <div
        className="relative w-full max-w-[420px] transition-transform duration-100 ease-out"
        style={{
          transform: `rotateX(${camRotX}deg) rotateY(${camRotY + eyeOffsetDeg}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        <svg viewBox="0 0 420 408" className="w-full h-auto drop-shadow-[0_20px_35px_rgba(14,165,233,0.25)]">
          <defs>
            <linearGradient id="vrGlass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
              <stop offset="35%" stopColor="#38bdf8" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.32" />
            </linearGradient>
            <linearGradient id="vrStand" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#475569" />
              <stop offset="50%" stopColor="#94a3b8" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
          </defs>

          {/* White Tile */}
          <rect x="135" y="366" width="170" height="16" rx="4" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.5" />

          {/* Retort Stand */}
          <rect x="42" y="368" width="90" height="12" rx="3" fill="#334155" />
          <rect x="64" y="24" width="12" height="346" rx="3" fill="url(#vrStand)" />
          <rect x="76" y="106" width="134" height="8" rx="2" fill="#64748b" />
          <rect x="202" y="96" width="16" height="28" rx="3" fill="#475569" />

          {/* Burette Body */}
          <rect x="210" y="34" width="20" height="172" rx="2" fill="url(#vrGlass)" stroke="#7dd3fc" strokeWidth="1.5" />
          {acidHeight > 0 && (
            <rect
              x="211.5"
              y={meniscusY}
              width="17"
              height={acidHeight}
              fill="#38bdf8"
              fillOpacity="0.45"
            />
          )}
          <path
            d={`M 211.5 ${meniscusY} Q 220 ${meniscusY + 3.5} 228.5 ${meniscusY}`}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2"
          />

          {/* Burette Scale Ticks */}
          {[0, 10, 20, 30, 40, 50].map((val) => {
            const y = 44 + (val / 50) * 150;
            return (
              <g key={val}>
                <line x1="210" y1={y} x2="218" y2={y} stroke="#bae6fd" strokeWidth="1.2" />
                <text x="190" y={y + 3} fontSize="9" fontWeight="700" fill="#bae6fd" fontFamily="monospace">
                  {val}
                </text>
              </g>
            );
          })}

          {/* Stopcock (rotates when dripping!) */}
          <rect x="216" y="206" width="8" height="24" fill="#e0f2fe" fillOpacity="0.6" stroke="#7dd3fc" strokeWidth="1.2" />
          <g transform={`translate(220, 217) rotate(${isDripping ? 90 : 0})`}>
            <rect x="-15" y="-4" width="30" height="8" rx="3" fill={isDripping ? '#22c55e' : '#f43f5e'} stroke="#ffffff" strokeWidth="1.2" />
          </g>
          <polygon points="217,230 223,230 221,242 219,242" fill="#e0f2fe" stroke="#7dd3fc" strokeWidth="1" />

          {/* Falling Acid Droplets */}
          {isDripping && (
            <g>
              <circle cx="220" cy="252" r="3" fill="#38bdf8">
                <animate attributeName="cy" values="244;295" dur="0.32s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="1;0.2" dur="0.32s" repeatCount="indefinite" />
              </circle>
              <circle cx="220" cy="272" r="2.5" fill="#7dd3fc">
                <animate attributeName="cy" values="244;295" dur="0.32s" begin="0.16s" repeatCount="indefinite" />
              </circle>
            </g>
          )}

          {/* Conical Flask (swirls dynamically!) */}
          <g
            transform={`translate(${isSwirling ? '0, 0' : '0, 0'})`}
            className={isSwirling ? 'animate-[wiggle_0.28s_ease-in-out_infinite]' : ''}
            style={{
              transformOrigin: '220px 364px',
              transform: isSwirling ? 'rotate(4deg) translateX(4px)' : 'none',
              transition: 'transform 120ms ease-out',
            }}
          >
            {/* Solution Inside */}
            <path
              d={`M ${220 - liquidTopHalfWidth} ${flaskLiquidTopY}
                  Q 220 ${flaskLiquidTopY + (isSwirling ? 6 : 1.5)} ${220 + liquidTopHalfWidth} ${flaskLiquidTopY}
                  L 272 356
                  Q 275 364 265 364
                  L 175 364
                  Q 165 364 168 356 Z`}
              fill={sol.fill}
              fillOpacity={sol.opacity}
              style={{ transition: 'fill 300ms ease, fill-opacity 300ms ease' }}
            />
            {/* Flask Glass Outline */}
            <path
              d="M 206 248 L 206 278 L 166 355 Q 163 365 174 365 L 266 365 Q 277 365 274 355 L 234 278 L 234 248"
              fill="url(#vrGlass)"
              stroke="#bae6fd"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <ellipse cx="220" cy="248" rx="15" ry="3.5" fill="none" stroke="#bae6fd" strokeWidth="1.8" />
          </g>
        </svg>
      </div>
    </div>
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-6xl max-h-[95vh] bg-slate-900 border border-slate-700/80 rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col text-slate-100">
        {/* Top Bar */}
        <div className="px-4 sm:px-6 py-3 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center shadow-lg">
              <Hand className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-bold text-sm sm:text-base text-white">
                  Pentitratan Asid-Alkali · Hand Motion & VR
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">
                  EKSPERIMEN BETA
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                HNO₃ 1.0 M + 25.0 cm³ KOH 1.0 M · Kawal pili buret & kelalang kon guna gerakan tangan
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Indicator Toggle */}
            <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700">
              <button
                type="button"
                onClick={() => setIndicator('fenolftalein')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                  indicator === 'fenolftalein'
                    ? 'bg-pink-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Fenolftalein
              </button>
              <button
                type="button"
                onClick={() => setIndicator('metil-jingga')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                  indicator === 'metil-jingga'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Metil Jingga
              </button>
            </div>

            {/* VR Stereo Split Toggle */}
            <button
              type="button"
              onClick={() => setVrStereoMode((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                vrStereoMode
                  ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg shadow-indigo-500/25'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
              title="Mod Gogel VR (Stereoskopik 3D)"
            >
              <Glasses className="w-3.5 h-3.5" />
              <span>{vrStereoMode ? 'Mod VR Aktif' : 'Mod VR'}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Set Semula</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-rose-600/80 border border-slate-700 flex items-center justify-center text-slate-300 hover:text-white transition cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT 7 COLS: 3D / VR Lab Stage */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div
              className="relative flex-1 min-h-[360px] sm:min-h-[430px] rounded-2xl bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950/80 border border-slate-700/80 overflow-hidden cursor-grab active:cursor-grabbing"
              onMouseDown={(e) => {
                isDraggingRef.current = true;
                lastMouseRef.current = { x: e.clientX, y: e.clientY };
              }}
              onMouseMove={(e) => {
                if (!isDraggingRef.current) return;
                const dx = e.clientX - lastMouseRef.current.x;
                const dy = e.clientY - lastMouseRef.current.y;
                lastMouseRef.current = { x: e.clientX, y: e.clientY };
                setCamRotY((r) => Math.max(-45, Math.min(45, r + dx * 0.35)));
                setCamRotX((r) => Math.max(-20, Math.min(25, r - dy * 0.25)));
              }}
              onMouseUp={() => {
                isDraggingRef.current = false;
              }}
              onMouseLeave={() => {
                isDraggingRef.current = false;
              }}
            >
              {/* HUD Overlay: Volume & Endpoint Status */}
              <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
                <div className="bg-slate-900/80 backdrop-blur-md border border-slate-700/80 rounded-xl px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Bacaan Buret (HNO₃)
                  </div>
                  <div className="text-xl sm:text-2xl font-mono font-extrabold text-cyan-300">
                    {buretteVolume.toFixed(2)} <span className="text-xs font-normal text-slate-400">cm³</span>
                  </div>
                </div>

                <div
                  className={`backdrop-blur-md border rounded-xl px-3 py-2 text-right ${
                    isAtEndpoint
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : isOvershot
                      ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                      : 'bg-slate-900/80 border-slate-700/80 text-slate-200'
                  }`}
                >
                  <div className="text-[10px] uppercase tracking-wider opacity-80 font-semibold flex items-center justify-end gap-1">
                    <Palette className="w-3 h-3" />
                    <span>{sol.colorName}</span>
                  </div>
                  <div className="text-xs font-bold flex items-center justify-end gap-1 mt-0.5">
                    {isAtEndpoint && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                    {isOvershot && <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />}
                    <span>{sol.status}</span>
                  </div>
                </div>
              </div>

              {/* 3D Standard vs VR Stereo Split-Screen */}
              {vrStereoMode ? (
                <div className="w-full h-full grid grid-cols-2 divide-x-2 divide-black">
                  <div className="relative h-full">
                    {renderApparatusScene(-3.5)}
                    <span className="absolute bottom-2 left-3 text-[10px] font-mono text-slate-500">MATA KIRI</span>
                  </div>
                  <div className="relative h-full">
                    {renderApparatusScene(3.5)}
                    <span className="absolute bottom-2 right-3 text-[10px] font-mono text-slate-500">MATA KANAN</span>
                  </div>
                </div>
              ) : (
                renderApparatusScene(0)
              )}

              {/* Bottom Drag Hint */}
              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-900/75 border border-slate-700/70 text-[10px] text-slate-300 flex items-center gap-1.5 pointer-events-none">
                <Move className="w-3 h-3 text-cyan-400" />
                <span>Seret ruang 3D untuk pusing sudut pandangan {vrStereoMode ? '(atau gerakkan telefon)' : ''}</span>
              </div>
            </div>
          </div>

          {/* RIGHT 5 COLS: Webcam Hand Motion & Gesture Guide */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            {/* Webcam Feed Box */}
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      cameraActive
                        ? handDetected
                          ? 'bg-emerald-400 animate-pulse'
                          : 'bg-amber-400'
                        : 'bg-slate-500'
                    }`}
                  />
                  <span className="text-xs font-bold text-white">
                    {cameraActive
                      ? handDetected
                        ? '1 Tangan Utama Dikesan ✓'
                        : 'Tunjukkan 1 Tangan ke Kamera'
                      : 'Kamera Pengesan Tangan'}
                  </span>
                </div>

                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    disabled={cameraLoading}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition cursor-pointer disabled:opacity-60"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{cameraLoading ? 'Memuatkan AI...' : 'Aktifkan Kamera'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="px-3 py-1.5 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <CameraOff className="w-3.5 h-3.5" />
                    <span>Tutup Kamera</span>
                  </button>
                )}
              </div>

              {/* Mirrored Video + Landmark Canvas */}
              <div className="relative w-full aspect-[4/3] rounded-xl bg-slate-950 border border-slate-700 overflow-hidden flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full h-full object-cover -scale-x-100 ${cameraActive ? 'block' : 'hidden'}`}
                />
                <canvas
                  ref={overlayCanvasRef}
                  className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${
                    cameraActive ? 'block' : 'hidden'
                  }`}
                />

                {!cameraActive && (
                  <div className="text-center px-4 space-y-2">
                    <div className="w-11 h-11 rounded-2xl bg-slate-800 border border-slate-700 mx-auto flex items-center justify-center text-cyan-400">
                      <Hand className="w-5 h-5" />
                    </div>
                    <p className="text-xs text-slate-300 font-medium">
                      Tekan <strong>Aktifkan Kamera</strong> untuk mengawal pili buret & kelalang kon menggunakan pergerakan tangan anda.
                    </p>
                    {cameraError && (
                      <p className="text-[11px] text-rose-400 bg-rose-950/50 border border-rose-800/60 rounded-lg px-2.5 py-1.5">
                        {cameraError}
                      </p>
                    )}
                  </div>
                )}

                {cameraActive && (
                  <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900/80 backdrop-blur-xs text-[11px] font-bold text-cyan-300 border border-slate-700">
                      {activeGesture === 'pinch'
                        ? '🤏 Pili TERBUKA (Menitis)'
                        : activeGesture === 'point'
                        ? '☝️ +1 Titis Tepat'
                        : activeGesture === 'swirl'
                        ? '👋 Menggoncang Kelalang'
                        : '✋ Pili TERTUTUP'}
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-slate-900/80 text-[10px] font-mono text-slate-300 border border-slate-700">
                      Pinch: {pinchRatio}%
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* 3 Gesture Instructions */}
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Panduan Gerakan Tangan</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-xs">
                <div
                  className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between ${
                    activeGesture === 'pinch'
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-300'
                  }`}
                >
                  <span>🤏 <strong>Cubit (Ibu Jari + Telunjuk)</strong></span>
                  <span className="text-[11px] opacity-80">Buka Pili Buret</span>
                </div>
                <div
                  className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between ${
                    activeGesture === 'point'
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-300'
                  }`}
                >
                  <span>☝️ <strong>1 Jari Telunjuk Ke Atas</strong></span>
                  <span className="text-[11px] opacity-80">+1 Titis (0.05 cm³)</span>
                </div>
                <div
                  className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between ${
                    activeGesture === 'swirl'
                      ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-300'
                  }`}
                >
                  <span>👋 <strong>Goyang Tangan Kiri-Kanan</strong></span>
                  <span className="text-[11px] opacity-80">Goncang Kelalang</span>
                </div>
              </div>
            </div>

            {/* Fallback Controls (Without Camera) */}
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-3 space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Kawalan Sandaran (Jika Tiada Kamera)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onMouseDown={() => setIsDripping(true)}
                  onMouseUp={() => setIsDripping(false)}
                  onMouseLeave={() => setIsDripping(false)}
                  onTouchStart={() => setIsDripping(true)}
                  onTouchEnd={() => setIsDripping(false)}
                  className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border transition cursor-pointer ${
                    isDripping
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200'
                  }`}
                >
                  <Droplets className="w-3.5 h-3.5" />
                  <span>Tahan Titis</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddSingleDrop}
                  className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-bold cursor-pointer"
                >
                  +1 Titis
                </button>
                <button
                  type="button"
                  onClick={triggerManualSwirl}
                  className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-bold cursor-pointer"
                >
                  Goncang
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
