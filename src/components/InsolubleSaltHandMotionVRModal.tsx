import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import confetti from 'canvas-confetti';
import {
  X,
  Camera,
  CameraOff,
  RotateCcw,
  Glasses,
  Hand,
  Sparkles,
  CheckCircle2,
  XCircle,
  Move,
  Flame,
  Droplets,
} from 'lucide-react';
import {
  SALT_CATIONS,
  SALT_ANIONS,
  synthesizeSalt,
  SaltSynthesisResult,
} from '../data/saltSolubility';
import { analytics } from '../services/analytics';

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const SIM_ID = 'keterlarutan-garam';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const InsolubleSaltHandMotionVRModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [selectedCationId, setSelectedCationId] = useState<string>('cu2');
  const [selectedAnionId, setSelectedAnionId] = useState<string>('cl');
  const [hasDropped, setHasDropped] = useState<boolean>(false);
  const [isHotWater, setIsHotWater] = useState<boolean>(false);
  const [isStirring, setIsStirring] = useState<boolean>(false);
  const [vrStereoMode, setVrStereoMode] = useState<boolean>(false);

  // Hand-cursor & drag-and-drop state on the 3D stage (coordinates 0..100%)
  const [handCursor, setHandCursor] = useState<{ x: number; y: number } | null>(null);
  const [isGrabbingSalt, setIsGrabbingSalt] = useState<boolean>(false);

  // 3D Camera look-around angles
  const [camRotX, setCamRotX] = useState<number>(6);
  const [camRotY, setCamRotY] = useState<number>(0);
  const isDraggingCamRef = useRef<boolean>(false);
  const lastMouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Webcam & MediaPipe HandLandmarker states
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraLoading, setCameraLoading] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [handDetected, setHandDetected] = useState<boolean>(false);
  const [activeGesture, setActiveGesture] = useState<'none' | 'pinch' | 'point' | 'swirl'>('none');
  const [pinchRatio, setPinchRatio] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handLandmarkerRef = useRef<any>(null);
  const rafRef = useRef<number | null>(null);
  const lastWristXRef = useRef<number | null>(null);
  const swirlCooldownRef = useRef<number>(0);
  const pointCooldownRef = useRef<number>(0);
  const pinchFramesRef = useRef<number>(0);
  const isGrabbingRef = useRef<boolean>(false);
  const hasDroppedRef = useRef<boolean>(false);

  const salt: SaltSynthesisResult | null = useMemo(
    () => synthesizeSalt(selectedCationId, selectedAnionId),
    [selectedCationId, selectedAnionId]
  );

  useEffect(() => {
    hasDroppedRef.current = hasDropped;
  }, [hasDropped]);

  const effectiveSolubleNow = salt
    ? isHotWater
      ? salt.hotWaterSoluble
      : salt.roomTempSoluble
    : false;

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
    setHandCursor(null);
    setIsGrabbingSalt(false);
    isGrabbingRef.current = false;
    setIsStirring(false);
  }, []);

  useEffect(() => {
    if (!isOpen) stopCamera();
    return () => stopCamera();
  }, [isOpen, stopCamera]);

  // Gyroscope support in VR mode
  useEffect(() => {
    if (!isOpen || !vrStereoMode) return;
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta !== null && e.gamma !== null) {
        setCamRotX(Math.max(-25, Math.min(25, (e.beta - 45) * 0.4)));
        setCamRotY(Math.max(-45, Math.min(45, e.gamma * 0.6)));
      }
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [isOpen, vrStereoMode]);

  const dropSaltIntoBeaker = useCallback(() => {
    setHasDropped(true);
    setIsGrabbingSalt(false);
    isGrabbingRef.current = false;
    setIsStirring(true);
    setTimeout(() => setIsStirring(false), 750);
    analytics.recordSimulationClick(SIM_ID, 2);
    confetti({
      particleCount: 45,
      spread: 55,
      origin: { y: 0.6 },
    });
  }, []);

  const handleSelectCation = (id: string) => {
    setSelectedCationId(id);
    setHasDropped(false);
    setIsGrabbingSalt(false);
    isGrabbingRef.current = false;
  };

  const handleSelectAnion = (id: string) => {
    setSelectedAnionId(id);
    setHasDropped(false);
    setIsGrabbingSalt(false);
    isGrabbingRef.current = false;
  };

  const handleReset = () => {
    setHasDropped(false);
    setIsHotWater(false);
    setIsStirring(false);
    setIsGrabbingSalt(false);
    isGrabbingRef.current = false;
  };

  // Start Webcam & Lazy-Load MediaPipe HandLandmarker (1 Primary Hand Only)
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
              const landmarks = results.landmarks[0];
              const thumb = landmarks[4];
              const indexTip = landmarks[8];
              const wrist = landmarks[0];
              const midMcp = landmarks[9];
              const palmSize = Math.hypot(midMcp.x - wrist.x, midMcp.y - wrist.y) || 0;

              if (palmSize < 0.08) {
                setHandDetected(false);
                setHandCursor(null);
                setActiveGesture('none');
                setIsStirring(false);
                pinchFramesRef.current = 0;
              } else {
                setHandDetected(true);
                let detectedPinch = false;
                let detectedPoint = false;
                let detectedSwirl = false;

                // Mirrored cursor position (0..100%) based on midpoint of thumb & index
                const cursorX = Math.max(5, Math.min(95, (1 - (thumb.x + indexTip.x) * 0.5) * 100));
                const cursorY = Math.max(8, Math.min(92, ((thumb.y + indexTip.y) * 0.5) * 100));
                setHandCursor({ x: cursorX, y: cursorY });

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

                const pinchDist = Math.hypot(thumb.x - indexTip.x, thumb.y - indexTip.y);
                const normPinch = pinchDist / palmSize;
                setPinchRatio(Math.max(0, Math.min(100, Math.round((1 - normPinch / 0.8) * 100))));

                if (normPinch < 0.35) {
                  pinchFramesRef.current += 1;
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
                  const indexExtended = landmarks[8].y < landmarks[6].y - 0.04;
                  const middleCurled = landmarks[12].y > landmarks[10].y;
                  const ringCurled = landmarks[16].y > landmarks[14].y;
                  if (indexExtended && middleCurled && ringCurled) {
                    detectedPoint = true;
                  }
                }

                if (lastWristXRef.current !== null) {
                  const dx = Math.abs(wrist.x - lastWristXRef.current);
                  if (dx > 0.032) {
                    detectedSwirl = true;
                    swirlCooldownRef.current = performance.now() + 500;
                  }
                }
                lastWristXRef.current = wrist.x;

                const now = performance.now();

                // Pinch-to-grab & drag salt from Watch Glass (left, x < 48%) to Beaker (right, x >= 50%)
                if (detectedPinch) {
                  setActiveGesture('pinch');
                  if (!hasDroppedRef.current && !isGrabbingRef.current && cursorX < 52) {
                    isGrabbingRef.current = true;
                    setIsGrabbingSalt(true);
                  }
                } else {
                  // Released pinch! If grabbing salt and cursor is over the beaker zone (x >= 48%), drop it!
                  if (isGrabbingRef.current) {
                    if (cursorX >= 48) {
                      dropSaltIntoBeaker();
                    } else {
                      isGrabbingRef.current = false;
                      setIsGrabbingSalt(false);
                    }
                  }

                  if (detectedPoint) {
                    setActiveGesture('point');
                    if (now > pointCooldownRef.current) {
                      pointCooldownRef.current = now + 900;
                      setIsHotWater((v) => !v);
                    }
                  } else if (detectedSwirl || now < swirlCooldownRef.current) {
                    setActiveGesture('swirl');
                  } else {
                    setActiveGesture('none');
                  }
                }
                setIsStirring(detectedSwirl || now < swirlCooldownRef.current);
              }
            } else {
              setHandDetected(false);
              setHandCursor(null);
              setActiveGesture('none');
              setIsStirring(false);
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
          ? 'Akses kamera ditolak. Sila benarkan kebenaran kamera atau guna seretan tetikus/kawalan sandaran.'
          : 'Kamera tidak dapat dikesan. Anda masih boleh seret pepejal garam ke dalam bikar menggunakan tetikus/sentuhan.'
      );
    }
  };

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
            'linear-gradient(to right, rgba(45,212,191,0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(45,212,191,0.25) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
          transform: `rotateX(68deg) rotateZ(${(camRotY + eyeOffsetDeg) * 0.2}deg) translateY(30px)`,
          transformOrigin: 'bottom center',
        }}
      />

      <div
        className="relative w-full max-w-[460px] transition-transform duration-100 ease-out"
        style={{
          transform: `rotateX(${camRotX}deg) rotateY(${camRotY + eyeOffsetDeg}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        <svg viewBox="0 0 460 360" className="w-full h-auto drop-shadow-[0_20px_35px_rgba(20,184,166,0.22)]">
          <defs>
            <linearGradient id="solGlass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
              <stop offset="35%" stopColor="#2dd4bf" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#ccfbf1" stopOpacity="0.32" />
            </linearGradient>
          </defs>

          {/* Lab Bench */}
          <rect x="20" y="316" width="420" height="14" rx="5" fill="#334155" stroke="#475569" strokeWidth="1.5" />

          {/* LEFT: Watch Glass with Synthesized Salt Solid */}
          <g transform="translate(36, 200)">
            {/* Watch glass dish */}
            <path
              d="M 10 92 Q 70 116 130 92"
              fill="rgba(226, 232, 240, 0.25)"
              stroke="#94a3b8"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <ellipse cx="70" cy="92" rx="60" ry="7" fill="none" stroke="#cbd5e1" strokeWidth="1.5" opacity="0.7" />

            {/* Salt pile on watch glass (if not dropped and not currently grabbed) */}
            {salt && !hasDropped && !isGrabbingSalt && (
              <g
                onClick={() => dropSaltIntoBeaker()}
                className="cursor-pointer"
              >
                <path
                  d="M 42 93 Q 56 62 70 60 Q 84 62 98 93 Z"
                  fill={salt.solidHex}
                  stroke="#94a3b8"
                  strokeWidth="1.2"
                />
                <circle cx="62" cy="76" r="3" fill="#ffffff" opacity="0.35" />
                <circle cx="77" cy="82" r="2.5" fill="#ffffff" opacity="0.25" />
              </g>
            )}

            <text x="70" y="132" textAnchor="middle" fontSize="11" fontWeight="700" fill="#e2e8f0">
              {salt ? `Kaca Jam: ${salt.formula}` : 'Kaca Jam'}
            </text>
          </g>

          {/* Arrow hint from Watch Glass to Beaker */}
          {!hasDropped && (
            <path
              d="M 168 235 Q 208 190 245 210"
              fill="none"
              stroke="#2dd4bf"
              strokeWidth="2"
              strokeDasharray="5 5"
              opacity="0.75"
            />
          )}

          {/* RIGHT: Water Beaker (Bikar Berisi Air) */}
          <g transform="translate(240, 128)">
            {/* Hot Water Flame if Air Panas */}
            {isHotWater && (
              <g transform="translate(80, 188)">
                <path d="M -16 14 Q 0 -16 16 14 Z" fill="#f97316" opacity="0.85">
                  <animate attributeName="opacity" values="0.7;1;0.7" dur="0.4s" repeatCount="indefinite" />
                </path>
                <path d="M -8 14 Q 0 -4 8 14 Z" fill="#fde047" />
              </g>
            )}

            {/* Beaker Glass */}
            <rect
              x="12"
              y="22"
              width="136"
              height="164"
              rx="8"
              fill="url(#solGlass)"
              stroke={isGrabbingSalt ? '#2dd4bf' : '#7dd3fc'}
              strokeWidth={isGrabbingSalt ? '3.2' : '2.2'}
            />

            {/* Water / Aqueous Solution */}
            <rect
              x="15"
              y="68"
              width="130"
              height="115"
              rx="4"
              fill={
                hasDropped && effectiveSolubleNow && salt && salt.aqueousOpacity > 0
                  ? salt.aqueousHex
                  : '#38bdf8'
              }
              fillOpacity={
                hasDropped && effectiveSolubleNow && salt && salt.aqueousOpacity > 0
                  ? Math.max(0.35, salt.aqueousOpacity)
                  : 0.28
              }
              style={{ transition: 'fill 450ms ease, fill-opacity 450ms ease' }}
            />

            {/* Water Meniscus */}
            <path d="M 15 68 Q 80 73 145 68" fill="none" stroke="#bae6fd" strokeWidth="2" />

            {/* Bubbles if Hot Water */}
            {isHotWater && (
              <g>
                <circle cx="48" cy="155" r="3" fill="#e0f2fe" opacity="0.7">
                  <animate attributeName="cy" values="175;75" dur="1.1s" repeatCount="indefinite" />
                </circle>
                <circle cx="96" cy="145" r="2.5" fill="#e0f2fe" opacity="0.7">
                  <animate attributeName="cy" values="175;75" dur="0.9s" begin="0.3s" repeatCount="indefinite" />
                </circle>
                <circle cx="118" cy="160" r="3.5" fill="#e0f2fe" opacity="0.6">
                  <animate attributeName="cy" values="175;75" dur="1.3s" begin="0.6s" repeatCount="indefinite" />
                </circle>
              </g>
            )}

            {/* Precipitate / Undissolved Solid at bottom if NOT soluble */}
            {hasDropped && !effectiveSolubleNow && salt && (
              <g>
                <path
                  d="M 28 181 Q 55 154 80 158 Q 105 154 132 181 Z"
                  fill={salt.precipitateHex}
                  stroke="#94a3b8"
                  strokeWidth="1"
                />
                {isStirring &&
                  [42, 65, 88, 112].map((px, i) => (
                    <circle key={i} cx={px} cy={135 + (i % 2) * 14} r="3.5" fill={salt.precipitateHex}>
                      <animate
                        attributeName="cx"
                        values={`${px};${px + (i % 2 === 0 ? 16 : -16)};${px}`}
                        dur="0.4s"
                        repeatCount="indefinite"
                      />
                    </circle>
                  ))}
              </g>
            )}

            {/* Glass Stirring Rod */}
            {hasDropped && (
              <line
                x1={isStirring ? '92' : '80'}
                y1="0"
                x2={isStirring ? '68' : '80'}
                y2="165"
                stroke="#e0f2fe"
                strokeWidth="4.5"
                strokeLinecap="round"
                opacity="0.85"
                style={{ transition: 'all 120ms ease-in-out' }}
              />
            )}

            <text x="80" y="204" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#e2e8f0">
              Bikar Air ({isHotWater ? 'Air Panas 80 °C' : 'Air Bilik 25 °C'})
            </text>
          </g>
        </svg>

        {/* Live 3D Hand Cursor Overlay when Camera is Active */}
        {cameraActive && handCursor && (
          <div
            className="absolute z-30 pointer-events-none -translate-x-1/2 -translate-y-1/2 transition-all duration-75"
            style={{ left: `${handCursor.x}%`, top: `${handCursor.y}%` }}
          >
            <div
              className={`w-10 h-10 rounded-full border-2 flex items-center justify-center shadow-lg ${
                isGrabbingSalt
                  ? 'bg-emerald-500/35 border-emerald-300 scale-110'
                  : activeGesture === 'pinch'
                  ? 'bg-cyan-500/35 border-cyan-300'
                  : 'bg-white/15 border-white/70'
              }`}
            >
              <Hand className="w-4 h-4 text-white" />
            </div>
            {isGrabbingSalt && salt && (
              <div
                className="mt-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold text-slate-900 shadow-md text-center whitespace-nowrap border border-white"
                style={{ backgroundColor: salt.solidHex }}
              >
                {salt.formula} (Lepas atas bikar!)
              </div>
            )}
          </div>
        )}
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
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center shadow-lg">
              <Hand className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-bold text-sm sm:text-base text-white">
                  Keterlarutan Garam Dalam Air · Hand Motion & VR
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/20 text-teal-300 border border-teal-400/30">
                  EKSPERIMEN 6.5
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Pilih Kation + Anion → Cubit & seret garam ke dalam bikar air untuk menguji keterlarutan
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVrStereoMode((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition cursor-pointer ${
                vrStereoMode
                  ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg shadow-indigo-500/25'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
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
              <span className="hidden sm:inline">Kosongkan</span>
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

        {/* Cation & Anion Builder Strip */}
        <div className="px-4 sm:px-6 py-2.5 bg-slate-900/70 border-b border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
          <div className="md:col-span-5 flex flex-wrap items-center gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-teal-400 mr-1">
              Kation (+):
            </span>
            {SALT_CATIONS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleSelectCation(c.id)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                  selectedCationId === c.id
                    ? 'bg-teal-600 text-white border-teal-400'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                {c.symbolUnicode}
              </button>
            ))}
          </div>

          <div className="md:col-span-4 flex flex-wrap items-center gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 mr-1">
              Anion (−):
            </span>
            {SALT_ANIONS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => handleSelectAnion(a.id)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                  selectedAnionId === a.id
                    ? 'bg-cyan-600 text-white border-cyan-400'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
              >
                {a.symbolUnicode}
              </button>
            ))}
          </div>

          <div className="md:col-span-3 flex items-center justify-end gap-2">
            {salt && (
              <div className="px-3 py-1 rounded-xl bg-slate-800 border border-slate-600 flex items-center gap-2">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/60 shrink-0"
                  style={{ backgroundColor: salt.solidHex }}
                />
                <div className="text-right">
                  <div className="text-xs font-extrabold text-white leading-tight">{salt.formula}</div>
                  <div className="text-[10px] text-slate-400 leading-tight">{salt.saltName}</div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT 7 COLS: 3D / VR Lab Stage */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div
              className="relative flex-1 min-h-[340px] sm:min-h-[400px] rounded-2xl bg-gradient-to-b from-slate-950 via-slate-900 to-teal-950/50 border border-slate-700/80 overflow-hidden cursor-grab active:cursor-grabbing"
              onMouseDown={(e) => {
                isDraggingCamRef.current = true;
                lastMouseRef.current = { x: e.clientX, y: e.clientY };
              }}
              onMouseMove={(e) => {
                if (!isDraggingCamRef.current) return;
                const dx = e.clientX - lastMouseRef.current.x;
                const dy = e.clientY - lastMouseRef.current.y;
                lastMouseRef.current = { x: e.clientX, y: e.clientY };
                setCamRotY((r) => Math.max(-45, Math.min(45, r + dx * 0.35)));
                setCamRotX((r) => Math.max(-20, Math.min(25, r - dy * 0.25)));
              }}
              onMouseUp={() => {
                isDraggingCamRef.current = false;
              }}
              onMouseLeave={() => {
                isDraggingCamRef.current = false;
              }}
            >
              {/* Top HUD */}
              <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
                <div className="bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-teal-400 font-bold">
                    Sebatian Ion Terhasil
                  </div>
                  <div className="text-xs font-bold text-white mt-0.5">
                    {salt ? `${salt.saltName} (${salt.formula}) · Pepejal ${salt.solidColorName}` : '—'}
                  </div>
                </div>

                {hasDropped && salt && (
                  <div
                    className={`backdrop-blur-md border rounded-xl px-3 py-2 text-right ${
                      effectiveSolubleNow
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                    }`}
                  >
                    <div className="text-[10px] uppercase tracking-wider font-bold flex items-center justify-end gap-1">
                      {effectiveSolubleNow ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-400" />
                      )}
                      <span>{effectiveSolubleNow ? 'LARUT DALAM AIR' : 'TAK TERLARUTKAN'}</span>
                    </div>
                    <div className="text-[11px] font-semibold mt-0.5">
                      {effectiveSolubleNow ? `Larutan ${salt.aqueousColorName}` : `Mendakan ${salt.solidColorName}`}
                    </div>
                  </div>
                )}
              </div>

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

              <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-900/75 border border-slate-700/70 text-[10px] text-slate-300 flex items-center gap-1.5 pointer-events-none">
                <Move className="w-3 h-3 text-teal-400" />
                <span>Cubit kaca jam & seret ke bikar air (atau klik pepejal pada kaca jam)</span>
              </div>
            </div>

            {/* Rule Explanation Card */}
            {salt && (
              <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-teal-400">
                    {salt.ruleTag}
                  </span>
                  <span className="text-[10px] text-slate-400">{salt.ruleMnemonic}</span>
                </div>
                <p className="text-slate-200 leading-relaxed">{salt.explanation}</p>
              </div>
            )}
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
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-600 hover:from-teal-400 hover:to-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition cursor-pointer disabled:opacity-60"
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
                    <div className="w-11 h-11 rounded-2xl bg-slate-800 border border-slate-700 mx-auto flex items-center justify-center text-teal-400">
                      <Hand className="w-5 h-5" />
                    </div>
                    <p className="text-xs text-slate-300 font-medium">
                      Tekan <strong>Aktifkan Kamera</strong> untuk mencubit garam dari kaca jam dan menyeretnya ke dalam bikar air!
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
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900/80 backdrop-blur-xs text-[11px] font-bold text-teal-300 border border-slate-700">
                      {isGrabbingSalt
                        ? '🤏 Memegang Garam — Gerak ke Kanan & Lepas!'
                        : activeGesture === 'pinch'
                        ? '🤏 Cubit di Kaca Jam (Kiri)'
                        : activeGesture === 'swirl'
                        ? '👋 Mengacau Rod Kaca'
                        : activeGesture === 'point'
                        ? '☝️ Tukar Suhu Air'
                        : '✋ Gerakkan Tangan'}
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
              <div className="text-[11px] font-bold uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Panduan Gerakan Tangan</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-xs">
                <div
                  className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between ${
                    isGrabbingSalt || activeGesture === 'pinch'
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-300'
                  }`}
                >
                  <span>🤏 <strong>Cubit Kiri → Seret Kanan → Lepas</strong></span>
                  <span className="text-[11px] opacity-80">Drag Garam ke Bikar</span>
                </div>
                <div
                  className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between ${
                    activeGesture === 'swirl'
                      ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-300'
                  }`}
                >
                  <span>👋 <strong>Goyang Tangan Kiri-Kanan</strong></span>
                  <span className="text-[11px] opacity-80">Kacau Rod Kaca</span>
                </div>
                <div
                  className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between ${
                    activeGesture === 'point'
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-300'
                  }`}
                >
                  <span>☝️ <strong>1 Jari Telunjuk Ke Atas</strong></span>
                  <span className="text-[11px] opacity-80">Air Bilik ↔ Air Panas</span>
                </div>
              </div>
            </div>

            {/* Fallback Controls */}
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-3 space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Kawalan Sandaran (Tanpa Kamera)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={dropSaltIntoBeaker}
                  disabled={hasDropped}
                  className="py-2 px-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 border border-teal-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Droplets className="w-3.5 h-3.5" />
                  <span>Uji di Bikar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsStirring(true);
                    setTimeout(() => setIsStirring(false), 800);
                  }}
                  disabled={!hasDropped}
                  className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-600 text-slate-200 text-[11px] font-bold cursor-pointer"
                >
                  Kacau
                </button>
                <button
                  type="button"
                  onClick={() => setIsHotWater((v) => !v)}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    isHotWater
                      ? 'bg-amber-600 border-amber-400 text-white'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>{isHotWater ? 'Air Panas' : 'Air Bilik'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
