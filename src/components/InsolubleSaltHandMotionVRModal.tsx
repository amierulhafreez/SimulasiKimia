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
  Flame,
  Droplets,
  Info,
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

// Pilihan utama Kation & Anion KSSM untuk paparan pentas Hand Motion
const FEATURED_CATION_IDS = ['na', 'k', 'nh4', 'ca', 'mg', 'cu2', 'fe2', 'fe3', 'pb2', 'ba', 'ag'];
const FEATURED_ANION_IDS = ['no3', 'cl', 'so4', 'co3', 'i'];

type GrabbedItem =
  | { type: 'cation'; id: string; label: string }
  | { type: 'anion'; id: string; label: string }
  | { type: 'salt'; formula: string; hex: string }
  | null;

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const InsolubleSaltHandMotionVRModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const [selectedCationId, setSelectedCationId] = useState<string | null>(null);
  const [selectedAnionId, setSelectedAnionId] = useState<string | null>(null);
  const [hasDropped, setHasDropped] = useState<boolean>(false);
  const [isHotWater, setIsHotWater] = useState<boolean>(false);
  const [isStirring, setIsStirring] = useState<boolean>(false);
  const [vrStereoMode, setVrStereoMode] = useState<boolean>(false);

  // Hand-cursor, hover target & grabbed item
  const [cursorVisible, setCursorVisible] = useState<boolean>(false);
  const [hoveredTarget, setHoveredTarget] = useState<string | null>(null);
  const [grabbedItem, setGrabbedItem] = useState<GrabbedItem>(null);

  // Webcam & MediaPipe HandLandmarker states
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraLoading, setCameraLoading] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [handDetected, setHandDetected] = useState<boolean>(false);
  const [activeGesture, setActiveGesture] = useState<'none' | 'pinch' | 'point' | 'swirl'>('none');
  const [pinchRatio, setPinchRatio] = useState<number>(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const cursorElRef = useRef<HTMLDivElement | null>(null);
  const smoothCursorRef = useRef<{ x: number; y: number } | null>(null);
  const targetCursorRef = useRef<{ x: number; y: number } | null>(null);
  const lastRafTimeRef = useRef<number>(performance.now());
  const lastHoveredRef = useRef<string | null>(null);
  const stickyTargetRef = useRef<string | null>(null);
  const stickyTargetTimeRef = useRef<number>(0);
  const lastPinchRatioRef = useRef<number>(0);
  const isPinchingRef = useRef<boolean>(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handLandmarkerRef = useRef<any>(null);
  const rafRef = useRef<number | null>(null);
  const lastWristXRef = useRef<number | null>(null);
  const swirlCooldownRef = useRef<number>(0);
  const pointCooldownRef = useRef<number>(0);
  const pinchFramesRef = useRef<number>(0);
  const grabbedRef = useRef<GrabbedItem>(null);
  const saltRef = useRef<SaltSynthesisResult | null>(null);
  const hasDroppedRef = useRef<boolean>(false);

  const featuredCations = useMemo(
    () => SALT_CATIONS.filter((c) => FEATURED_CATION_IDS.includes(c.id)),
    []
  );
  const featuredAnions = useMemo(
    () => SALT_ANIONS.filter((a) => FEATURED_ANION_IDS.includes(a.id)),
    []
  );

  const salt: SaltSynthesisResult | null = useMemo(() => {
    if (!selectedCationId || !selectedAnionId) return null;
    return synthesizeSalt(selectedCationId, selectedAnionId);
  }, [selectedCationId, selectedAnionId]);

  useEffect(() => {
    saltRef.current = salt;
  }, [salt]);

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
    setCursorVisible(false);
    smoothCursorRef.current = null;
    targetCursorRef.current = null;
    lastHoveredRef.current = null;
    isPinchingRef.current = false;
    setHoveredTarget(null);
    setGrabbedItem(null);
    grabbedRef.current = null;
    setIsStirring(false);
  }, []);

  useEffect(() => {
    if (!isOpen) stopCamera();
    return () => stopCamera();
  }, [isOpen, stopCamera]);

  const dropSaltIntoBeaker = useCallback(() => {
    if (!saltRef.current) return;
    setHasDropped(true);
    setGrabbedItem(null);
    grabbedRef.current = null;
    setIsStirring(true);
    setTimeout(() => setIsStirring(false), 750);
    analytics.recordSimulationClick(SIM_ID, 2);
    confetti({
      particleCount: 50,
      spread: 55,
      origin: { y: 0.6 },
    });
  }, []);

  const handleSelectCation = (id: string) => {
    setSelectedCationId(id);
    setHasDropped(false);
  };

  const handleSelectAnion = (id: string) => {
    setSelectedAnionId(id);
    setHasDropped(false);
  };

  const handleReset = () => {
    setSelectedCationId(null);
    setSelectedAnionId(null);
    setHasDropped(false);
    setIsHotWater(false);
    setIsStirring(false);
    setGrabbedItem(null);
    grabbedRef.current = null;
  };

  // Hit-test stage elements under the mirrored hand cursor (0..100%) with generous 22px proximity fallback
  const getTargetAtCursor = (cursorX: number, cursorY: number) => {
    const stageEl = stageRef.current;
    if (!stageEl) return null;
    const rect = stageEl.getBoundingClientRect();
    const cx = rect.left + (cursorX / 100) * rect.width;
    const cy = rect.top + (cursorY / 100) * rect.height;

    const offsets: [number, number][] = [
      [0, 0],
      [-18, 0], [18, 0], [0, -18], [0, 18],
      [-16, -16], [16, -16], [-16, 16], [16, 16],
    ];
    for (const [ox, oy] of offsets) {
      const els = document.elementsFromPoint(cx + ox, cy + oy);
      for (const el of els) {
        const target = (el as HTMLElement).dataset?.handTarget;
        if (target) return target;
      }
    }
    return null;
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
      lastRafTimeRef.current = performance.now();
      const detectFrame = () => {
        const video = videoRef.current;
        const canvas = overlayCanvasRef.current;
        const landmarker = handLandmarkerRef.current;

        if (!video || !canvas || !landmarker || !streamRef.current) return;

        // 60-120fps GPU-composited cursor interpolation (decoupled from 30fps webcam frame rate)
        const rafNow = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (rafNow - lastRafTimeRef.current) / 1000));
        lastRafTimeRef.current = rafNow;

        if (targetCursorRef.current && cursorElRef.current && stageRef.current) {
          const targetPt = targetCursorRef.current;
          const prevPt = smoothCursorRef.current || targetPt;
          const dist = Math.hypot(targetPt.x - prevPt.x, targetPt.y - prevPt.y);
          // Speed-adaptive damping: rock-steady when hovering, instant when moving fast
          const speed = dist < 0.8 ? 10 : dist < 3.0 ? 20 : 32;
          const alpha = 1 - Math.exp(-speed * dt);
          const nextX = prevPt.x + alpha * (targetPt.x - prevPt.x);
          const nextY = prevPt.y + alpha * (targetPt.y - prevPt.y);
          smoothCursorRef.current = { x: nextX, y: nextY };

          const stageRect = stageRef.current.getBoundingClientRect();
          const px = (nextX / 100) * stageRect.width;
          const py = (nextY / 100) * stageRect.height;
          cursorElRef.current.style.transform = `translate3d(${px}px, ${py}px, 0) translate(-50%, -50%)`;
        }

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
                setCursorVisible(false);
                smoothCursorRef.current = null;
                targetCursorRef.current = null;
                isPinchingRef.current = false;
                if (lastHoveredRef.current !== null) {
                  lastHoveredRef.current = null;
                  setHoveredTarget(null);
                }
                setActiveGesture('none');
                setIsStirring(false);
                pinchFramesRef.current = 0;
              } else {
                setHandDetected(true);
                setCursorVisible(true);
                let detectedPinch = false;
                let detectedPoint = false;
                let detectedSwirl = false;

                // Track index fingertip (landmarks[8]) with active-zone gain (0.12..0.88 -> 2%..98%)
                const rawMirroredX = 1 - indexTip.x;
                const rawY = indexTip.y;
                const mappedX = Math.max(2, Math.min(98, ((rawMirroredX - 0.12) / 0.76) * 96 + 2));
                const mappedY = Math.max(4, Math.min(96, ((rawY - 0.12) / 0.76) * 92 + 4));

                targetCursorRef.current = { x: mappedX, y: mappedY };
                const cursorX = smoothCursorRef.current ? smoothCursorRef.current.x : mappedX;
                const cursorY = smoothCursorRef.current ? smoothCursorRef.current.y : mappedY;

                const now = performance.now();
                const target = getTargetAtCursor(cursorX, cursorY);
                if (target) {
                  stickyTargetRef.current = target;
                  stickyTargetTimeRef.current = now;
                }
                if (target !== lastHoveredRef.current) {
                  lastHoveredRef.current = target;
                  setHoveredTarget(target);
                }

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

                // Aspect-ratio corrected pinch distance vs palm size
                const aspect = canvas.width / (canvas.height || 1);
                const pxPalm = Math.hypot((midMcp.x - wrist.x) * aspect, midMcp.y - wrist.y) || 0.2;
                const pxPinch = Math.hypot((thumb.x - indexTip.x) * aspect, thumb.y - indexTip.y);
                const normPinch = pxPinch / pxPalm;
                const nextRatio = Math.max(0, Math.min(100, Math.round((1 - normPinch / 0.95) * 100)));
                if (Math.abs(nextRatio - lastPinchRatioRef.current) >= 4) {
                  lastPinchRatioRef.current = nextRatio;
                  setPinchRatio(nextRatio);
                }

                // Instant 1-frame pinch engage (<0.48) with generous hold hysteresis (<0.56)
                const pinchThreshold = isPinchingRef.current ? 0.56 : 0.48;
                if (normPinch < pinchThreshold) {
                  pinchFramesRef.current += 1;
                  detectedPinch = true;
                  isPinchingRef.current = true;
                  const mx = ((1 - thumb.x) + (1 - indexTip.x)) * 0.5 * canvas.width;
                  const my = (thumb.y + indexTip.y) * 0.5 * canvas.height;
                  ctx.strokeStyle = '#22c55e';
                  ctx.lineWidth = 3;
                  ctx.beginPath();
                  ctx.arc(mx, my, 14, 0, Math.PI * 2);
                  ctx.stroke();
                } else {
                  pinchFramesRef.current = 0;
                  isPinchingRef.current = false;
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

                const grabTarget =
                  target || (now - stickyTargetTimeRef.current < 350 ? stickyTargetRef.current : null);

                if (detectedPinch) {
                  setActiveGesture('pinch');
                  if (!grabbedRef.current && grabTarget) {
                    if (grabTarget.startsWith('cation:')) {
                      const cId = grabTarget.replace('cation:', '');
                      const cObj = SALT_CATIONS.find((c) => c.id === cId);
                      if (cObj) {
                        const item: GrabbedItem = { type: 'cation', id: cId, label: cObj.symbolUnicode };
                        grabbedRef.current = item;
                        setGrabbedItem(item);
                      }
                    } else if (grabTarget.startsWith('anion:')) {
                      const aId = grabTarget.replace('anion:', '');
                      const aObj = SALT_ANIONS.find((a) => a.id === aId);
                      if (aObj) {
                        const item: GrabbedItem = { type: 'anion', id: aId, label: aObj.symbolUnicode };
                        grabbedRef.current = item;
                        setGrabbedItem(item);
                      }
                    } else if (grabTarget === 'watchglass' && saltRef.current && !hasDroppedRef.current) {
                      const item: GrabbedItem = {
                        type: 'salt',
                        formula: saltRef.current.formula,
                        hex: saltRef.current.solidHex,
                      };
                      grabbedRef.current = item;
                      setGrabbedItem(item);
                    }
                  }
                } else {
                  if (grabbedRef.current) {
                    const currentGrab = grabbedRef.current;
                    if (currentGrab.type === 'cation') {
                      if (target === 'watchglass' || target === `cation:${currentGrab.id}` || cursorX >= 30) {
                        handleSelectCation(currentGrab.id);
                      }
                    } else if (currentGrab.type === 'anion') {
                      if (target === 'watchglass' || target === `anion:${currentGrab.id}` || cursorX >= 30) {
                        handleSelectAnion(currentGrab.id);
                      }
                    } else if (currentGrab.type === 'salt') {
                      if (target === 'beaker' || cursorX >= 58) {
                        dropSaltIntoBeaker();
                      }
                    }
                    grabbedRef.current = null;
                    setGrabbedItem(null);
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
              setCursorVisible(false);
              smoothCursorRef.current = null;
              targetCursorRef.current = null;
              isPinchingRef.current = false;
              if (lastHoveredRef.current !== null) {
                lastHoveredRef.current = null;
                setHoveredTarget(null);
              }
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
          ? 'Akses kamera ditolak. Sila benarkan kebenaran kamera atau klik/seret terus pada skrin.'
          : 'Kamera tidak dapat dikesan. Anda masih boleh klik ion & seret garam ke dalam bikar.'
      );
    }
  };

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
                Seret Kation & Anion ke Kaca Jam → Seret Garam Terhasil ke Bikar Air untuk uji keterlarutan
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
          {/* LEFT 8 COLS: Interactive Hand-Motion Stage (Ions + Watch Glass + Beaker) */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            <div
              ref={stageRef}
              className={`relative rounded-2xl bg-gradient-to-b from-slate-950 via-slate-900 to-teal-950/40 border border-slate-700/80 p-3 sm:p-4 overflow-hidden ${
                vrStereoMode ? 'ring-2 ring-indigo-500/60' : ''
              }`}
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
                {/* ZONE 1 (4 cols): Pilihan Kation & Anion */}
                <div className="md:col-span-4 flex flex-col gap-2.5">
                  {/* Kation */}
                  <div className="bg-slate-900/80 border border-slate-700/80 rounded-xl p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-teal-400 mb-1.5">
                      1. Pilih / Seret Kation (+)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {featuredCations.map((c) => {
                        const isSelected = selectedCationId === c.id;
                        const isHovered = hoveredTarget === `cation:${c.id}`;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            data-hand-target={`cation:${c.id}`}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/plain', `cation:${c.id}`);
                            }}
                            onClick={() => handleSelectCation(c.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-grab active:cursor-grabbing ${
                              isSelected
                                ? 'bg-teal-600 text-white border-teal-300 shadow-md'
                                : isHovered
                                ? 'bg-teal-500/30 text-teal-200 border-teal-400 scale-105'
                                : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-teal-500/60'
                            }`}
                          >
                            {c.symbolUnicode}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Anion */}
                  <div className="bg-slate-900/80 border border-slate-700/80 rounded-xl p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-400 mb-1.5">
                      2. Pilih / Seret Anion (−)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {featuredAnions.map((a) => {
                        const isSelected = selectedAnionId === a.id;
                        const isHovered = hoveredTarget === `anion:${a.id}`;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            data-hand-target={`anion:${a.id}`}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/plain', `anion:${a.id}`);
                            }}
                            onClick={() => handleSelectAnion(a.id)}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-grab active:cursor-grabbing ${
                              isSelected
                                ? 'bg-cyan-600 text-white border-cyan-300 shadow-md'
                                : isHovered
                                ? 'bg-cyan-500/30 text-cyan-200 border-cyan-400 scale-105'
                                : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-cyan-500/60'
                            }`}
                          >
                            {a.symbolUnicode}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* ZONE 2 (4 cols): Kaca Jam Sintesis Garam + Maklumat Garam Terhasil */}
                <div
                  data-hand-target="watchglass"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const payload = e.dataTransfer.getData('text/plain');
                    if (payload.startsWith('cation:')) {
                      handleSelectCation(payload.replace('cation:', ''));
                    } else if (payload.startsWith('anion:')) {
                      handleSelectAnion(payload.replace('anion:', ''));
                    }
                  }}
                  className={`md:col-span-4 rounded-xl border-2 p-3 flex flex-col items-center justify-between transition ${
                    hoveredTarget === 'watchglass'
                      ? 'border-teal-400 bg-teal-950/40'
                      : 'border-slate-700/80 bg-slate-900/60'
                  }`}
                >
                  <div className="w-full flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <span>Kaca Jam (Sebatian Ion)</span>
                    <span className="text-teal-400">
                      {selectedCationId ? SALT_CATIONS.find((c) => c.id === selectedCationId)?.symbolUnicode : '?'} +{' '}
                      {selectedAnionId ? SALT_ANIONS.find((a) => a.id === selectedAnionId)?.symbolUnicode : '?'}
                    </span>
                  </div>

                  {/* Visual Watch Glass & Salt */}
                  <div
                    data-hand-target="watchglass"
                    draggable={Boolean(salt && !hasDropped)}
                    onDragStart={(e) => {
                      if (salt) e.dataTransfer.setData('text/plain', `salt:${salt.formula}`);
                    }}
                    className={`my-2 w-full flex flex-col items-center justify-center py-3 rounded-xl ${
                      salt && !hasDropped ? 'cursor-grab active:cursor-grabbing' : ''
                    }`}
                  >
                    <svg viewBox="0 0 160 95" className="w-36 h-22 pointer-events-none">
                      <path
                        d="M 15 68 Q 80 94 145 68"
                        fill="rgba(226,232,240,0.22)"
                        stroke="#94a3b8"
                        strokeWidth="2.5"
                      />
                      <ellipse cx="80" cy="68" rx="65" ry="7" fill="none" stroke="#cbd5e1" strokeWidth="1.2" opacity="0.6" />
                      {salt && !hasDropped && (
                        <g>
                          <path
                            d="M 52 69 Q 66 36 80 34 Q 94 36 108 69 Z"
                            fill={salt.solidHex}
                            stroke="#94a3b8"
                            strokeWidth="1.2"
                          />
                          <circle cx="72" cy="52" r="3" fill="#ffffff" opacity="0.35" />
                        </g>
                      )}
                    </svg>

                    {salt ? (
                      <div className="text-center mt-1 space-y-0.5 pointer-events-none">
                        <div className="text-base font-extrabold text-white">{salt.formula}</div>
                        <div className="text-xs font-semibold text-teal-300">{salt.saltName}</div>
                        <div className="text-[11px] text-slate-300">
                          Pepejal: <span className="font-semibold text-white">{salt.solidColorName}</span>
                        </div>
                        {!hasDropped && (
                          <div className="mt-1.5 inline-block px-2 py-0.5 rounded-full bg-teal-500/20 border border-teal-400/40 text-[10px] font-bold text-teal-200">
                            Cubit & seret ke bikar →
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-center text-[11px] text-slate-400 px-2 pointer-events-none">
                        Pilih atau seret <strong>1 Kation</strong> & <strong>1 Anion</strong> ke sini untuk menghasilkan garam.
                      </div>
                    )}
                  </div>

                  {salt && !hasDropped && (
                    <button
                      type="button"
                      onClick={dropSaltIntoBeaker}
                      className="w-full py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                    >
                      <Droplets className="w-3.5 h-3.5" />
                      <span>Masukkan ke Bikar Air</span>
                    </button>
                  )}
                </div>

                {/* ZONE 3 (4 cols): Bikar Berisi Air */}
                <div
                  data-hand-target="beaker"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const payload = e.dataTransfer.getData('text/plain');
                    if (payload.startsWith('salt:') && salt) {
                      dropSaltIntoBeaker();
                    }
                  }}
                  className={`md:col-span-4 rounded-xl border-2 p-3 flex flex-col items-center justify-between transition ${
                    hoveredTarget === 'beaker'
                      ? 'border-cyan-400 bg-cyan-950/40'
                      : 'border-slate-700/80 bg-slate-900/60'
                  }`}
                >
                  <div className="w-full flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <span>Bikar Berisi Air</span>
                    <span className={isHotWater ? 'text-amber-400' : 'text-sky-400'}>
                      {isHotWater ? '80 °C (Panas)' : '25 °C (Bilik)'}
                    </span>
                  </div>

                  <svg viewBox="0 0 180 185" className="w-40 h-40 my-1 pointer-events-none">
                    <defs>
                      <linearGradient id="miniBeakerGlass" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
                        <stop offset="40%" stopColor="#38bdf8" stopOpacity="0.1" />
                        <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.3" />
                      </linearGradient>
                    </defs>

                    {isHotWater && (
                      <g transform="translate(90, 166)">
                        <path d="M -14 12 Q 0 -12 14 12 Z" fill="#f97316" opacity="0.85" />
                        <path d="M -7 12 Q 0 -2 7 12 Z" fill="#fde047" />
                      </g>
                    )}

                    <rect
                      x="25"
                      y="20"
                      width="130"
                      height="144"
                      rx="8"
                      fill="url(#miniBeakerGlass)"
                      stroke="#7dd3fc"
                      strokeWidth="2.2"
                    />
                    <rect
                      x="28"
                      y="62"
                      width="124"
                      height="99"
                      rx="4"
                      fill={
                        hasDropped && effectiveSolubleNow && salt && salt.aqueousOpacity > 0
                          ? salt.aqueousHex
                          : '#38bdf8'
                      }
                      fillOpacity={
                        hasDropped && effectiveSolubleNow && salt && salt.aqueousOpacity > 0
                          ? Math.max(0.38, salt.aqueousOpacity)
                          : 0.28
                      }
                      style={{ transition: 'fill 450ms ease, fill-opacity 450ms ease' }}
                    />
                    <path d="M 28 62 Q 90 67 152 62" fill="none" stroke="#bae6fd" strokeWidth="1.8" />

                    {/* Undissolved Precipitate */}
                    {hasDropped && !effectiveSolubleNow && salt && (
                      <path
                        d="M 42 159 Q 66 135 90 139 Q 114 135 138 159 Z"
                        fill={salt.precipitateHex}
                        stroke="#94a3b8"
                        strokeWidth="1"
                      />
                    )}

                    {/* Glass Stirring Rod */}
                    {hasDropped && (
                      <line
                        x1={isStirring ? '100' : '90'}
                        y1="4"
                        x2={isStirring ? '80' : '90'}
                        y2="146"
                        stroke="#e0f2fe"
                        strokeWidth="4"
                        strokeLinecap="round"
                        opacity="0.85"
                        style={{ transition: 'all 120ms ease-in-out' }}
                      />
                    )}
                  </svg>

                  <div className="w-full grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={!hasDropped}
                      onClick={() => {
                        setIsStirring(true);
                        setTimeout(() => setIsStirring(false), 750);
                      }}
                      className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-45 border border-slate-600 text-[11px] font-bold text-slate-200 cursor-pointer"
                    >
                      Kacau
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsHotWater((v) => !v)}
                      className={`py-1.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                        isHotWater
                          ? 'bg-amber-600 border-amber-400 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200'
                      }`}
                    >
                      <Flame className="w-3 h-3" />
                      <span>{isHotWater ? 'Air Panas' : 'Air Bilik'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Floating Hand Motion Cursor on Stage (60-120fps GPU translate3d interpolation) */}
              {cameraActive && cursorVisible && (
                <div
                  ref={cursorElRef}
                  className="absolute left-0 top-0 z-40 pointer-events-none will-change-transform"
                  style={{ transform: 'translate3d(200px, 160px, 0) translate(-50%, -50%)' }}
                >
                  <div
                    className={`w-11 h-11 rounded-full border-2 backdrop-blur-xs flex items-center justify-center shadow-lg transition-transform duration-150 ${
                      grabbedItem
                        ? 'bg-emerald-500/45 border-emerald-300 scale-115 shadow-emerald-500/30'
                        : activeGesture === 'pinch'
                        ? 'bg-cyan-500/45 border-cyan-300 scale-95'
                        : 'bg-white/15 border-white/85'
                    }`}
                  >
                    <Hand className="w-4 h-4 text-white" />
                  </div>
                  {grabbedItem && (
                    <div className="mt-1 px-2 py-0.5 rounded-full bg-slate-950/90 border border-teal-400 text-[10px] font-extrabold text-teal-200 whitespace-nowrap text-center shadow-md">
                      {grabbedItem.type === 'salt' ? grabbedItem.formula : grabbedItem.label}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Additional Salt Info Card — ONLY shown AFTER salt is dropped into the water beaker */}
            {hasDropped && salt ? (
              <div
                className={`rounded-2xl border p-3.5 space-y-2 transition-all ${
                  effectiveSolubleNow
                    ? 'bg-emerald-950/40 border-emerald-500/50'
                    : 'bg-rose-950/40 border-rose-500/50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {effectiveSolubleNow ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                    )}
                    <div>
                      <div className="text-sm font-extrabold text-white">
                        {salt.saltName} ({salt.formula}) —{' '}
                        <span className={effectiveSolubleNow ? 'text-emerald-300' : 'text-rose-300'}>
                          {effectiveSolubleNow ? 'LARUT dalam Air' : 'TIDAK LARUT dalam Air'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {salt.ruleTag} · {salt.ruleMnemonic}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-200">
                      Pepejal: <strong>{salt.solidColorName}</strong>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-200">
                      Akueus: <strong>{effectiveSolubleNow ? salt.aqueousColorName : 'Tiada (Mendakan)'}</strong>
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed bg-slate-900/60 rounded-xl p-2.5 border border-slate-700/60">
                  {salt.explanation}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-3 flex items-center gap-2.5 text-xs text-slate-400">
                <Info className="w-4 h-4 text-teal-400 shrink-0" />
                <span>
                  Maklumat keterlarutan terperinci, warna larutan akueus dan peraturan KSSM akan dipaparkan di sini selepas garam dimasukkan ke dalam bikar berisi air.
                </span>
              </div>
            )}
          </div>

          {/* RIGHT 4 COLS: Webcam Hand Motion & Gesture Guide */}
          <div className="lg:col-span-4 flex flex-col gap-3">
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
                      Aktifkan kamera untuk gerakkan kursor tangan, pilih Kation & Anion, dan seret garam ke dalam bikar air.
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
                      {grabbedItem
                        ? `🤏 Memegang ${grabbedItem.type === 'salt' ? grabbedItem.formula : grabbedItem.label}`
                        : activeGesture === 'pinch'
                        ? '🤏 Cubit'
                        : activeGesture === 'swirl'
                        ? '👋 Kacau Rod Kaca'
                        : activeGesture === 'point'
                        ? '☝️ Tukar Suhu Air'
                        : '✋ Arah Kursor'}
                    </span>
                    <span className="px-2 py-1 rounded-lg bg-slate-900/80 text-[10px] font-mono text-slate-300 border border-slate-700">
                      Pinch: {pinchRatio}%
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Gesture Guide */}
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-teal-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Panduan Gerakan Tangan</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-xs">
                <div className="px-2.5 py-1.5 rounded-xl border bg-slate-900/60 border-slate-700/60 text-slate-300 flex items-center justify-between">
                  <span>🤏 <strong>Cubit Ion → Seret ke Kaca Jam</strong></span>
                  <span className="text-[11px] opacity-80">Bina Garam</span>
                </div>
                <div className="px-2.5 py-1.5 rounded-xl border bg-slate-900/60 border-slate-700/60 text-slate-300 flex items-center justify-between">
                  <span>🤏 <strong>Cubit Garam → Seret ke Bikar</strong></span>
                  <span className="text-[11px] opacity-80">Uji Larut</span>
                </div>
                <div className="px-2.5 py-1.5 rounded-xl border bg-slate-900/60 border-slate-700/60 text-slate-300 flex items-center justify-between">
                  <span>👋 <strong>Goyang Tangan Kiri-Kanan</strong></span>
                  <span className="text-[11px] opacity-80">Kacau Bikar</span>
                </div>
                <div className="px-2.5 py-1.5 rounded-xl border bg-slate-900/60 border-slate-700/60 text-slate-300 flex items-center justify-between">
                  <span>☝️ <strong>1 Jari Telunjuk Ke Atas</strong></span>
                  <span className="text-[11px] opacity-80">Air Panas</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
