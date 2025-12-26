
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { RitualState } from './types';
import StarBackground from './components/StarBackground';
import { analyzeMovementAndRead, generateAnimeVision } from './services/geminiService';

const AUDIO_ASSETS: Record<string, string> = {
  CHIME: "https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3",
  HEALING: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3", 
  MYSTIC: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-17.mp3", 
  WARNING: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3",
  EMPOWERING: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
  CALM: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-15.mp3",
  INTENSE: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3",
  MELANCHOLY: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-10.mp3"
};

const App: React.FC = () => {
  const [state, setState] = useState<RitualState>(RitualState.IDLE);
  const [question, setQuestion] = useState('');
  const [reading, setReading] = useState<string | null>(null);
  const [animeImage, setAnimeImage] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [captureProgress, setCaptureProgress] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const framesRef = useRef<string[]>([]);
  
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const chimeRef = useRef<HTMLAudioElement | null>(null);
  const [activeStream, setActiveStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    chimeRef.current = new Audio(AUDIO_ASSETS.CHIME);
    return () => stopAllMedia();
  }, []);

  const stopAllMedia = () => {
    if (activeStream) {
      activeStream.getTracks().forEach(t => t.stop());
      setActiveStream(null);
    }
    if (musicRef.current) {
      musicRef.current.pause();
      musicRef.current = null;
    }
  };

  useEffect(() => {
    if (videoRef.current && activeStream) {
      videoRef.current.srcObject = activeStream;
    }
  }, [activeStream]);

  const playDynamicMusic = (text: string) => {
    if (musicRef.current) musicRef.current.pause();
    
    let vibeUrl = AUDIO_ASSETS.MYSTIC;
    const vibes = Object.keys(AUDIO_ASSETS).filter(k => k !== 'CHIME');
    for (const v of vibes) {
      if (text.includes(`[VIBE: ${v}]`)) {
        vibeUrl = AUDIO_ASSETS[v];
        break;
      }
    }

    const newMusic = new Audio(vibeUrl);
    newMusic.loop = true;
    newMusic.volume = 0;
    musicRef.current = newMusic;
    
    newMusic.play().then(() => {
      let vol = 0;
      const fadeIn = setInterval(() => {
        if (vol < 0.2) {
          vol += 0.01;
          if (musicRef.current) musicRef.current.volume = vol;
        } else {
          clearInterval(fadeIn);
        }
      }, 100);
    }).catch(() => {});
  };

  const startRitual = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setActiveStream(stream);
      setState(RitualState.PREPARING);
    } catch (err) {
      alert('请开启摄像头权限以连接命运之镜。');
    }
  };

  const captureFrame = useCallback(() => {
    if (videoRef.current && canvasRef.current && state === RitualState.CONCENTRATING) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
        const frameData = canvasRef.current.toDataURL('image/jpeg', 0.5);
        framesRef.current.push(frameData);
        setCaptureProgress(prev => Math.min(prev + 2.5, 100));
        if (framesRef.current.length > 30) framesRef.current.shift();
      }
    }
  }, [state]);

  useEffect(() => {
    let interval: number;
    if (state === RitualState.CONCENTRATING) {
      interval = window.setInterval(captureFrame, 150);
    }
    return () => clearInterval(interval);
  }, [state, captureFrame]);

  const resetRitual = () => {
    stopAllMedia();
    setReading(null);
    setAnimeImage(null);
    setQuestion('');
    setCaptureProgress(0);
    setLoadingMessage('');
    framesRef.current = [];
    setState(RitualState.IDLE);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const extractSection = (text: string | null, pattern: RegExp, fallback: string = "等待真理显现...") => {
    if (!text) return fallback;
    const clean = text.replace(/[*#>`]/g, '').replace(/\[VIBE:.*?\]/g, '');
    const match = clean.match(pattern);
    return match ? match[1].trim() : fallback;
  };

  const handleDraw = async () => {
    if (captureProgress < 20) return;
    setState(RitualState.DRAWING);
    setLoadingMessage('正在跨越虚实边界解析灵觉...');
    
    try {
      const lastFrame = framesRef.current[framesRef.current.length - 1];
      const movementFrames = [...framesRef.current];
      
      const [readingResult, animeResult] = await Promise.all([
        analyzeMovementAndRead(question, movementFrames, 'SINGLE'),
        generateAnimeVision(lastFrame)
      ]);
      
      setReading(readingResult);
      setAnimeImage(animeResult);
      setState(RitualState.READING);
      playDynamicMusic(readingResult);
      
      if (activeStream) {
        activeStream.getTracks().forEach(t => t.stop());
        setActiveStream(null);
      }
    } catch (error: any) {
      console.error("仪式错误:", error);
      alert("连接受到时空扰动中断。请确保已在 Netlify 环境变量中配置 API_KEY。");
      resetRitual();
    }
  };

  const handleDownload = async () => {
    if (!reading || !animeImage || isDownloading) return;
    setIsDownloading(true);

    try {
      const cardName = extractSection(reading, /牌名：(.+?)\s*(\n|$)/);
      const position = extractSection(reading, /位置：(.+?)\s*(\n|$)/);
      const mirrorText = extractSection(reading, /【🪞 这张牌在回应你什么】\s*([\s\S]+?)(?=\n【✨|$)/);
      const pathText = extractSection(reading, /【✨ 给你的指引】\s*([\s\S]+?)(?=\n【🌙|$)/);
      const blessing = extractSection(reading, /【🌙 一句话祝福】\s*([\s\S]+?)(?=\n\[VIBE|$)/);

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const width = 1000;
      const padding = 80;
      const contentWidth = width - padding * 2;
      
      // 文字换行助手
      const measureWrapText = (text: string, fontSize: number, fontFace: string, maxWidth: number) => {
        ctx.font = `${fontSize}px ${fontFace}`;
        const chars = text.split('');
        let lines = [];
        let currentLine = '';
        for (let i = 0; i < chars.length; i++) {
          let testLine = currentLine + chars[i];
          if (ctx.measureText(testLine).width > maxWidth) {
            lines.push(currentLine);
            currentLine = chars[i];
          } else {
            currentLine = testLine;
          }
        }
        lines.push(currentLine);
        return lines;
      };

      const mirrorLines = measureWrapText(mirrorText, 32, 'Noto Serif SC', contentWidth - 40);
      const pathLines = measureWrapText(pathText, 32, 'Noto Serif SC', contentWidth - 40);
      const blessingLines = measureWrapText(blessing, 42, 'Ma Shan Zheng', contentWidth);

      // 计算动态高度
      let dynamicHeight = 150 + 750 + 150; // Header + Image + Title space
      dynamicHeight += 60 + mirrorLines.length * 45 + 60; // Mirror Block
      dynamicHeight += 60 + pathLines.length * 45 + 60; // Path Block
      dynamicHeight += blessingLines.length * 70 + 150; // Blessing + Footer

      canvas.width = width;
      canvas.height = dynamicHeight;

      // 绘制背景
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, '#020617');
      grad.addColorStop(0.5, '#0f172a');
      grad.addColorStop(1, '#020617');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // 绘制点点繁星
      ctx.fillStyle = '#fff';
      for(let i=0; i<120; i++) {
        ctx.globalAlpha = Math.random() * 0.4;
        ctx.beginPath();
        ctx.arc(Math.random()*canvas.width, Math.random()*canvas.height, Math.random()*1.5, 0, Math.PI*2);
        ctx.fill();
      }
      ctx.globalAlpha = 1.0;

      // 绘制标题
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 45px Ma Shan Zheng';
      ctx.fillText('Tarot Vision · 命运之镜', canvas.width / 2, 90);

      // 绘制灵识成像
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = animeImage;
      await new Promise((res) => (img.onload = res));
      const imgSize = 720;
      const imgX = (canvas.width - imgSize) / 2;
      const imgY = 160;
      
      ctx.shadowBlur = 40;
      ctx.shadowColor = 'rgba(251, 191, 36, 0.4)';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4;
      ctx.strokeRect(imgX - 5, imgY - 5, imgSize + 10, imgSize + 10);
      ctx.shadowBlur = 0;
      ctx.drawImage(img, imgX, imgY, imgSize, imgSize);

      // 绘制卡牌名
      let currentY = imgY + imgSize + 100;
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 80px Ma Shan Zheng';
      ctx.fillText(cardName, canvas.width / 2, currentY);
      currentY += 60;
      ctx.fillStyle = '#fbbf24';
      ctx.font = '28px sans-serif';
      ctx.fillText(`— ${position} —`, canvas.width / 2, currentY);
      currentY += 100;

      // 通用区块绘制函数
      const drawBlock = (title: string, lines: string[], color: string, titleIcon: string) => {
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        const blockHeight = 60 + lines.length * 45 + 40;
        ctx.roundRect(padding, currentY - 40, contentWidth, blockHeight, 30);
        ctx.fill();
        
        ctx.textAlign = 'left';
        ctx.fillStyle = color;
        ctx.font = 'bold 36px Ma Shan Zheng';
        ctx.fillText(`${titleIcon} ${title}`, padding + 40, currentY);
        currentY += 60;
        
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '32px Noto Serif SC';
        lines.forEach(l => {
          ctx.fillText(l, padding + 40, currentY);
          currentY += 45;
        });
        currentY += 60;
      };

      drawBlock('当下之镜', mirrorLines, '#fde68a', '🪞');
      drawBlock('予你之径', pathLines, '#93c5fd', '✨');

      // 绘制祝福
      currentY += 20;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(251, 191, 36, 0.9)';
      ctx.font = 'italic 42px Ma Shan Zheng';
      blessingLines.forEach(l => {
        ctx.fillText(l, canvas.width / 2, currentY);
        currentY += 70;
      });

      // 页脚
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#fff';
      ctx.font = '20px monospace';
      ctx.fillText('DESIGNED BY AI DESTINY ENGINE • FATE MIRROR', canvas.width/2, dynamicHeight - 60);

      // 下载
      const link = document.createElement('a');
      link.download = `Fate_Vision_${cardName}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error("导出失败", err);
      alert("图卷生成受阻，请稍后再试。");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-start p-4 md:p-8 relative selection:bg-amber-500/30 text-slate-200 overflow-x-hidden">
      <StarBackground />
      
      <header className="text-center mb-12 pt-8 animate-fade-in relative z-10 w-full">
        <h1 className="text-5xl md:text-7xl font-bold chinese-font tracking-[0.3em] text-amber-200 drop-shadow-[0_0_30px_rgba(251,191,36,0.6)]">
          Tarot Vision
        </h1>
        <p className="mt-4 text-[12px] tracking-[1em] text-amber-500/50 uppercase font-mono">命运之镜 · Neural Oracle</p>
      </header>

      <main className={`w-full max-w-6xl transition-all duration-1000 relative z-10 ${state === RitualState.READING ? 'max-w-4xl' : ''}`}>
        <div className="bg-[#020617]/80 backdrop-blur-3xl border border-white/10 rounded-[4rem] overflow-hidden shadow-[0_0_120px_rgba(0,0,0,0.9)] flex flex-col transition-all duration-1000 md:flex-row min-h-[700px]">
          
          {state !== RitualState.READING && (
            <div className="w-full md:w-1/2 p-10 md:p-16 flex flex-col gap-10 relative border-b md:border-b-0 md:border-r border-white/5 transition-all">
              {state === RitualState.IDLE ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center space-y-16 animate-fade-in py-10">
                  <div className="relative group cursor-pointer" onClick={startRitual}>
                    <div className="w-64 h-64 rounded-full border border-amber-500/20 flex items-center justify-center bg-amber-500/5 shadow-[inset_0_0_60px_rgba(251,191,36,0.1)] group-hover:bg-amber-500/15 transition-all duration-1000">
                      <span className="text-9xl group-hover:scale-110 transition-transform duration-1000 filter drop-shadow-[0_0_20px_rgba(251,191,36,0.5)]">🔮</span>
                    </div>
                    <div className="absolute -inset-6 border border-amber-500/10 rounded-full animate-[spin_60s_linear_infinite]"></div>
                  </div>
                  <button onClick={startRitual} className="px-20 py-6 bg-gradient-to-r from-amber-600 to-amber-400 text-slate-950 font-black rounded-full hover:scale-105 active:scale-95 transition-all tracking-[0.5em] shadow-[0_10px_40px_rgba(251,191,36,0.3)] uppercase text-sm">
                    开启镜像仪式
                  </button>
                </div>
              ) : (
                <div className="flex-1 flex flex-col gap-8">
                  <div className="relative rounded-[3.5rem] overflow-hidden aspect-video md:aspect-[4/3] bg-black border border-white/10 shadow-inner group mystic-mirror">
                    <video ref={videoRef} autoPlay muted playsInline className={`w-full h-full object-cover scale-x-[-1] transition-all duration-1000 ${state === RitualState.DRAWING ? 'blur-[100px] opacity-30' : ''}`} />
                    <canvas ref={canvasRef} className="hidden" width={640} height={480} />
                    
                    {state === RitualState.CONCENTRATING && (
                       <div className="absolute inset-0 pointer-events-none">
                         <div className="absolute inset-0 border-[6px] border-amber-500/10 rounded-[3.5rem] animate-pulse"></div>
                         <div className="absolute w-full h-[3px] bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_30px_rgba(251,191,36,1)] top-0 left-0 animate-scan"></div>
                       </div>
                    )}
                    
                    {state === RitualState.DRAWING && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-amber-200 p-8 text-center bg-black/40">
                        <div className="w-20 h-20 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mb-10"></div>
                        <p className="font-light tracking-[1em] text-3xl chinese-font animate-pulse">{loadingMessage}</p>
                      </div>
                    )}
                  </div>

                  {state === RitualState.PREPARING && (
                    <div className="space-y-8 animate-fade-in-up">
                      <div className="bg-white/5 p-8 rounded-[3rem] border border-white/10 shadow-inner backdrop-blur-md">
                        <textarea value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="闭上眼，在意识中映照出你的困惑..." className="w-full bg-transparent focus:outline-none h-32 text-2xl font-light leading-relaxed placeholder:text-slate-700 transition-all resize-none" />
                      </div>
                      <button onClick={() => setState(RitualState.CONCENTRATING)} className="w-full py-8 bg-white text-black font-black rounded-[2.5rem] hover:bg-amber-50 active:scale-[0.98] transition-all tracking-[0.6em] shadow-2xl text-lg">
                        凝聚心智
                      </button>
                    </div>
                  )}

                  {state === RitualState.CONCENTRATING && (
                    <div className="space-y-12 py-6 animate-fade-in">
                      <div className="text-center space-y-4">
                        <p className="chinese-font text-4xl text-amber-100 tracking-[0.2em] animate-pulse">“在镜前描绘你的灵觉”</p>
                        <p className="text-[11px] uppercase tracking-[1em] text-slate-600">Observation Mode Active</p>
                      </div>
                      <div className="h-[4px] bg-white/5 rounded-full overflow-hidden mx-16 border border-white/5">
                        <div className="h-full bg-gradient-to-r from-amber-800 via-amber-400 to-amber-800 transition-all duration-300 shadow-[0_0_20px_rgba(251,191,36,0.8)]" style={{ width: `${captureProgress}%` }} />
                      </div>
                      <div className="flex justify-center">
                        <button onClick={handleDraw} disabled={captureProgress < 20} className={`px-28 py-6 rounded-full font-black tracking-[0.6em] transition-all transform active:scale-95 text-lg ${captureProgress < 20 ? 'bg-slate-900 text-slate-700 cursor-not-allowed opacity-50' : 'bg-amber-500 text-black hover:scale-105 shadow-[0_0_50px_rgba(251,191,36,0.4)]'}`}>
                          完成捕捉
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className={`flex flex-col relative transition-all duration-1000 ${state === RitualState.READING ? 'w-full p-10 md:p-20' : 'w-full md:w-1/2 p-10 md:p-16 bg-black/60'}`}>
            {state === RitualState.READING ? (
              <div className="flex-1 space-y-24 animate-fade-in relative z-10 flex flex-col items-center w-full">
                {animeImage && (
                  <div className="w-full aspect-square max-w-[450px] rounded-[5rem] overflow-hidden border border-white/10 shadow-[0_0_100px_rgba(0,0,0,1)] relative group">
                    <img src={animeImage} alt="Vision" className="w-full h-full object-cover transition-transform duration-[12s] group-hover:scale-125" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent"></div>
                    <div className="absolute bottom-10 left-0 w-full text-center">
                      <span className="text-[11px] uppercase tracking-[0.6em] text-amber-200 font-black px-10 py-4 bg-black/70 backdrop-blur-2xl rounded-full border border-white/10 shadow-2xl">灵识成像 · Vision Result</span>
                    </div>
                  </div>
                )}
                
                <div className="card-container w-72 aspect-[2/3] max-h-[450px] relative z-50 drop-shadow-[0_0_100px_rgba(251,191,36,0.2)]">
                  <div className="card-inner w-full h-full relative is-flipped origin-center">
                    <div className="card-front rounded-[3rem] bg-[#020617] border border-amber-500/20 flex items-center justify-center">
                      <span className="text-7xl opacity-10 chinese-font">命</span>
                    </div>
                    <div className="card-back rounded-[3rem] bg-gradient-to-br from-[#111827] via-[#020617] to-[#111827] border-2 border-amber-400/50 flex flex-col items-center justify-center p-10 shadow-2xl overflow-hidden shimmer">
                      <div className="text-[10px] tracking-[0.8em] text-amber-500/40 mb-8 uppercase font-black font-mono">Neural Oracle</div>
                      <div className="text-5xl font-bold text-amber-100 mb-4 chinese-font text-center leading-snug drop-shadow-2xl">{extractSection(reading, /牌名：(.+?)\s*(\n|$)/)}</div>
                      <div className="text-[12px] px-8 py-3 bg-amber-500/10 rounded-full text-amber-400 border border-amber-500/20 mb-12 font-black uppercase tracking-[0.3em] text-center shadow-inner">{extractSection(reading, /位置：(.+?)\s*(\n|$)/)}</div>
                      <div className="w-full border-t border-white/5 pt-8 flex justify-between items-center opacity-40">
                        <span className="text-[9px] font-mono tracking-widest">VER. 2.0</span>
                        <span className="text-[12px]">✦</span>
                        <span className="text-[9px] font-mono tracking-widest">FATE ENGINE</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="w-full max-w-3xl space-y-20">
                  <section className="space-y-8 bg-amber-500/[0.02] p-12 rounded-[4rem] border border-white/5 backdrop-blur-3xl shadow-2xl">
                    <div className="flex items-center gap-6">
                      <div className="w-14 h-14 rounded-3xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20"><span className="text-3xl filter drop-shadow-[0_0_10px_rgba(251,191,36,0.5)]">🖐️</span></div>
                      <h3 className="text-amber-200 font-bold chinese-font text-3xl tracking-[0.3em]">命运轨迹记录</h3>
                    </div>
                    <div className="space-y-8 pl-8 border-l border-amber-500/20 text-left">
                      <div><p className="text-[11px] text-amber-500/40 uppercase tracking-[0.4em] font-black mb-3 font-mono">动作捕捉 Observation</p><p className="text-slate-100 text-xl leading-relaxed font-light">{extractSection(reading, /动作捕捉：(.+?)\s*\n/)}</p></div>
                      <div><p className="text-[11px] text-amber-500/40 uppercase tracking-[0.4em] font-black mb-3 font-mono">灵性分析 Resonance</p><p className="italic text-amber-200/90 text-lg font-light leading-relaxed">“{extractSection(reading, /灵性分析：(.+?)\s*\n/)}”</p></div>
                    </div>
                  </section>
                  
                  <section className="space-y-8 text-left">
                    <div className="flex items-center gap-6"><span className="text-4xl opacity-40">🪞</span><h3 className="text-amber-100 font-bold chinese-font text-4xl tracking-[0.2em]">当下之镜</h3></div>
                    <p className="text-slate-300 leading-relaxed text-xl font-light border-l border-white/10 pl-10">{extractSection(reading, /【🪞 这张牌在回应你什么】\s*([\s\S]+?)(?=\n【✨|$)/)}</p>
                  </section>

                  <section className="space-y-8 text-left">
                    <div className="flex items-center gap-6"><span className="text-4xl text-blue-400/50">✨</span><h3 className="text-blue-100 font-bold chinese-font text-4xl tracking-[0.2em]">予你之径</h3></div>
                    <p className="text-slate-300 leading-relaxed text-xl font-light border-l border-blue-500/10 pl-10">{extractSection(reading, /【✨ 给你的指引】\s*([\s\S]+?)(?=\n【🌙|$)/)}</p>
                  </section>

                  <div className="py-24 border-t border-white/10 text-center space-y-12 pb-16">
                    <p className="text-amber-200 italic chinese-font text-5xl leading-relaxed tracking-[0.3em] px-10 drop-shadow-[0_0_20px_rgba(251,191,36,0.3)]">
                      {extractSection(reading, /【🌙 一句话祝福】\s*([\s\S]+?)(?=\n\[VIBE|$)/)}
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-8 pt-6">
                      <button 
                        onClick={handleDownload} 
                        disabled={isDownloading} 
                        className="px-12 py-5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-[2rem] text-slate-400 hover:text-amber-200 transition-all text-[11px] tracking-[0.5em] font-black uppercase active:scale-95 shadow-2xl backdrop-blur-md"
                      >
                        {isDownloading ? '图卷生成中...' : '保存命运图卷'}
                      </button>
                      <button onClick={resetRitual} className="px-16 py-6 bg-white/5 border border-white/10 rounded-full text-slate-500 hover:text-amber-200 hover:bg-white/10 transition-all text-xs tracking-[0.8em] uppercase font-black">重置连接 Reset Ritual</button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-900 opacity-20 animate-pulse text-center min-h-[600px]">
                <span className="text-[15rem] mb-12 font-thin select-none">✦</span>
                <p className="tracking-[2em] uppercase text-[10px] font-mono ml-8">Aether Link Pending</p>
              </div>
            )}
          </div>
        </div>
      </main>
      <footer className="mt-16 text-center text-slate-900 text-[11px] tracking-[1.5em] uppercase opacity-40 font-mono w-full pb-12">Tarot Vision © Fate Mirror Engine</footer>
    </div>
  );
};

export default App;
