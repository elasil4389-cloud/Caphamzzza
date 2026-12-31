import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioLines, Check, ChevronDown, Clapperboard, Clock3, Copy, Download,
  FileImage, Film, FolderOpen, Grid2X2, Headphones, ImagePlus, LayoutTemplate,
  Maximize2, MoreHorizontal, Music2, Pause, Play, Plus, Redo2, RotateCcw,
  Save, Scissors, Settings2, SlidersHorizontal, Sparkles, Trash2, Type,
  Upload, Video, Volume2, WandSparkles, X,
} from 'lucide-react';

const DB_NAME = 'caphmza-projects';
const DB_VERSION = 1;
const PROJECTS_STORE = 'projects';

function openProjectDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('Project storage is unavailable in this browser.'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(PROJECTS_STORE)) {
        request.result.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readProjects() {
  const db = await openProjectDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction(PROJECTS_STORE, 'readonly').objectStore(PROJECTS_STORE).getAll();
    request.onsuccess = () => resolve(request.result.sort((a, b) => b.updatedAt - a.updatedAt));
    request.onerror = () => reject(request.error);
  });
}

async function writeProject(project) {
  const db = await openProjectDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction(PROJECTS_STORE, 'readwrite')
      .objectStore(PROJECTS_STORE).put(project);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function removeProject(id) {
  const db = await openProjectDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction(PROJECTS_STORE, 'readwrite')
      .objectStore(PROJECTS_STORE).delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function formatTime(seconds = 0) {
  const value = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(value / 60).toString().padStart(2, '0')}:${(value % 60).toString().padStart(2, '0')}`;
}

function newProject(name = 'Untitled project') {
  return {
    id: crypto.randomUUID(),
    name,
    updatedAt: Date.now(),
    clips: [],
    title: '',
    aspectRatio: '16:9',
  };
}

function BrandMark({ small = false }) {
  return (
    <div className={`brand-mark${small ? ' brand-mark-small' : ''}`} aria-label="CAPHMZA">
      <span>C</span>
      <i />
    </div>
  );
}

function formatDate(timestamp) {
  if (!timestamp) return 'Just now';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(timestamp);
}

export default function App() {
  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState(null);
  const [screen, setScreen] = useState('home');
  const [activeClipId, setActiveClipId] = useState(null);
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const fileInput = useRef(null);
  const videoRef = useRef(null);
  const imageRef = useRef(null);
  const audioRef = useRef(null);
  const exportRef = useRef(null);
  const projectRef = useRef(project);

  useEffect(() => { projectRef.current = project; }, [project]);

  const refreshProjects = useCallback(async () => {
    try {
      setProjects(await readProjects());
    } catch (error) {
      setNotice(error.message || 'Unable to load saved projects.');
    }
  }, []);

  useEffect(() => { refreshProjects(); }, [refreshProjects]);

  useEffect(() => {
    if (!project) return undefined;
    const timer = window.setTimeout(async () => {
      setSaving(true);
      const record = {
        ...project,
        updatedAt: Date.now(),
        clips: project.clips.map(({ url, ...clip }) => clip),
      };
      try {
        await writeProject(record);
        await refreshProjects();
      } catch (error) {
        setNotice(error.message || 'Project could not be saved on this device.');
      } finally {
        setSaving(false);
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [project, refreshProjects]);

  useEffect(() => () => {
    projectRef.current?.clips.forEach((clip) => {
      if (clip.url) URL.revokeObjectURL(clip.url);
    });
    if (exportRef.current) window.clearInterval(exportRef.current);
  }, []);

  const activeClip = project?.clips.find((clip) => clip.id === activeClipId) || null;

  const openProject = useCallback((saved) => {
    const restored = {
      ...saved,
      clips: saved.clips.map((clip) => ({ ...clip, url: URL.createObjectURL(clip.blob) })),
    };
    setProject(restored);
    setActiveClipId(restored.clips[0]?.id || null);
    setPlayhead(0);
    setPlaying(false);
    setScreen('studio');
  }, []);

  const createProject = useCallback((name) => {
    const created = newProject(name);
    setProject(created);
    setActiveClipId(null);
    setPlayhead(0);
    setScreen('studio');
  }, []);

  const importFiles = useCallback((files) => {
    if (!project) return;
    const supported = Array.from(files).filter((file) => (
      file.type.startsWith('video/') || file.type.startsWith('audio/') || file.type.startsWith('image/')
    ));
    if (!supported.length) {
      setNotice('Choose a video, image, or audio file to import.');
      return;
    }
    const imported = supported.map((file) => ({
      id: crypto.randomUUID(),
      name: file.name,
      type: file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : 'image',
      mime: file.type,
      size: file.size,
      duration: file.type.startsWith('image/') ? 5 : 0,
      start: 0,
      end: file.type.startsWith('image/') ? 5 : 0,
      blob: file,
      url: URL.createObjectURL(file),
    }));
    setProject((current) => ({ ...current, clips: [...current.clips, ...imported] }));
    setActiveClipId(imported[0].id);
    setPlayhead(0);
    setPlaying(false);
    setNotice(`${imported.length} file${imported.length === 1 ? '' : 's'} added to your project.`);
  }, [project]);

  const patchClip = (id, updates) => {
    setProject((current) => ({
      ...current,
      clips: current.clips.map((clip) => clip.id === id ? { ...clip, ...updates } : clip),
    }));
  };

  const splitClip = () => {
    if (!activeClip || activeClip.type === 'audio') {
      setNotice('Select a video or image to split.');
      return;
    }
    const at = playhead;
    if (at <= activeClip.start + 0.15 || at >= activeClip.end - 0.15) {
      setNotice('Move the playhead inside the selected clip before splitting.');
      return;
    }
    const second = { ...activeClip, id: crypto.randomUUID(), start: at, name: `${activeClip.name} (split)` };
    patchClip(activeClip.id, { end: at });
    setProject((current) => {
      const index = current.clips.findIndex((clip) => clip.id === activeClip.id);
      const clips = [...current.clips];
      clips.splice(index + 1, 0, second);
      return { ...current, clips };
    });
    setActiveClipId(second.id);
    setNotice('Clip split at the playhead.');
  };

  const deleteClip = (id) => {
    const clip = project.clips.find((item) => item.id === id);
    const remaining = project.clips.filter((item) => item.id !== id);
    if (clip?.url && !remaining.some((item) => item.url === clip.url)) URL.revokeObjectURL(clip.url);
    setProject((current) => ({ ...current, clips: current.clips.filter((item) => item.id !== id) }));
    if (activeClipId === id) setActiveClipId(remaining[0]?.id || null);
    setPlayhead(0);
  };

  const selectClip = (clip) => {
    setActiveClipId(clip.id);
    setPlayhead(clip.start || 0);
    setPlaying(false);
  };

  const handleMetadata = (event) => {
    const duration = Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0;
    if (activeClip && duration > 0 && (!activeClip.duration || activeClip.duration !== duration)) {
      patchClip(activeClip.id, { duration, end: activeClip.end || duration });
    }
  };

  const handleMediaTimeUpdate = (event) => {
    const currentTime = event.currentTarget.currentTime;
    if (activeClip && currentTime >= activeClip.end) {
      event.currentTarget.pause();
      setPlaying(false);
      setPlayhead(activeClip.end);
      return;
    }
    setPlayhead(currentTime);
  };

  const updateName = (name) => setProject((current) => ({ ...current, name }));

  const exportVideo = async () => {
    if (!activeClip || !['video', 'image'].includes(activeClip.type)) {
      setNotice('Select a video or image clip to export.');
      return;
    }
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
      setNotice('This browser does not support in-browser video export.');
      return;
    }
    const video = videoRef.current;
    const image = imageRef.current;
    const source = activeClip.type === 'video' ? video : image;
    if (!source) return;
    const canvas = document.createElement('canvas');
    const width = source.videoWidth || source.naturalWidth || 1280;
    const height = source.videoHeight || source.naturalHeight || 720;
    const scale = Math.min(1, 1920 / Math.max(width, height));
    canvas.width = Math.max(2, Math.round(width * scale / 2) * 2);
    canvas.height = Math.max(2, Math.round(height * scale / 2) * 2);
    const context = canvas.getContext('2d');
    if (!context) {
      setNotice('This browser cannot create a video canvas.');
      return;
    }
    const canvasStream = canvas.captureStream(30);
    let combined = canvasStream;
    let recorder;
    try {
      const supportedMime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        .find((mime) => MediaRecorder.isTypeSupported(mime));
      if (!supportedMime) throw new Error('WebM export is not supported by this browser.');
      if (activeClip.type === 'video' && source.captureStream) {
        source.currentTime = activeClip.start || 0;
        await new Promise((resolve, reject) => {
          if (source.readyState >= 2) resolve();
          else {
            source.oncanplay = resolve;
            source.onerror = () => reject(new Error('The selected video could not be decoded.'));
          }
        });
        const sourceStream = source.captureStream();
        sourceStream.getAudioTracks().forEach((track) => canvasStream.addTrack(track));
        combined = canvasStream;
      }
      recorder = new MediaRecorder(combined, { mimeType: supportedMime });
      const chunks = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      const completed = new Promise((resolve, reject) => {
        recorder.onerror = () => reject(new Error('The browser could not finish this export.'));
        recorder.onstop = () => resolve(new Blob(chunks, { type: supportedMime }));
      });
      recorder.start(250);
      setExporting(true);
      setNotice('Rendering your clip in real time…');
      const draw = () => {
        context.fillStyle = '#101014';
        context.fillRect(0, 0, canvas.width, canvas.height);
        if (activeClip.type === 'video' && source.readyState >= 2) {
          context.drawImage(source, 0, 0, canvas.width, canvas.height);
        } else if (activeClip.type === 'image' && source.complete) {
          context.drawImage(source, 0, 0, canvas.width, canvas.height);
        }
        if (project.title) {
          const fontSize = Math.max(24, Math.round(canvas.width * 0.045));
          context.font = `600 ${fontSize}px system-ui, sans-serif`;
          context.textAlign = 'center';
          context.textBaseline = 'middle';
          context.lineWidth = Math.max(2, fontSize / 12);
          context.strokeStyle = 'rgba(0, 0, 0, .8)';
          context.fillStyle = '#fff';
          context.strokeText(project.title, canvas.width / 2, canvas.height / 2);
          context.fillText(project.title, canvas.width / 2, canvas.height / 2);
        }
        if (exportRef.current) exportRef.current = window.requestAnimationFrame(draw);
      };
      draw();
      if (activeClip.type === 'video') {
        await source.play();
        await new Promise((resolve) => {
          source.onended = resolve;
          source.ontimeupdate = () => {
            if (source.currentTime >= activeClip.end) {
              source.pause();
              resolve();
            }
          };
        });
      } else {
        await new Promise((resolve) => window.setTimeout(resolve, Math.min(15000, Math.max(1000, (activeClip.end - activeClip.start) * 1000))));
      }
      if (recorder.state !== 'inactive') recorder.stop();
      const blob = await completed;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${project.name.replace(/[^a-z0-9-_ ]/gi, '').trim() || 'caphmza-export'}.webm`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      setNotice('Export complete — WebM video saved to your device.');
    } catch (error) {
      if (recorder?.state !== 'inactive') recorder.stop();
      setNotice(error.message || 'Export failed.');
    } finally {
      if (exportRef.current) {
        window.cancelAnimationFrame(exportRef.current);
        exportRef.current = null;
      }
      if (video) video.pause();
      setExporting(false);
      canvasStream.getTracks().forEach((track) => track.stop());
      setPlaying(false);
    }
  };

  const filteredProjects = projects.filter((item) => item.name.toLowerCase().includes(query.toLowerCase()));

  if (screen === 'home') {
    return (
      <div className="app-shell home-shell">
        <aside className="sidebar">
          <div className="brand-lockup"><BrandMark /><span>CAPHMZA<small>CREATIVE STUDIO</small></span></div>
          <button className="nav-item active"><Grid2X2 size={18} />Overview</button>
          <button className="nav-item" onClick={() => createProject()}><Clapperboard size={18} />Video studio</button>
          <button className="nav-item" onClick={() => { createProject('Photo edit'); window.setTimeout(() => fileInput.current?.click(), 50); }}><FileImage size={18} />Photo editor</button>
          <div className="sidebar-label">WORKSPACE</div>
          <button className="nav-item" onClick={refreshProjects}><FolderOpen size={18} />My projects</button>
          <button className="nav-item" onClick={() => setNotice('Template packs will be available in a future release.')}><LayoutTemplate size={18} />Templates <span className="coming-chip">SOON</span></button>
          <button className="nav-item" onClick={() => setNotice('AI tools require a configured model or service and are not available in this release.')}><Sparkles size={18} />AI studio <span className="coming-chip">SOON</span></button>
          <div className="sidebar-bottom"><div className="local-card"><div className="local-icon"><Save size={16} /></div><span>Saved on this device<small>Projects stay in this browser</small></span><Check size={15} /></div><div className="profile"><div className="avatar">C</div><span>Creator<small>Local workspace</small></span><MoreHorizontal size={18} /></div></div>
        </aside>
        <main className="home-main">
          <header className="home-topbar"><span>{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</span><button className="icon-button" aria-label="Settings" onClick={() => setNotice('Settings are coming soon.')}><Settings2 size={18} /></button></header>
          <section className="welcome">
            <div className="eyebrow"><span className="eyebrow-dot" /> YOUR CREATIVE SPACE</div>
            <h1>Make something<br /><span>worth watching.</span></h1>
            <p>Your ideas, one beautiful timeline. Pick up where you left off or start something new.</p>
            <div className="welcome-actions">
              <button className="primary-button" onClick={() => createProject()}><Plus size={18} />New project<ChevronDown size={15} /></button>
              <button className="secondary-button" onClick={() => { createProject(); window.setTimeout(() => fileInput.current?.click(), 50); }}><Upload size={17} />Import media</button>
              <input ref={fileInput} id="media-input" type="file" accept="video/*,image/*,audio/*" multiple hidden onChange={(event) => { importFiles(event.target.files); event.target.value = ''; }} />
            </div>
            <div className="feature-note"><div className="feature-orb"><Film size={18} /></div><span><strong>A simple place to start</strong><small>Import a clip, trim it, add a title, and export your edit.</small></span><span className="note-arrow">↗</span></div>
          </section>
          <section className="projects-section">
            <div className="section-heading"><div><h2>Your projects <span className="count-pill">{projects.length}</span></h2><p>Your latest work, saved automatically on this device.</p></div><div className="project-tools"><label className="search-box"><SlidersHorizontal size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects" /></label><button className="new-small" onClick={() => createProject()}><Plus size={16} />Create</button></div></div>
            {!filteredProjects.length ? (
              <div className="empty-projects"><div className="empty-icon"><Clapperboard size={22} /></div><h3>{projects.length ? 'No matching projects' : 'Your next idea starts here'}</h3><p>{projects.length ? 'Try a different search.' : 'Create a project and bring your photos, video, or sound together.'}</p>{!projects.length && <button className="text-action" onClick={() => createProject()}>Create your first project <span>→</span></button>}</div>
            ) : (
              <div className="project-grid">{filteredProjects.map((item) => (
                <article className="project-card" key={item.id}>
                  <button className="project-thumb" onClick={() => openProject(item)} aria-label={`Open ${item.name}`}>
                    <BrandMark small /><span className="thumb-open"><Play size={15} fill="currentColor" /></span>
                    <span className="thumb-resolution">{item.aspectRatio || '16:9'}</span>
                  </button>
                  <div className="project-info"><button className="project-title" onClick={() => openProject(item)}>{item.name}</button><span>{formatDate(item.updatedAt)} · {item.clips.length} media</span></div>
                  <button className="card-menu" aria-label={`Delete ${item.name}`} onClick={async () => { await removeProject(item.id); await refreshProjects(); }}><MoreHorizontal size={17} /></button>
                </article>
              ))}</div>
            )}
          </section>
          <footer className="home-footer">CAPHMZA <span>·</span> YOUR CREATIVITY. YOUR VISION. YOUR STUDIO.</footer>
        </main>
        {notice && <div className="toast"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss"><X size={15} /></button></div>}
      </div>
    );
  }

  return (
    <div className="studio-shell">
      <header className="studio-header">
        <button className="brand-lockup compact" onClick={() => { setScreen('home'); setPlaying(false); }} aria-label="Back to projects"><BrandMark small /><span>CAPHMZA<small>STUDIO</small></span></button>
        <div className="studio-project-name"><button onClick={() => setScreen('home')} className="back-projects">Projects</button><span>/</span><input aria-label="Project name" value={project.name} onChange={(event) => updateName(event.target.value)} /></div>
        <div className="header-right"><span className="save-state">{saving ? <><RotateCcw size={13} className="spin" /> Saving</> : <><Check size={14} /> Saved</>}</span><button className="header-export" onClick={exportVideo} disabled={exporting}><Download size={16} />{exporting ? 'Rendering…' : 'Export'}</button></div>
      </header>
      <div className="studio-layout">
        <aside className="tool-rail">
          <button className="rail-button selected" onClick={() => fileInput.current?.click()}><Upload size={20} /><span>Media</span></button>
          <button className="rail-button" onClick={() => setProject((current) => ({ ...current, title: current.title ? '' : 'Your title' }))}><Type size={20} /><span>Text</span></button>
          <button className="rail-button" onClick={() => setNotice('Professional transitions are planned for a future release.')}><WandSparkles size={20} /><span>Effects</span></button>
          <button className="rail-button" onClick={() => fileInput.current?.click()}><Music2 size={20} /><span>Audio</span></button>
          <div className="rail-spacer" />
          <button className="rail-button" onClick={() => setNotice('Project settings are coming soon.')}><Settings2 size={20} /><span>Settings</span></button>
        </aside>
        <section className="media-bin">
          <div className="panel-heading"><div><h2>Media</h2><span>{project.clips.length} item{project.clips.length === 1 ? '' : 's'}</span></div><button className="add-media" onClick={() => fileInput.current?.click()} aria-label="Import media"><Plus size={17} /></button></div>
          <div className="import-drop" onClick={() => fileInput.current?.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); importFiles(event.dataTransfer.files); }}>
            <input ref={fileInput} type="file" accept="video/*,image/*,audio/*" multiple hidden onChange={(event) => { importFiles(event.target.files); event.target.value = ''; }} />
            <div className="import-symbol"><ImagePlus size={20} /></div><strong>Import your media</strong><span>Video, photos, and audio</span><button className="browse-link" type="button">Browse files <span>↗</span></button>
          </div>
          {project.clips.length > 0 && <div className="media-list">{project.clips.map((clip) => (
            <button key={clip.id} className={`media-item${clip.id === activeClipId ? ' current' : ''}`} onClick={() => selectClip(clip)}>
              <span className={`media-kind ${clip.type}`}>{clip.type === 'video' ? <Video size={16} /> : clip.type === 'audio' ? <Headphones size={16} /> : <FileImage size={16} />}</span>
              <span className="media-name">{clip.name}<small>{clip.type.toUpperCase()} · {clip.size ? `${(clip.size / 1024 / 1024).toFixed(1)} MB` : 'Ready'}</small></span>
              <MoreHorizontal size={16} onClick={(event) => { event.stopPropagation(); deleteClip(clip.id); }} />
            </button>
          ))}</div>}
          <div className="local-tip"><Save size={15} /><span>Project and imported media are saved locally in this browser.</span></div>
        </section>
        <main className="preview-area">
          <div className="preview-toolbar"><div className="preview-label"><span className="live-dot" />PREVIEW</div><button className="ratio-button" onClick={() => setProject((current) => ({ ...current, aspectRatio: current.aspectRatio === '16:9' ? '9:16' : '16:9' }))}>{project.aspectRatio}<ChevronDown size={13} /></button><button className="icon-button fullscreen-button" onClick={() => document.querySelector('.preview-stage')?.requestFullscreen?.()} aria-label="Full screen preview"><Maximize2 size={16} /></button></div>
          <div className={`preview-stage ratio-${project.aspectRatio === '9:16' ? 'portrait' : 'landscape'}`}>
            {activeClip?.type === 'video' && <video ref={videoRef} className="preview-media" src={activeClip.url} playsInline controls={false} onLoadedMetadata={handleMetadata} onTimeUpdate={handleMediaTimeUpdate} onEnded={() => setPlaying(false)} />}
            {activeClip?.type === 'image' && <img ref={imageRef} className="preview-media image-preview" src={activeClip.url} alt={activeClip.name} />}
            {activeClip?.type === 'audio' && <div className="audio-preview"><div className="audio-cover"><AudioLines size={40} /></div><span>{activeClip.name}</span><audio ref={audioRef} src={activeClip.url} controls onTimeUpdate={handleMediaTimeUpdate} onLoadedMetadata={handleMetadata} /></div>}
            {!activeClip && <div className="preview-empty"><div className="preview-empty-mark"><BrandMark small /></div><strong>Your canvas awaits</strong><span>Import a video or photo to get started</span><button onClick={() => fileInput.current?.click()}><Plus size={15} />Add media</button></div>}
            {project.title && activeClip?.type !== 'audio' && <div className="canvas-title">{project.title}</div>}
          </div>
          <div className="playback-controls"><div className="playback-side"><span className="time-readout">{formatTime(playhead)} <span>/ {formatTime(activeClip?.duration)}</span></span></div><div className="transport"><button onClick={() => { setPlayhead(activeClip?.start || 0); if (videoRef.current) videoRef.current.currentTime = activeClip?.start || 0; if (audioRef.current) audioRef.current.currentTime = activeClip?.start || 0; }} aria-label="Go to start"><RotateCcw size={15} /></button><button className="play-button" onClick={() => { if (!activeClip) return; const media = activeClip.type === 'video' ? videoRef.current : activeClip.type === 'audio' ? audioRef.current : null; if (media) { if (playing) media.pause(); else { if (media.currentTime < activeClip.start || media.currentTime >= activeClip.end) media.currentTime = activeClip.start; media.play(); } setPlaying(!playing); } else if (activeClip.type === 'image') { setPlaying(!playing); window.setTimeout(() => setPlaying(false), Math.max(1000, (activeClip.end - playhead) * 1000)); } }} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button><button onClick={() => { const next = Math.min(activeClip?.end || 0, playhead + 1 / 30); setPlayhead(next); if (videoRef.current) videoRef.current.currentTime = next; }} aria-label="Step forward"><ChevronDown className="step-forward" size={15} /></button></div><div className="playback-side right"><Volume2 size={15} /><span>Fit</span></div></div>
          {activeClip?.type !== 'audio' && <input className="scrub-range" aria-label="Preview position" type="range" min={activeClip?.start || 0} max={Math.max(activeClip?.start || 0, activeClip?.end || 0)} step="0.01" value={Math.min(playhead, activeClip?.end || 0)} onChange={(event) => { const value = Number(event.target.value); setPlayhead(value); if (videoRef.current) videoRef.current.currentTime = value; }} />}
        </main>
        <aside className="inspector">
          <div className="inspector-heading"><span>Inspector</span><Settings2 size={16} /></div>
          {!activeClip ? <div className="inspector-empty"><SlidersHorizontal size={20} /><strong>Nothing selected</strong><span>Choose a clip to see its details.</span></div> : (
            <div className="inspector-content">
              <div className="inspector-file"><span className={`media-kind ${activeClip.type}`}>{activeClip.type === 'video' ? <Video size={17} /> : activeClip.type === 'audio' ? <Headphones size={17} /> : <FileImage size={17} />}</span><span>{activeClip.name}<small>{activeClip.type} clip</small></span></div>
              <label className="property-label">CLIP DURATION <span>{formatTime(activeClip.end - activeClip.start)}</span></label>
              {activeClip.type !== 'audio' && <input aria-label="Clip duration" className="duration-range" type="range" min="0.2" max={Math.max(0.2, (activeClip.duration || activeClip.end || 5) - activeClip.start)} step="0.1" value={Math.max(0.2, activeClip.end - activeClip.start)} onChange={(event) => patchClip(activeClip.id, { end: activeClip.start + Number(event.target.value) })} />}
              <div className="property-row"><span>Start</span><strong>{formatTime(activeClip.start)}</strong></div>
              <div className="property-row"><span>End</span><strong>{formatTime(activeClip.end)}</strong></div>
              {activeClip.type === 'audio' && <div className="audio-inspector-note"><Volume2 size={15} />Audio preview and playback are available.</div>}
              <div className="inspector-divider" />
              <div className="inspector-section-label">TEXT OVERLAY</div><textarea className="title-input" value={project.title} onChange={(event) => setProject((current) => ({ ...current, title: event.target.value }))} placeholder="Add a title to your video…" maxLength={120} />
              <p className="inspector-hint">Title appears centered over the preview and in your export.</p>
              <div className="inspector-divider" /><button className="delete-clip" onClick={() => deleteClip(activeClip.id)}><Trash2 size={15} />Delete clip</button>
            </div>
          )}
        </aside>
      </div>
      <section className="timeline">
        <div className="timeline-topbar"><div className="timeline-title"><span>Timeline</span><span className="timeline-divider" />{formatTime(playhead)}</div><div className="timeline-tools"><button onClick={() => fileInput.current?.click()} title="Add media"><Plus size={17} /></button><button onClick={splitClip} title="Split at playhead" disabled={!activeClip || activeClip.type === 'audio'}><Scissors size={16} /></button><button onClick={() => { if (!activeClip) return; const duplicate = { ...activeClip, id: crypto.randomUUID(), name: `${activeClip.name} copy`, blob: activeClip.blob, url: URL.createObjectURL(activeClip.blob) }; setProject((current) => ({ ...current, clips: [...current.clips, duplicate] })); setActiveClipId(duplicate.id); }} title="Duplicate clip" disabled={!activeClip}><Copy size={16} /></button><button onClick={exportVideo} title="Export"><Download size={16} /></button></div></div>
        <div className="timeline-content"><div className="track-labels"><div>VIDEO <span>V1</span></div><div>TITLE <span>T1</span></div><div>AUDIO <span>A1</span></div></div><div className="timeline-scroll"><div className="ruler"><span>00:00</span><span>00:05</span><span>00:10</span><span>00:15</span><span>00:20</span><span>00:25</span></div><div className="clip-track">{project.clips.filter((clip) => clip.type !== 'audio').map((clip) => <button key={clip.id} onClick={() => selectClip(clip)} className={`timeline-clip ${clip.type}${clip.id === activeClipId ? ' chosen' : ''}`}><span className="clip-thumb">{clip.type === 'video' ? <Film size={14} /> : <FileImage size={14} />}</span><span>{clip.name}</span><span>{formatTime(clip.end - clip.start)}</span></button>)}{!project.clips.some((clip) => clip.type !== 'audio') && <button className="timeline-empty" onClick={() => fileInput.current?.click()}><Plus size={14} />Add a video or photo</button>}</div><div className="title-track">{project.title && <span className="title-track-clip"><Type size={13} />{project.title}</span>}</div><div className="audio-track">{project.clips.filter((clip) => clip.type === 'audio').map((clip) => <button key={clip.id} onClick={() => selectClip(clip)} className={`audio-track-clip${clip.id === activeClipId ? ' chosen' : ''}`}><AudioLines size={14} />{clip.name}</button>)}{!project.clips.some((clip) => clip.type === 'audio') && <button className="timeline-empty" onClick={() => fileInput.current?.click()}><Plus size={14} />Add audio</button>}</div>{activeClip && <div className="playhead-line" style={{ left: `${Math.max(0, Math.min(100, (playhead / Math.max(activeClip.duration, 20)) * 100))}%` }} />}</div></div>
      </section>
      {notice && <div className="toast"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss"><X size={15} /></button></div>}
    </div>
  );
}
