import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const COMP = { A: 'T', T: 'A', G: 'C', C: 'G' };
const getComp = (seq) => seq.split('').map((c) => COMP[c] || c).join('');

const CANVAS_W = 640;
const ROW = 108; // 분자 한 쌍이 차지하는 세로 칸
const PAIR_GAP = 22; // 위·아래 가닥 사이 간격
const LEFT_FLANK = 'GTACA';
const RIGHT_FLANK = 'TGCAT';

const PHASES = [
  { id: 'intro', label: '소개' },
  { id: 'materials', label: '재료' },
  { id: 'input', label: '서열' },
  { id: 'sim', label: '시뮬레이션' },
  { id: 'result', label: '결과' },
];

const STEP_INFO = {
  heat: { name: '가열', eng: 'Heating', desc: '온도를 94도로 높여 변성을 준비합니다.' },
  denaturation: { name: '변성', eng: 'Denaturation', desc: '수소 결합이 끊어져 단일 가닥으로 분리됩니다.' },
  annealing: { name: '냉각 후 결합', eng: 'Annealing', desc: '프라이머가 상보적으로 결합합니다.' },
  extension: { name: '신장', eng: 'Extension', desc: '새로운 가닥이 합성됩니다.' },
};
const STEP_ORDER = ['heat', 'denaturation', 'annealing', 'extension'];

const card = 'bg-white dark:bg-slate-800 rounded-3xl shadow-xl shadow-slate-300/40 dark:shadow-black/30 ring-1 ring-slate-200/70 dark:ring-slate-700';
const primaryBtn = 'w-full bg-blue-600 text-white font-bold py-3.5 rounded-2xl hover:bg-blue-700 active:scale-[.99] transition shadow-lg shadow-blue-600/25 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-300';

const Stepper = ({ phase }) => {
  const idx = PHASES.findIndex((p) => p.id === phase);
  return (
    <ol className="flex items-center justify-center gap-1.5 sm:gap-2 mb-5 text-xs" aria-label="진행 단계">
      {PHASES.map((p, i) => (
        <li key={p.id} className="flex items-center gap-1.5 sm:gap-2">
          <span
            aria-current={i === idx ? 'step' : undefined}
            className={`px-3 py-1 rounded-full font-semibold transition ${
              i === idx
                ? 'bg-blue-600 text-white shadow shadow-blue-600/30'
                : i < idx
                ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                : 'bg-slate-200/70 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
            }`}
          >
            {p.label}
          </span>
          {i < PHASES.length - 1 && <span className="w-3 sm:w-5 h-px bg-slate-300 dark:bg-slate-600" />}
        </li>
      ))}
    </ol>
  );
};

const DnaStrip = ({ seq = 'GTACATGCATCGGATCC' }) => (
  <div className="flex justify-center mb-6" aria-hidden="true">
    <div className="flex">
      {seq.split('').map((b, i) => (
        <div key={i} className="flex flex-col items-center" style={{ animationDelay: `${i * 40}ms` }}>
          <div className={`tile tile-${b}`}>{b}</div>
          <div className="flex gap-[3px] h-3 my-0.5 items-center">
            {Array.from({ length: b === 'A' || b === 'T' ? 2 : 3 }, (_, k) => <i key={k} className="block w-[2px] h-full rounded bg-slate-300 dark:bg-slate-500" />)}
          </div>
          <div className={`tile tile-${COMP[b]}`}>{COMP[b]}</div>
        </div>
      ))}
    </div>
  </div>
);

const Helix = () => (
  <svg viewBox="0 0 64 64" className="w-14 h-14 mx-auto mb-3" aria-hidden="true">
    <rect width="64" height="64" rx="16" fill="#2563eb" />
    <path d="M20 10c0 14 24 14 24 22S20 44 20 54" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
    <path d="M44 10c0 14-24 14-24 22s24 12 24 22" fill="none" stroke="#bfdbfe" strokeWidth="5" strokeLinecap="round" />
  </svg>
);

const App = () => {
  const [phase, setPhase] = useState('intro');
  const [targetSeq, setTargetSeq] = useState('');
  const [raw, setRaw] = useState('');
  const [cycle, setCycle] = useState(1);
  const [step, setStep] = useState('heat');
  const [timer, setTimer] = useState(null);
  const [temp, setTemp] = useState(25);
  const [strands, setStrands] = useState([]);
  const [isStepComplete, setIsStepComplete] = useState(false);
  const [graphCycle, setGraphCycle] = useState(3);
  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem('pcr-theme');
      if (saved) return saved === 'dark';
    } catch (e) {}
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [vw, setVw] = useState(window.innerWidth);
  useEffect(() => {
    const f = () => setVw(window.innerWidth);
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  const strandsRef = useRef([]);
  const tempRef = useRef(25);
  const startedRef = useRef(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('pcr-theme', dark ? 'dark' : 'light'); } catch (e) {}
  }, [dark]);

  const animateTemp = (targetTemp, duration = 1500) => {
    const startTemp = tempRef.current;
    const startTime = Date.now();
    return new Promise((resolve) => {
      const iv = setInterval(() => {
        const progress = Math.min((Date.now() - startTime) / duration, 1);
        const t = Math.round(startTemp + (targetTemp - startTemp) * progress);
        tempRef.current = t;
        setTemp(t);
        if (progress === 1) {
          clearInterval(iv);
          resolve();
        }
      }, 30);
    });
  };

  // 한글 자판 상태에서도 입력되도록 ㅁ→A, ㅅ→T, ㅎ→G, ㅊ→C 로 바꾼다.
  // 한글 IME는 글자를 '조합 중' 상태로 쥐고 있어서, 조합 도중에 입력값을 바꿔 버리면
  // 다음 키가 앞 글자를 덮어쓴다. 그래서 조합 중에는 화면 값을 건드리지 않고(raw),
  // 조합이 끝났을 때 영문으로 바꾼다. 서열(targetSeq)은 항상 변환된 값을 쓴다.
  const KO = { 'ㅁ': 'A', 'ㅅ': 'T', 'ㅎ': 'G', 'ㅊ': 'C' };
  const normSeq = (v) => v.replace(/[ㅁㅅㅎㅊ]/g, (c) => KO[c]).replace(/[^ATGCatgc]/g, '').toUpperCase().slice(0, 8);
  const setSeq = (v) => { setTargetSeq(v); setRaw(v); };
  const handleInputChange = (e) => {
    const v = e.target.value;
    setTargetSeq(normSeq(v));
    setRaw(e.nativeEvent.isComposing ? v : normSeq(v));
  };
  const handleCompositionEnd = (e) => setSeq(normSeq(e.target.value));

  const startSimulation = () => {
    if (startedRef.current) return;
    startedRef.current = true;
    const initTopSeq = LEFT_FLANK + targetSeq + RIGHT_FLANK;
    const initBotSeq = getComp(initTopSeq);
    strandsRef.current = [
      { id: 's_0_top', isTop: true, bases: initTopSeq, startIndex: 0, moleculeIndex: 0, targetBases: initTopSeq, targetStartIndex: 0 },
      { id: 's_0_bot', isTop: false, bases: initBotSeq, startIndex: 0, moleculeIndex: 0, targetBases: initBotSeq, targetStartIndex: 0 },
    ];
    setStrands(strandsRef.current);
    setCycle(1);
    setPhase('sim');
    runStep('heat', 1);
  };

  const runTimer = async (seconds) => {
    setTimer(seconds);
    const interval = 3000 / seconds;
    for (let i = seconds - 1; i >= 0; i--) {
      await delay(interval);
      setTimer(i);
    }
    setTimer(null);
  };

  const runStep = async (nextStep, curCycle = cycle) => {
    setIsStepComplete(false);
    setStep(nextStep);

    if (nextStep === 'heat') {
      await animateTemp(94);
      await delay(500);
      setIsStepComplete(true);
    } else if (nextStep === 'denaturation') {
      strandsRef.current = strandsRef.current.map((s) => ({
        ...s,
        primerLen: null,
        moleculeIndex: s.isTop ? s.moleculeIndex * 2 : s.moleculeIndex * 2 + 1,
      }));
      setStrands([...strandsRef.current]);
      await runTimer(30);
      setIsStepComplete(true);
    } else if (nextStep === 'annealing') {
      await animateTemp(55);
      const targetLen = targetSeq.length;
      const targetStartIdx = 5;
      const newStrands = [...strandsRef.current];

      strandsRef.current.forEach((template, idx) => {
        const from = targetStartIdx - template.startIndex;
        const pSeq = getComp(template.bases.substring(from, from + targetLen));
        if (template.isTop) {
          const extAmount = targetStartIdx - template.startIndex;
          const fullExtSeq = extAmount > 0 ? getComp(template.bases.substring(0, extAmount)) + pSeq : pSeq;
          newStrands.push({
            id: `p_${curCycle}_${idx}`, isTop: false, bases: pSeq, startIndex: targetStartIdx,
            moleculeIndex: template.moleculeIndex, targetBases: fullExtSeq, targetStartIndex: template.startIndex, primerLen: pSeq.length,
          });
        } else {
          const fullExtSeq = pSeq + getComp(template.bases.substring(from + targetLen));
          newStrands.push({
            id: `p_${curCycle}_${idx}`, isTop: true, bases: pSeq, startIndex: targetStartIdx,
            moleculeIndex: template.moleculeIndex, targetBases: fullExtSeq, targetStartIndex: targetStartIdx, primerLen: pSeq.length,
          });
        }
      });
      strandsRef.current = newStrands;
      setStrands([...strandsRef.current]);
      await runTimer(30);
      setIsStepComplete(true);
    } else if (nextStep === 'extension') {
      await animateTemp(72);
      const toExtend = strandsRef.current.filter((s) => s.bases.length < s.targetBases.length);
      if (toExtend.length > 0) {
        const maxExt = Math.max(...toExtend.map((s) => s.targetBases.length - s.bases.length));
        for (let i = 0; i < maxExt; i++) {
          strandsRef.current = strandsRef.current.map((s) => {
            if (s.bases.length < s.targetBases.length) {
              if (s.isTop) {
                return { ...s, bases: s.bases + s.targetBases[s.bases.length] };
              }
              // right 고정 배치를 쓰므로 왼쪽으로 한 칸씩 자라도 떨림이 없다
              const nextChar = s.targetBases[s.targetBases.length - s.bases.length - 1];
              return { ...s, bases: nextChar + s.bases, startIndex: s.startIndex - 1 };
            }
            return s;
          });
          setStrands([...strandsRef.current]);
          await delay(400);
        }
      }
      setIsStepComplete(true);
    }
  };

  const handleNextStep = () => {
    if (step === 'heat') runStep('denaturation');
    else if (step === 'denaturation') runStep('annealing');
    else if (step === 'annealing') runStep('extension');
    else if (step === 'extension') {
      if (cycle < 3) {
        setCycle((c) => c + 1);
        runStep('heat', cycle + 1);
      } else {
        setPhase('result');
      }
    }
  };

  const restart = () => {
    startedRef.current = false;
    strandsRef.current = [];
    tempRef.current = 25;
    setStrands([]);
    setTemp(25);
    setTimer(null);
    setCycle(1);
    setStep('heat');
    setIsStepComplete(false);
    setGraphCycle(3);
    setSeq('');
    setPhase('intro');
  };

  const renderIntro = () => (
    <div className={`${card} p-5 sm:p-10 w-full max-w-2xl text-center`}>
      <Helix />
      <h1 className="text-3xl font-extrabold text-slate-800 dark:text-slate-100 mb-2">PCR 시뮬레이션 학습</h1>
      <p className="text-slate-500 dark:text-slate-400 mb-5">직접 서열을 정하고 세 번의 사이클을 단계별로 지켜봅니다.</p>
      <DnaStrip />
      <div className="mb-7 text-left">
        <h2 className="text-lg font-bold text-slate-700 dark:text-slate-200 mb-2">PCR (중합효소 연쇄 반응)이란?</h2>
        <p className="text-slate-700 dark:text-slate-200 leading-relaxed bg-blue-50 dark:bg-slate-700/60 p-5 rounded-2xl text-[17px]">
          표적 DNA 복사를 전통적인 클로닝 방법과 다르게 모든 과정을 시험관에서 수행하는 표적 DNA 복제 방식. 변성, 냉각 후 결합, 신장의 세단계로 구성되어 있다.
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 text-right">출처: 고급생명과학(2022 개정)</p>
      </div>
      <button onClick={() => setPhase('materials')} className={primaryBtn}>다음: 필수 재료 알아보기</button>
    </div>
  );

  const materials = [
    { t: 'DNA 주형', d: '증폭하고자 하는 표적 염기서열이 포함된 원본 DNA이다.' },
    {
      t: 'dNTP(deoxyribonucleotide)',
      d: 'DNA 핵산을 구성하는 기본 단위로서 5탄당, 인산, 염기가 각각 1개씩 결합하여 디옥시리보뉴클레오타이드를 형성한다. 염기는 아데닌(A), 타이민(T), 구아닌(G), 사이토신(C)의 4종류이고, 당은 리보스보다 산소가 하나 적은 디옥시리보스이다.',
      s: '디옥시리보뉴클레오타이드 (화학백과)',
    },
    { t: 'Taq 중합효소', d: '온천이나 열수 분출공에 사는 세균 종인 Thermus aquaticus에서 기원한 DNA 중합효소로 열 안정성이 높다.', s: '고급생명과학(2022 개정)' },
    { t: 'DNA 프라이머 세트', d: '증폭할 절편의 양 끝 서열에 상보적인 외가닥이다.', s: '충북과학고등학교 2025년 생물의 유전 수업 자료' },
  ];

  const renderMaterials = () => (
    <div className={`${card} p-5 sm:p-10 w-full max-w-2xl`}>
      <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 mb-6 text-center">PCR에 필요한 재료</h1>
      <div className="space-y-3 mb-7">
        {materials.map((m) => (
          <div key={m.t} className="p-4 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded-2xl">
            <h3 className="font-bold text-blue-700 dark:text-blue-300 text-sm">{m.t}</h3>
            <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-300 mt-1">{m.d}</p>
            {m.s && <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-2 text-right">출처: {m.s}</p>}
          </div>
        ))}
      </div>
      <div className="flex gap-3">
        <button onClick={() => setPhase('intro')} className="shrink-0 whitespace-nowrap px-5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 font-bold hover:bg-slate-200 dark:hover:bg-slate-600 transition">이전</button>
        <button onClick={() => setPhase('input')} className={primaryBtn}>다음: 염기서열 설정</button>
      </div>
    </div>
  );

  const renderInput = () => {
    const isValid = targetSeq.length >= 4 && targetSeq.length <= 8;
    const samples = ['ATGC', 'GATTACA', 'CGTACGTA'];
    return (
      <div className={`${card} p-5 sm:p-10 w-full max-w-2xl`}>
        <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 mb-6 text-center">목표 서열 입력</h1>
        <div className="mb-6 text-center">
          <label htmlFor="seq" className="block text-slate-700 dark:text-slate-200 font-bold mb-3">증폭할 서열 (4~8bp)</label>
          <div className="flex justify-center items-center gap-2 sm:gap-3 text-xl font-mono my-5 text-slate-700 dark:text-slate-200">
            <span>5' -</span>
            <input
              id="seq" type="text" value={raw} onChange={handleInputChange} onCompositionEnd={handleCompositionEnd} onBlur={() => setRaw(targetSeq)} maxLength={16}
              onKeyDown={(e) => { if (e.key === 'Enter' && isValid) startSimulation(); }}
              autoComplete="off" autoCapitalize="characters" spellCheck="false" enterKeyHint="go"
              className="border-b-4 border-blue-500 p-2 focus:outline-none uppercase tracking-widest text-center w-36 sm:w-44 text-2xl font-bold bg-blue-50 dark:bg-slate-700 rounded-t-lg placeholder:text-slate-300 dark:placeholder:text-slate-500"
              placeholder="ATGC"
            />
            <span>- 3'</span>
          </div>
          <p className="text-xs text-slate-400 -mt-2 mb-3">한글 자판으로 ㅁ ㅅ ㅎ ㅊ 를 쳐도 A T G C 로 입력됩니다.</p>
          <div className="flex justify-center items-center gap-2 text-sm flex-wrap">
            <span className={`font-mono ${isValid ? 'text-green-600' : 'text-slate-400'}`}>{targetSeq.length} / 8</span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-500 dark:text-slate-400">예시</span>
            {samples.map((s) => (
              <button key={s} onClick={() => setSeq(s)} className="px-3 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 font-mono hover:bg-blue-100 dark:hover:bg-slate-600 transition">{s}</button>
            ))}
          </div>
          {targetSeq && (
            <div className="mt-5 text-xs text-slate-500 dark:text-slate-400">
              <p className="mb-1">시작 DNA (양쪽에 주형 서열이 붙습니다)</p>
              <p className="font-mono text-base tracking-widest">
                <span className="text-slate-400">{LEFT_FLANK}</span>
                <span className="font-bold text-blue-600 dark:text-blue-300 bg-blue-50 dark:bg-slate-700 rounded">{targetSeq}</span>
                <span className="text-slate-400">{RIGHT_FLANK}</span>
              </p>
            </div>
          )}
          <p className="text-sm text-red-500 font-semibold mt-5 leading-relaxed">실제로는 18bp 이상의 길이의 염기 서열을 이용해야 원하는 유전자를 정확히 얻을 확률이 높아집니다.</p>
        </div>
        <div className="flex gap-3">
          <button onClick={() => setPhase('materials')} className="shrink-0 whitespace-nowrap px-5 rounded-2xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200 font-bold hover:bg-slate-200 dark:hover:bg-slate-600 transition">이전</button>
          <button
            disabled={!isValid} onClick={startSimulation}
            className={`w-full font-bold py-4 rounded-2xl transition ${isValid ? 'bg-green-600 hover:bg-green-700 text-white shadow-lg shadow-green-600/25' : 'bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed'}`}
          >
            {isValid ? '시뮬레이션 시작' : '염기(A·T·G·C) 4~8개를 입력하세요'}
          </button>
        </div>
      </div>
    );
  };

  const renderSimulation = () => {
    const stepInfo = STEP_INFO[step];
    const hydrogenBonds = [];
    if (step !== 'denaturation') {
      const molecules = [...new Set(strands.map((s) => s.moleculeIndex))];
      molecules.forEach((mIdx) => {
        const top = strands.find((s) => s.moleculeIndex === mIdx && s.isTop);
        const bot = strands.find((s) => s.moleculeIndex === mIdx && !s.isTop);
        if (top && bot && top.bases && bot.bases) {
          const start = Math.max(top.startIndex, bot.startIndex);
          const end = Math.min(top.startIndex + top.bases.length, bot.startIndex + bot.bases.length);
          for (let j = start; j < end; j++) hydrogenBonds.push({ mIdx, index: j, n: top.bases[j - top.startIndex] === 'A' || top.bases[j - top.startIndex] === 'T' ? 2 : 3 });
        }
      });
    }
    const molCount = Math.max(0, ...strands.map((s) => s.moleculeIndex)) + 1;
    const canvasH = Math.max(240, molCount * ROW + 24);
    const stepIdx = STEP_ORDER.indexOf(step);
    const scale = Math.min(1, Math.max(0.68, (vw - 48) / CANVAS_W));
    const tone = { heat: 'from-rose-500/15', denaturation: 'from-rose-500/15', annealing: 'from-sky-400/20', extension: 'from-amber-400/12' }[step];
    const gaugePct = Math.max(0, Math.min(100, ((temp - 25) / (94 - 25)) * 100));
    const chip = 'rounded-2xl bg-white/10 ring-1 ring-white/15 backdrop-blur px-3 sm:px-4 py-1.5 text-center flex-1 sm:flex-none sm:min-w-[88px]';

    return (
      <div className={`${card} w-full max-w-5xl flex flex-col h-[92vh] h-[92dvh] overflow-hidden`}>
        <div className={`relative bg-gradient-to-br from-slate-900 via-blue-950 to-blue-900 text-white p-4 sm:px-6 z-20`}>
          <div className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${tone} to-transparent transition-all duration-700`} />
          <div className="relative flex flex-wrap justify-between items-center gap-2 sm:gap-3">
            <div className="sm:min-w-[220px]">
              <p className="text-[11px] font-semibold tracking-widest text-blue-300 uppercase">Cycle {cycle} · Step {stepIdx + 1}</p>
              <h2 className="text-2xl font-extrabold leading-tight">{stepInfo.name} <span className="text-sm text-blue-300 font-medium">{stepInfo.eng}</span></h2>
              <p className="text-xs text-blue-100/90 mt-0.5">{stepInfo.desc}</p>
            </div>
            <div className="flex gap-2 sm:gap-2.5 items-stretch w-full sm:w-auto">
              <div className={chip}>
                <p className="text-[10px] text-rose-200 uppercase font-bold tracking-wider">Temp</p>
                <p className="text-xl sm:text-2xl font-mono font-bold tabular-nums leading-tight">{temp}°C</p>
                <div className="h-1 rounded-full bg-white/15 mt-1 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-sky-300 via-amber-300 to-rose-400" style={{ width: `${gaugePct}%` }} /></div>
              </div>
              <div className={chip}>
                <p className="text-[10px] text-amber-200 uppercase font-bold tracking-wider">Timer</p>
                <p className="text-xl sm:text-2xl font-mono font-bold text-amber-300 tabular-nums leading-tight">{timer !== null ? `${timer}s` : '--s'}</p>
              </div>
              <div className={chip}>
                <p className="text-[10px] text-blue-200 uppercase font-bold tracking-wider">Cycle</p>
                <p className="text-xl sm:text-2xl font-mono font-bold tabular-nums leading-tight">{cycle}<span className="text-blue-300">/3</span></p>
              </div>
              <button
                disabled={!isStepComplete} onClick={handleNextStep}
                className={`px-5 sm:px-6 rounded-2xl whitespace-nowrap font-bold shadow-lg transition-all ${isStepComplete ? 'bg-amber-400 text-slate-900 hover:bg-amber-300 active:scale-95 shadow-amber-500/30' : 'bg-white/10 text-white/40 cursor-not-allowed'}`}
              >
                {isStepComplete ? (step === 'extension' && cycle === 3 ? '결과 확인' : '다음 ▸') : '진행 중'}
              </button>
            </div>
          </div>
          <div className="relative flex gap-1.5 mt-3" aria-label="사이클 내 단계">
            {STEP_ORDER.map((k, i) => (
              <div key={k} className={`flex-1 flex items-center justify-center gap-1.5 text-[11px] py-1 rounded-full transition ${i === stepIdx ? 'bg-white text-blue-900 font-bold shadow' : i < stepIdx ? 'bg-white/20 text-white' : 'bg-white/5 text-blue-300'}`}>
                <span className={`w-4 h-4 rounded-full text-[9px] leading-4 text-center font-bold ${i === stepIdx ? 'bg-blue-600 text-white' : 'bg-white/15'}`}>{i < stepIdx ? '✓' : i + 1}</span>{STEP_INFO[k].name}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 z-10">
          {['A', 'T', 'G', 'C'].map((b) => (<span key={b} className="flex items-center gap-1"><i className={`legend-tile tile-${b}`} />{b}</span>))}
          <span className="flex items-center gap-1"><i className="legend-tile tile-A primer" />프라이머</span>
          <span className="flex items-center gap-1"><i className="legend-tile tile-A new" />새로 합성된 가닥</span>
          <span>수소 결합: A–T 2개 · G–C 3개</span>
        </div>

        <div className="flex-1 overflow-auto relative bg-slate-100 dark:bg-slate-900 p-3 sm:p-8">
          <div className="mx-auto" style={{ width: `${CANVAS_W * scale}px`, height: `${canvasH * scale}px` }}>
          <div className="relative mx-auto" style={{ width: `${CANVAS_W}px`, height: `${canvasH}px`, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
            {Array.from({ length: molCount }, (_, m) => (
              <div key={`band_${m}`} className="absolute rounded-2xl bg-white/70 dark:bg-slate-800/60 ring-1 ring-slate-200/70 dark:ring-slate-700/60" style={{ left: 36, width: CANVAS_W - 84, top: m * ROW + 4, height: ROW - 10 }} />
            ))}
            {hydrogenBonds.map((bond, i) => (
              <div
                key={`h_${i}`}
                className="hbond"
                style={{ left: `${bond.index * 26 + 89 - 4}px`, top: `${bond.mIdx * ROW + 39}px` }}
              >
                {Array.from({ length: bond.n }, (_, k) => <i key={k} />)}
              </div>
            ))}

            {strands.map((strand) => {
              const yBase = strand.moleculeIndex * ROW;
              const yPos = strand.isTop ? yBase + 12 : yBase + 12 + 26 + PAIR_GAP;
              const style = { top: `${yPos}px` };
              if (!strand.isTop) {
                const rightEdgeOffset = (strand.startIndex + (strand.bases || '').length) * 26 + 92;
                style.right = `${CANVAS_W - rightEdgeOffset}px`;
              } else {
                style.left = `${strand.startIndex * 26 + 60}px`;
              }
              const len = (strand.bases || '').length;
              return (
                <div key={strand.id} className="strand-container strand-transition" style={style}>
                  <span className="end-label">{strand.isTop ? "5'" : "3'"}</span>
                  <div className="relative flex">
                    <span className="backbone" />
                    {(strand.bases || '').split('').map((base, idx) => {
                      let kind = '';
                      if (strand.primerLen) {
                        const isPrimer = strand.isTop ? idx < strand.primerLen : idx >= len - strand.primerLen;
                        kind = isPrimer ? 'primer' : 'new';
                      }
                      return (
                        <div key={strand.startIndex + idx} className="base-box flex items-center justify-center">
                          <div className={`tile tile-${base} ${kind}`}>{base}</div>
                        </div>
                      );
                    })}
                  </div>
                  <span className="end-label">{strand.isTop ? "3'" : "5'"}</span>
                </div>
              );
            })}
          </div>
          </div>
        </div>
      </div>
    );
  };

  const renderResult = () => {
    const width = 600, height = 240, padL = 48, padR = 24, padT = 24, padB = 44;
    const maxVal = Math.pow(2, 30);
    const xAt = (i) => padL + ((i - 1) / 29) * (width - padL - padR);
    const yAt = (v) => height - padB - (v / maxVal) * (height - padT - padB);
    const valueAt = (i, isTarget) => {
      const total = Math.pow(2, i);
      return isTarget ? (i >= 3 ? total - 2 * i : 0) : total;
    };
    const getPoints = (isTarget) => {
      const pts = [];
      for (let i = 1; i <= 30; i++) pts.push(`${xAt(i)},${yAt(valueAt(i, isTarget))}`);
      return pts.join(' ');
    };
    const totalN = valueAt(graphCycle, false);
    const targetN = valueAt(graphCycle, true);
    const xTicks = [1, 5, 10, 15, 20, 25, 30];

    return (
      <div className={`${card} p-6 sm:p-8 w-full max-w-3xl`}>
        <h1 className="text-xl font-extrabold text-slate-800 dark:text-slate-100 mb-5 text-center">최종 증폭 결과 분석</h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
          <div className="bg-blue-50 dark:bg-blue-950/60 p-4 rounded-2xl border border-blue-200 dark:border-blue-900 text-center">
            <h3 className="text-blue-800 dark:text-blue-300 text-xs font-bold mb-1">전체 DNA 개수</h3>
            <p className="text-2xl tabular-nums text-blue-600 dark:text-blue-300 font-bold">2<sup>n</sup> = {totalN.toLocaleString()}</p>
          </div>
          <div className="bg-red-50 dark:bg-red-950/60 p-4 rounded-2xl border border-red-200 dark:border-red-900 text-center">
            <h3 className="text-red-800 dark:text-red-300 text-xs font-bold mb-1">표적 DNA 개수</h3>
            <p className="text-2xl tabular-nums text-red-600 dark:text-red-300 font-bold">2<sup>n</sup> - 2n = {targetN.toLocaleString()}</p>
          </div>
        </div>
        <div className="bg-slate-50 dark:bg-slate-700/40 border border-slate-200 dark:border-slate-600 rounded-2xl p-4 sm:p-6">
          <h4 className="text-center text-xs text-slate-500 dark:text-slate-400 mb-2">DNA 증폭 곡선 (선형 스케일)</h4>
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-[600px] h-auto bg-white dark:bg-slate-800 mx-auto border border-slate-200 dark:border-slate-600 rounded-xl shadow-sm mb-2" role="img" aria-label="사이클에 따른 DNA 증폭 곡선">
            {[0, 0.5, 1].map((f) => (
              <g key={f}>
                <line x1={padL} x2={width - padR} y1={yAt(f * maxVal)} y2={yAt(f * maxVal)} stroke="#94a3b8" strokeOpacity="0.3" strokeDasharray={f === 0 ? undefined : '3 4'} />
                <text x={padL - 6} y={yAt(f * maxVal) + 3} textAnchor="end" fontSize="9" fill="#94a3b8">{f === 0 ? '0' : f === 1 ? '2³⁰' : '2²⁹'}</text>
              </g>
            ))}
            {xTicks.map((t) => (
              <text key={t} x={xAt(t)} y={height - padB + 14} textAnchor="middle" fontSize="9" fill="#94a3b8">{t}</text>
            ))}
            <polyline points={getPoints(false)} fill="none" stroke="#2563eb" strokeWidth="6" strokeOpacity="0.35" strokeLinejoin="round" />
            <polyline points={getPoints(true)} fill="none" stroke="#dc2626" strokeWidth="2" strokeLinejoin="round" />
            <line x1={xAt(graphCycle)} x2={xAt(graphCycle)} y1={padT} y2={height - padB} stroke="#64748b" strokeOpacity="0.45" strokeDasharray="3 3" />
            <circle cx={xAt(graphCycle)} cy={yAt(valueAt(graphCycle, false))} r="4" fill="#2563eb" stroke="#fff" strokeWidth="1.5" />
            <circle cx={xAt(graphCycle)} cy={yAt(valueAt(graphCycle, true))} r="4" fill="#dc2626" stroke="#fff" strokeWidth="1.5" />
            <text x={width / 2} y={height - 14} textAnchor="middle" fontSize="10" fill="#64748b">Cycles (n)</text>
            <text x={14} y={height / 2 - 6} transform={`rotate(-90 14,${height / 2 - 6})`} textAnchor="middle" fontSize="10" fill="#64748b">Amount</text>
            <g fontSize="10" fill="#64748b">
              <line x1={padL + 10} x2={padL + 28} y1={padT + 2} y2={padT + 2} stroke="#2563eb" strokeWidth="2.5" />
              <text x={padL + 33} y={padT + 5}>전체 DNA</text>
              <line x1={padL + 100} x2={padL + 118} y1={padT + 2} y2={padT + 2} stroke="#dc2626" strokeWidth="2.5" />
              <text x={padL + 123} y={padT + 5}>표적 DNA</text>
            </g>
          </svg>
          <div className="max-w-xs mx-auto text-center">
            <label htmlFor="cyc" className="flex items-center justify-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 mb-3">사이클 수 <span className="min-w-[2.25rem] px-2.5 py-0.5 rounded-full bg-blue-600 text-white font-bold tabular-nums shadow shadow-blue-600/25">{graphCycle}</span></label>
            <input id="cyc" type="range" min="1" max="30" value={graphCycle} onChange={(e) => setGraphCycle(Number(e.target.value))} className="w-full cursor-pointer accent-blue-600" />
          </div>
        </div>
        <p className="text-sm text-slate-700 dark:text-slate-200 text-center mt-5 bg-slate-100 dark:bg-slate-700/60 p-3.5 rounded-2xl font-medium leading-relaxed">
          분석 가능한 충분한 양을 확보하면서 실험 재료의 질을 유지하기 위해 실제로는 약 30 사이클 정도를 반복합니다.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
          <button onClick={restart} className="bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-100 font-bold py-4 rounded-2xl hover:bg-slate-300 dark:hover:bg-slate-600 transition">첫 화면으로 돌아가기</button>
          <button onClick={() => { restart(); setPhase('input'); }} className="bg-slate-800 dark:bg-blue-600 text-white font-bold py-4 rounded-2xl hover:bg-slate-900 dark:hover:bg-blue-700 transition shadow-lg">다른 서열로 다시 해보기</button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-3 sm:p-6">
      {phase !== 'sim' && <Stepper phase={phase} />}
      {phase === 'intro' && renderIntro()}
      {phase === 'materials' && renderMaterials()}
      {phase === 'input' && renderInput()}
      {phase === 'sim' && renderSimulation()}
      {phase === 'result' && renderResult()}
      <button
        onClick={() => setDark((d) => !d)}
        aria-label="밝게/어둡게 전환"
        className="fixed right-4 bottom-4 w-11 h-11 rounded-full bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-100 shadow-lg ring-1 ring-slate-200 dark:ring-slate-600 text-lg hover:scale-105 transition z-50"
      >◐</button>
    </div>
  );
};

createRoot(document.getElementById('root')).render(<App />);
