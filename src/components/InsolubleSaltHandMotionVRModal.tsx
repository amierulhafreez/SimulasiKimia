import React, { useState, useEffect, useRef, useCallback } from 'react';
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
  Move,
  Filter,
  Droplets,
} from 'lucide-react';
import { analytics } from '../services/analytics';

interface SaltPrepRecipe {
  id: string;
  saltFormula: string;
  saltName: string;
  precipitateColorName: string;
  precipitateHex: string;
  solution1Label: string;
  solution1Color: string;
  solution2Label: string;
  solution2Color: string;
  chemicalEq: string;
  ionicEq: string;
}

const SALT_RECIPES: SaltPrepRecipe[] = [
  {
    id: 'pbi2',
    saltFormula: 'PbI₂',
    saltName: 'Plumbum(II) iodida',
    precipitateColorName: 'Mendakan Kuning',
    precipitateHex: '#facc15',
    solution1Label: 'Pb(NO₃)₂(ak)',
    solution1Color: '#bae6fd',
    solution2Label: 'KI(ak)',
    solution2Color: '#bae6fd',
    chemicalEq: 'Pb(NO₃)₂(ak) + 2KI(ak) → PbI₂(p) + 2KNO₃(ak)',
    ionicEq: 'Pb²⁺(ak) + 2I⁻(ak) → PbI₂(p)',
  },
  {
    id: 'baso4',
    saltFormula: 'BaSO₄',
    saltName: 'Barium sulfat',
    precipitateColorName: 'Mendakan Putih',
    precipitateHex: '#f8fafc',
    solution1Label: 'BaCl₂(ak)',
    solution1Color: '#bae6fd',
    solution2Label: 'Na₂SO₄(ak)',
    solution2Color: '#bae6fd',
    chemicalEq: 'BaCl₂(ak) + Na₂SO₄(ak) → BaSO₄(p) + 2NaCl(ak)',
    ionicEq: 'Ba²⁺(ak) + SO₄²⁻(ak) → BaSO₄(p)',
  },
  {
    id: 'agcl',
    saltFormula: 'AgCl',
    saltName: 'Argentum klorida',
    precipitateColorName: 'Mendakan Putih',
    precipitateHex: '#f1f5f9',
    solution1Label: 'AgNO₃(ak)',
    solution1Color: '#bae6fd',
    solution2Label: 'NaCl(ak)',
    solution2Color: '#bae6fd',
    chemicalEq: 'AgNO₃(ak) + NaCl(ak) → AgCl(p) + NaNO₃(ak)',
    ionicEq: 'Ag⁺(ak) + Cl⁻(ak) → AgCl(p)',
  },
  {
    id: 'cuco3',
    saltFormula: 'CuCO₃',
    saltName: 'Kuprum(II) karbonat',
    precipitateColorName: 'Mendakan Hijau',
    precipitateHex: '#22c55e',
    solution1Label: 'CuSO₄(ak)',
    solution1Color: '#38bdf8',
    solution2Label: 'Na₂CO₃(ak)',
    solution2Color: '#bae6fd',
    chemicalEq: 'CuSO₄(ak) + Na₂CO₃(ak) → CuCO₃(p) + Na₂SO₄(ak)',
    ionicEq: 'Cu²⁺(ak) + CO₃²⁻(ak) → CuCO₃(p)',
  },
  {
    id: 'pbso4',
    saltFormula: 'PbSO₄',
    saltName: 'Plumbum(II) sulfat',
    precipitateColorName: 'Mendakan Putih',
    precipitateHex: '#f8fafc',
    solution1Label: 'Pb(NO₃)₂(ak)',
    solution1Color: '#bae6fd',
    solution2Label: 'Na₂SO₄(ak)',
    solution2Color: '#bae6fd',
    chemicalEq: 'Pb(NO₃)₂(ak) + Na₂SO₄(ak) → PbSO₄(p) + 2NaNO₃(ak)',
    ionicEq: 'Pb²⁺(ak) + SO₄²⁻(ak) → PbSO₄(p)',
  },
];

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
  const [recipeId, setRecipeId] = useState<string>('pbi2');
  const recipe = SALT_RECIPES.find((r) => r.id === recipeId) || SALT_RECIPES[0];

  // Progress states: pourProgress (0..100), isPouring, isStirring, hasStirred, isFiltered
  const [pourProgress, setPourProgress] = useState<number>(0);
  const [isPouring, setIsPouring] = useState<boolean>(false);
  const [isStirring, setIsStirring] = useState<boolean>(false);
  const [hasStirred, setHasStirred] = useState<boolean>(false);
  const [isFiltered, setIsFiltered] = useState<boolean>(false);
  const [vrStereoMode, setVrStereoMode] = useState<boolean>(false);

  // 3D Camera look-around angles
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

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handLandmarkerRef = useRef<any>(null);
  const rafRef = useRef<number | null>(null);
  const lastWristXRef = useRef<number | null>(null);
  const swirlCooldownRef = useRef<number>(0);
  const pinchFramesRef = useRef<number>(0);
  const celebratedRef = useRef<boolean>(false);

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
    setIsPouring(false);
    setIsStirring(false);
  }, []);

  useEffect(() => {
    if (!isOpen) stopCamera();
    return () => stopCamera();
  }, [isOpen, stopCamera]);

  // Pouring loop when pinch is held
  useEffect(() => {
    if (!isOpen || !isPouring || isFiltered) return;
    const timer = setInterval(() => {
      setPourProgress((prev) => {
        if (prev >= 100) {
          setIsPouring(false);
          return 100;
        }
        return Math.min(100, prev + 4);
      });
    }, 90);
    return () => clearInterval(timer);
  }, [isOpen, isPouring, isFiltered]);

  // Mark stirred when swirling occurs after pouring
  useEffect(() => {
    if (isStirring && pourProgress >= 100 && !hasStirred) {
      setHasStirred(true);
    }
  }, [isStirring, pourProgress, hasStirred]);

  // Celebrate when filtered
  useEffect(() => {
    if (isFiltered && !celebratedRef.current) {
      celebratedRef.current = true;
      analytics.recordSimulationClick(SIM_ID, 2);
      confetti({
        particleCount: 75,
        spread: 65,
        origin: { y: 0.55 },
      });
    }
  }, [isFiltered]);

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

  const handleReset = (newRecipeId?: string) => {
    if (newRecipeId) setRecipeId(newRecipeId);
    setPourProgress(0);
    setIsPouring(false);
    setIsStirring(false);
    setHasStirred(false);
    setIsFiltered(false);
    celebratedRef.current = false;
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
                setActiveGesture('none');
                setIsPouring(false);
                setIsStirring(false);
                pinchFramesRef.current = 0;
              } else {
                setHandDetected(true);
                let detectedPinch = false;
                let detectedPoint = false;
                let detectedSwirl = false;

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

                if (normPinch < 0.34) {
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
                if (detectedPinch) {
                  setActiveGesture('pinch');
                  setIsPouring(true);
                } else {
                  setIsPouring(false);
                  if (detectedPoint) {
                    setActiveGesture('point');
                    setPourProgress((currentPour) => {
                      if (currentPour >= 100) {
                        setIsFiltered(true);
                      }
                      return currentPour;
                    });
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
              setActiveGesture('none');
              setIsPouring(false);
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
          ? 'Akses kamera ditolak. Sila benarkan kebenaran kamera atau guna kawalan sandaran di bawah.'
          : 'Kamera tidak dapat dikesan. Anda masih boleh mencuba mod 3D/VR dengan kawalan sandaran.'
      );
    }
  };

  // Current step text
  const currentStepLabel = isFiltered
    ? `Selesai! Mendakan ${recipe.saltFormula} (${recipe.precipitateColorName}) berjaya diasingkan pada kertas turas.`
    : pourProgress >= 100
    ? hasStirred
      ? 'Langkah 3: Tunjuk 1 Jari Telunjuk Ke Atas untuk menuras & mengasingkan mendakan.'
      : 'Langkah 2: Goyang tangan kiri-kanan untuk mengacau campuran, atau teruskan menuras.'
    : 'Langkah 1: Cubit (Pinch) untuk menuang kedua-dua larutan akueus ke dalam bikar.';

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

      <div
        className="relative w-full max-w-[460px] transition-transform duration-100 ease-out"
        style={{
          transform: `rotateX(${camRotX}deg) rotateY(${camRotY + eyeOffsetDeg}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        <svg viewBox="0 0 460 390" className="w-full h-auto drop-shadow-[0_20px_35px_rgba(14,165,233,0.25)]">
          <defs>
            <linearGradient id="saltGlass" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.45" />
              <stop offset="35%" stopColor="#38bdf8" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0.32" />
            </linearGradient>
          </defs>

          {/* Lab Table */}
          <rect x="25" y="348" width="410" height="14" rx="5" fill="#334155" stroke="#475569" strokeWidth="1.5" />

          {!isFiltered ? (
            <g>
              {/* Left Beaker (Solution 1) - tilts when pouring */}
              <g
                transform={`translate(95, 115) rotate(${isPouring && pourProgress < 100 ? 34 : 0})`}
                style={{ transition: 'transform 220ms ease-out', transformOrigin: '35px 40px' }}
              >
                <rect x="0" y="0" width="66" height="82" rx="6" fill="url(#saltGlass)" stroke="#7dd3fc" strokeWidth="2" />
                {pourProgress < 100 && (
                  <rect
                    x="3"
                    y={24 + (pourProgress / 100) * 52}
                    width="60"
                    height={56 - (pourProgress / 100) * 52}
                    rx="3"
                    fill={recipe.solution1Color}
                    fillOpacity="0.6"
                  />
                )}
                <text x="33" y="-8" textAnchor="middle" fontSize="11" fontWeight="700" fill="#bae6fd">
                  {recipe.solution1Label}
                </text>
              </g>

              {/* Right Beaker (Solution 2) - tilts when pouring */}
              <g
                transform={`translate(300, 115) rotate(${isPouring && pourProgress < 100 ? -34 : 0})`}
                style={{ transition: 'transform 220ms ease-out', transformOrigin: '31px 40px' }}
              >
                <rect x="0" y="0" width="66" height="82" rx="6" fill="url(#saltGlass)" stroke="#7dd3fc" strokeWidth="2" />
                {pourProgress < 100 && (
                  <rect
                    x="3"
                    y={24 + (pourProgress / 100) * 52}
                    width="60"
                    height={56 - (pourProgress / 100) * 52}
                    rx="3"
                    fill={recipe.solution2Color}
                    fillOpacity="0.6"
                  />
                )}
                <text x="33" y="-8" textAnchor="middle" fontSize="11" fontWeight="700" fill="#bae6fd">
                  {recipe.solution2Label}
                </text>
              </g>

              {/* Pouring Liquid Streams */}
              {isPouring && pourProgress < 100 && (
                <g>
                  <path
                    d="M 162 145 Q 195 170 205 235"
                    fill="none"
                    stroke={recipe.solution1Color}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray="8 6"
                  >
                    <animate attributeName="stroke-dashoffset" values="28;0" dur="0.35s" repeatCount="indefinite" />
                  </path>
                  <path
                    d="M 298 145 Q 265 170 255 235"
                    fill="none"
                    stroke={recipe.solution2Color}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray="8 6"
                  >
                    <animate attributeName="stroke-dashoffset" values="28;0" dur="0.35s" repeatCount="indefinite" />
                  </path>
                </g>
              )}

              {/* Center Reaction Beaker */}
              <g transform="translate(160, 210)">
                <rect x="0" y="0" width="140" height="138" rx="8" fill="url(#saltGlass)" stroke="#bae6fd" strokeWidth="2.5" />
                {/* Mixed Aqueous Solution */}
                {pourProgress > 0 && (
                  <rect
                    x="4"
                    y={132 - (pourProgress / 100) * 90}
                    width="132"
                    height={(pourProgress / 100) * 90}
                    rx="4"
                    fill="#bae6fd"
                    fillOpacity="0.32"
                  />
                )}

                {/* Precipitate Particles & Settled Layer */}
                {pourProgress > 15 && (
                  <g>
                    <rect
                      x="5"
                      y={132 - (pourProgress / 100) * 24}
                      width="130"
                      height={(pourProgress / 100) * 24}
                      rx="4"
                      fill={recipe.precipitateHex}
                      fillOpacity={0.92}
                    />
                    {/* Suspended precipitate specks when pouring or stirring */}
                    {[20, 42, 65, 88, 112, 32, 76, 102].map((px, idx) => (
                      <circle
                        key={idx}
                        cx={px}
                        cy={isStirring ? 75 + (idx % 3) * 14 : 100 + (idx % 2) * 12}
                        r={3.5}
                        fill={recipe.precipitateHex}
                        opacity={isStirring || isPouring ? 0.95 : 0.45}
                      >
                        {isStirring && (
                          <animate
                            attributeName="cx"
                            values={`${px};${px + (idx % 2 === 0 ? 18 : -18)};${px}`}
                            dur="0.45s"
                            repeatCount="indefinite"
                          />
                        )}
                      </circle>
                    ))}
                  </g>
                )}

                {/* Glass Stirring Rod when stirring */}
                {pourProgress >= 50 && (
                  <line
                    x1={isStirring ? '82' : '70'}
                    y1="-25"
                    x2={isStirring ? '58' : '70'}
                    y2="120"
                    stroke="#e0f2fe"
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    opacity="0.85"
                    style={{ transition: 'all 120ms ease-in-out' }}
                  />
                )}

                <text x="70" y="156" textAnchor="middle" fontSize="12" fontWeight="700" fill="#e2e8f0">
                  Bikar Tindak Balas ({recipe.saltFormula})
                </text>
              </g>
            </g>
          ) : (
            /* Step 3: Filtration Apparatus (Turaskan & Asingkan Mendakan!) */
            <g transform="translate(155, 65)">
              {/* Conical Flask below */}
              <path
                d="M 56 165 L 56 190 L 22 268 Q 19 280 32 280 L 118 280 Q 131 280 128 268 L 94 190 L 94 165"
                fill="url(#saltGlass)"
                stroke="#bae6fd"
                strokeWidth="2.5"
              />
              {/* Clear Filtrate (Hasil Turasan) */}
              <path
                d="M 38 232 L 112 232 L 126 268 Q 128 278 117 278 L 33 278 Q 22 278 24 268 Z"
                fill="#bae6fd"
                fillOpacity="0.4"
              />
              {/* Dripping Filtrate */}
              <circle cx="75" cy="198" r="3" fill="#bae6fd">
                <animate attributeName="cy" values="185;232" dur="0.6s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="1;0" dur="0.6s" repeatCount="indefinite" />
              </circle>

              {/* Filter Funnel */}
              <polygon points="20,65 130,65 82,135 82,182 68,182 68,135" fill="url(#saltGlass)" stroke="#7dd3fc" strokeWidth="2" />
              {/* Filter Paper */}
              <polygon points="28,67 122,67 75,130" fill="#f8fafc" fillOpacity="0.88" stroke="#cbd5e1" strokeWidth="1.5" />
              {/* Isolated Precipitate Residue (Baki) */}
              <path
                d="M 50 96 Q 75 106 100 96 L 75 128 Z"
                fill={recipe.precipitateHex}
                stroke="#94a3b8"
                strokeWidth="1"
              />
              <text x="75" y="45" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fde047">
                Baki Turasan: {recipe.saltFormula}(p)
              </text>
              <text x="75" y="302" textAnchor="middle" fontSize="11" fontWeight="700" fill="#bae6fd">
                Hasil Turasan (Garam Terlarutkan)
              </text>
            </g>
          )}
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
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center shadow-lg">
              <Hand className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-bold text-sm sm:text-base text-white">
                  Penyediaan Garam Tak Terlarutkan · Hand Motion & VR
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/20 text-teal-300 border border-teal-400/30">
                  PENGURAIAN GANDA DUA
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Aktiviti 6.23 KSSM · Tuang, kacau dan turas mendakan garam guna gerakan tangan
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* VR Stereo Split Toggle */}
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
              onClick={() => handleReset()}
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

        {/* Salt Recipe Selector Strip */}
        <div className="px-4 sm:px-6 py-2 bg-slate-900/70 border-b border-slate-800 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Pilih Garam Tak Terlarutkan:
          </span>
          {SALT_RECIPES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => handleReset(r.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                recipeId === r.id
                  ? 'bg-teal-600 text-white border-teal-400 shadow-sm'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {r.saltFormula} · {r.saltName}
            </button>
          ))}
        </div>

        {/* Main Content Grid */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* LEFT 7 COLS: 3D / VR Lab Stage */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div
              className="relative flex-1 min-h-[360px] sm:min-h-[420px] rounded-2xl bg-gradient-to-b from-slate-950 via-slate-900 to-teal-950/50 border border-slate-700/80 overflow-hidden cursor-grab active:cursor-grabbing"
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
              {/* Top HUD */}
              <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
                <div className="bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-3 py-2 max-w-[65%]">
                  <div className="text-[10px] uppercase tracking-wider text-teal-400 font-bold">
                    Status Eksperimen
                  </div>
                  <div className="text-xs font-semibold text-white mt-0.5 flex items-center gap-1.5">
                    {isFiltered && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                    <span>{currentStepLabel}</span>
                  </div>
                </div>

                <div className="bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-xl px-3 py-2 text-right">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Mendakan Terhasil
                  </div>
                  <div className="text-xs font-bold text-amber-300 mt-0.5">
                    {pourProgress > 15 ? `${recipe.saltFormula} (${recipe.precipitateColorName})` : 'Belum bercampur'}
                  </div>
                </div>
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
                <span>Seret ruang 3D untuk pusing sudut pandangan</span>
              </div>
            </div>

            {/* Chemical & Ionic Equations Bar */}
            <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-900/70 rounded-xl p-2.5 border border-slate-700/60">
                <div className="text-[10px] font-bold uppercase tracking-wider text-teal-400">
                  Persamaan Kimia
                </div>
                <div className="font-mono font-semibold text-white mt-0.5">{recipe.chemicalEq}</div>
              </div>
              <div className="bg-slate-900/70 rounded-xl p-2.5 border border-slate-700/60">
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">
                  Persamaan Ion
                </div>
                <div className="font-mono font-semibold text-white mt-0.5">{recipe.ionicEq}</div>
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
                      Tekan <strong>Aktifkan Kamera</strong> untuk menuang larutan, mengacau mendakan, dan menuras garam menggunakan gerakan tangan anda.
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
                      {activeGesture === 'pinch'
                        ? '🤏 Menuang Larutan'
                        : activeGesture === 'point'
                        ? '☝️ Menuras Campuran'
                        : activeGesture === 'swirl'
                        ? '👋 Mengacau Rod Kaca'
                        : `✋ Sedia (${pourProgress}%)`}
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
                <span>Panduan Gerakan Tangan (3 Langkah)</span>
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
                  <span className="text-[11px] opacity-80">Tuang Larutan</span>
                </div>
                <div
                  className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between ${
                    activeGesture === 'swirl'
                      ? 'bg-indigo-500/20 border-indigo-400/50 text-indigo-200'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-300'
                  }`}
                >
                  <span>👋 <strong>Goyang Tangan Kiri-Kanan</strong></span>
                  <span className="text-[11px] opacity-80">Kacau Campuran</span>
                </div>
                <div
                  className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between ${
                    activeGesture === 'point'
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                      : 'bg-slate-900/60 border-slate-700/60 text-slate-300'
                  }`}
                >
                  <span>☝️ <strong>1 Jari Telunjuk Ke Atas</strong></span>
                  <span className="text-[11px] opacity-80">Turas Mendakan</span>
                </div>
              </div>
            </div>

            {/* Fallback Controls */}
            <div className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-3 space-y-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Kawalan Sandaran (Jika Tiada Kamera)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onMouseDown={() => setIsPouring(true)}
                  onMouseUp={() => setIsPouring(false)}
                  onMouseLeave={() => setIsPouring(false)}
                  onTouchStart={() => setIsPouring(true)}
                  onTouchEnd={() => setIsPouring(false)}
                  disabled={pourProgress >= 100 || isFiltered}
                  className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-600 text-slate-200 text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Droplets className="w-3.5 h-3.5" />
                  <span>Tahan Tuang</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsStirring(true);
                    setTimeout(() => setIsStirring(false), 900);
                  }}
                  disabled={pourProgress < 50 || isFiltered}
                  className="py-2 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-600 text-slate-200 text-[11px] font-bold cursor-pointer"
                >
                  Kacau
                </button>
                <button
                  type="button"
                  onClick={() => setIsFiltered(true)}
                  disabled={pourProgress < 100 || isFiltered}
                  className="py-2 px-2 rounded-xl bg-teal-600 hover:bg-teal-500 disabled:opacity-50 border border-teal-500 text-white text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>Turas</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
