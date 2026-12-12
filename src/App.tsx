import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Cpu,
  FolderTree,
  Play,
  Plus,
  Save,
  Square,
  Usb,
  X,
} from 'lucide-react';
import { convertPythonToBlocklyState } from './core/blockly/pythonToBlocks';
import type { LangCode } from './core/blockly/sumobotBlocks';
import {
  checkReplSnippetError,
  explainFriendlyError,
} from './core/pedagogy/learningHelpers';
import { parsePlotterLine } from './core/serial/plotterParser';
import { WebSerialCircuitPythonClient } from './core/serial/webSerialClient';
import {
  CircuitPythonSimVM,
  createInitialHardwareState,
  createTestBenchHardwareState,
  getStartingModeForRound,
  stepPhysics,
  type DebugVariableEntry,
  type OpponentMode,
  type StartingMode,
  type SimulatorHardwareState,
} from './core/simulator/sumobotEngine';
import {
  DOJO_MISSIONS,
  evaluateDojoMissions,
  loadCompletedMissions,
  saveCompletedMissions,
} from './core/simulator/dojoMissions';
import {
  createInitialTournamentState,
  mixManualDriveToMotors,
  selectTournamentRound,
  stepTournamentMatch,
  type ManualDriveInput,
  type SimControlMode,
  type SimPurposeMode,
  type TestBenchScenario,
  type TournamentMatchState,
} from './core/simulator/tournamentMatch';
import {
  BLOCKLY_PRESETS,
  INITIAL_LOCAL_FILES,
  getCopy,
  type WorkspaceFile,
} from './core/workspace/presets';
import { BlocklyCanvas } from './components/BlocklyCanvas';
import {
  ConsolePlotterPanel,
  type ConsoleEntry,
  type PlotSeriesSample,
} from './components/ConsolePlotterPanel';
import { DocumentsView } from './components/DocsAndFirmwareViews';
import { FileExplorerPanel } from './components/FileExplorerPanel';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { IdeaPlayView } from './components/IdeaPlayView';
import { LabView } from './components/LabView';
import { CircuitAccentLine } from './components/CircuitTraces';
import { PythonCodeEditor } from './components/PythonCodeEditor';
import { QuickStartModal } from './components/QuickStartModal';
import { TournamentCheckModal } from './components/TournamentCheckModal';
import { RoverBleView } from './components/RoverBleView';
import { KnnImuLabView } from './components/KnnImuLabView';
import { SimulatorPanel, type SimViewMode } from './components/SimulatorPanel';
import { SumobotSensorsView } from './components/SumobotSensorsView';
import { SumoIaView } from './components/SumoIaView';
import { SumoWebView } from './components/SumoWebView';
import { TopBar, type AppSection } from './components/TopBar';
import { OfflineIndicator } from './components/PwaControls';

type EditorMode = 'blocks' | 'split' | 'code';

const STORAGE_KEY = 'ideastudio_workspace_v3';

export default function App() {
  const [lang, setLang] = useState<LangCode>('es');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('ideastudio_dark_mode');
      if (saved !== null) return saved === 'true';
      return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });
  const [activeSection, setActiveSection] = useState<AppSection>('home');
  const [previousSection, setPreviousSection] = useState<AppSection>('home');
  const [editorMode, setEditorMode] = useState<EditorMode>('split');
  const [showExplorer, setShowExplorer] = useState(true);
  const [showSimulator, setShowSimulator] = useState(true);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [beginnerMode, setBeginnerMode] = useState(false);
  const [quickStartOpen, setQuickStartOpen] = useState(false);
  const [tournamentCheckOpen, setTournamentCheckOpen] = useState(false);
  const [requestedDocId, setRequestedDocId] = useState<string | null>(null);

  // Files state (localStorage persisted for local workspace; real board files load on USB connect)
  const [files, setFiles] = useState<WorkspaceFile[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WorkspaceFile[];
        if (Array.isArray(parsed)) {
          const localOnly = parsed.filter((f) => f.origin === 'local');
          if (localOnly.length > 0) return localOnly;
        }
      }
    } catch {
      // ignore storage errors
    }
    return [...INITIAL_LOCAL_FILES];
  });
  const [openTabIds, setOpenTabIds] = useState<string[]>([
    INITIAL_LOCAL_FILES[0].id,
    INITIAL_LOCAL_FILES[1].id,
  ]);
  const [activeFileId, setActiveFileId] = useState<string>(
    INITIAL_LOCAL_FILES[0].id,
  );

  // Blockly preset + sync state
  const [presetState, setPresetState] = useState<Record<string, unknown> | null>(
    BLOCKLY_PRESETS[0].state,
  );
  const [presetVersion, setPresetVersion] = useState(1);
  const [emitOnLoad, setEmitOnLoad] = useState(true);
  const [autoSyncToBlocks, setAutoSyncToBlocks] = useState(true);
  const [lastGeneratedCode, setLastGeneratedCode] = useState<string>('');
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const codeManuallyEditedRef = useRef(false);
  const codeToBlocksTimerRef = useRef<number | null>(null);

  // Simulator state
  const [simViewMode, setSimViewMode] = useState<SimViewMode>('dojo');
  const [simPurpose, setSimPurpose] = useState<SimPurposeMode>('battle');
  const [testScenario, setTestScenario] = useState<TestBenchScenario>('center');
  const [simControlMode, setSimControlMode] = useState<SimControlMode>('program');
  const [opponentMode, setOpponentMode] = useState<OpponentMode>('patrol');
  const [startingMode, setStartingMode] = useState<StartingMode>(0);
  const [hardware, setHardware] = useState<SimulatorHardwareState>(() =>
    createInitialHardwareState('patrol', 0),
  );
  const hardwareRef = useRef<SimulatorHardwareState>(hardware);
  const [tournament, setTournament] = useState<TournamentMatchState>(() =>
    createInitialTournamentState(),
  );
  const tournamentRef = useRef<TournamentMatchState>(tournament);
  const [manualInput, setManualInput] = useState<ManualDriveInput>({
    forward: 0,
    turn: 0,
    turbo: false,
  });
  const manualInputRef = useRef<ManualDriveInput>({
    forward: 0,
    turn: 0,
    turbo: false,
  });
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const [simRunning, setSimRunning] = useState(false);
  const vmRef = useRef<CircuitPythonSimVM | null>(null);
  const [activeDebugLine, setActiveDebugLine] = useState<number | null>(null);
  const [debugVariables, setDebugVariables] = useState<DebugVariableEntry[]>([]);
  const [lineToBlockMap, setLineToBlockMap] = useState<Record<number, string>>({});
  const [completedMissions, setCompletedMissions] = useState<string[]>(() =>
    loadCompletedMissions(),
  );
  const completedMissionsRef = useRef<string[]>(completedMissions);

  useEffect(() => {
    hardwareRef.current = hardware;
  }, [hardware]);

  // Console & Telemetry state
  const [logs, setLogs] = useState<ConsoleEntry[]>([
    {
      id: 1,
      kind: 'system',
      text: 'IdeaStudio listo — IdeaScratch + IdeaCode + Simulador Sumobot CENFOTEC.',
    },
  ]);
  const [plotHistory, setPlotHistory] = useState<PlotSeriesSample[]>([]);
  const [consoleTab, setConsoleTab] = useState<'console' | 'plotter' | 'variables'>('console');
  const [consoleCollapsed, setConsoleCollapsed] = useState(false);
  const logIdRef = useRef(2);

  // Web Serial device connection
  const serialRef = useRef<WebSerialCircuitPythonClient | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [inRepl, setInRepl] = useState(false);
  const [isLoadingDeviceFiles, setIsLoadingDeviceFiles] = useState(false);
  const [connectionNotice, setConnectionNotice] = useState<string | null>(null);
  const boardRunningRef = useRef(false);
  const circuitPyDirHandleRef = useRef<{
    getFileHandle?: (
      name: string,
      opts?: { create?: boolean },
    ) => Promise<{
      createWritable: () => Promise<{
        write: (data: string) => Promise<void>;
        close: () => Promise<void>;
      }>;
    }>;
  } | null>(null);

  const t = getCopy(lang);

  // Sync Tailwind dark class on <html> & persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('ideastudio_dark_mode', String(darkMode));
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    codeManuallyEditedRef.current = codeManuallyEdited;
  }, [codeManuallyEdited]);

  const appendLog = useCallback(
    (kind: ConsoleEntry['kind'], text: string) => {
      const id = logIdRef.current++;
      setLogs((prev) => [...prev.slice(-240), { id, kind, text }]);

      const parsed = parsePlotterLine(text);
      if (parsed) {
        const channels: Record<string, number> = {};
        parsed.channels.forEach((c) => {
          channels[c.label] = c.value;
        });
        setPlotHistory((prev) => [
          ...prev.slice(-180),
          { timestampMs: Date.now(), channels },
        ]);
      }
    },
    [],
  );

  // Initialize Web Serial client callbacks
  useEffect(() => {
    const client = new WebSerialCircuitPythonClient();
    client.onLine = (line) => appendLog('stdout', line);
    client.onReplStateChange = (active) => {
      setInRepl(active);
      if (active) {
        boardRunningRef.current = false;
      }
    };
    client.onStatusChange = (connected, label) => {
      setIsConnected(connected);
      if (!connected) {
        boardRunningRef.current = false;
        setInRepl(false);
        setIsLoadingDeviceFiles(false);
        setFiles((prev) => {
          const next = prev.filter((f) => !f.id.startsWith('serial-device-'));
          return next.length > 0 ? next : [...INITIAL_LOCAL_FILES];
        });
        setOpenTabIds((prev) => {
          const next = prev.filter((id) => !id.startsWith('serial-device-'));
          return next.length > 0 ? next : [INITIAL_LOCAL_FILES[0].id];
        });
        setActiveFileId((prev) =>
          prev.startsWith('serial-device-') ? INITIAL_LOCAL_FILES[0].id : prev,
        );
      }
      appendLog(
        'system',
        connected
          ? `USB conectado: ${label}`
          : 'Dispositivo USB desconectado.',
      );
    };
    serialRef.current = client;
    return () => {
      void client.disconnect();
    };
  }, [appendLog]);

  // Persist only local files to localStorage (never stale board files)
  useEffect(() => {
    try {
      const localOnly = files.filter((f) => f.origin === 'local');
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localOnly));
    } catch {
      // ignore quota
    }
  }, [files]);

  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0];
  const openTabs = openTabIds
    .map((id) => files.find((f) => f.id === id))
    .filter((f): f is WorkspaceFile => Boolean(f));

  const convertCodeStringToBlocks = useCallback(
    (
      code: string,
      options?: {
        switchToSplit?: boolean;
        logSummary?: boolean;
        preserveManualCode?: boolean;
      },
    ) => {
      const res = convertPythonToBlocklyState(code, lang);
      setEmitOnLoad(false);
      setPresetState(res.workspaceState);
      setPresetVersion((v) => v + 1);
      if (!options?.preserveManualCode) {
        setCodeManuallyEdited(false);
      }
      if (options?.switchToSplit && editorMode === 'code') {
        setEditorMode('split');
      }
      if (options?.logSummary) {
        appendLog(
          'system',
          lang === 'es'
            ? `Código convertido a ${res.convertedCount} bloques.`
            : `Converted code to ${res.convertedCount} blocks.`,
        );
      }
    },
    [lang, editorMode, appendLog],
  );

  const handleBlocklyCodeGenerated = useCallback(
    (generated: string) => {
      setLastGeneratedCode(generated);
      setCodeManuallyEdited(false);
      codeManuallyEditedRef.current = false;

      const targetId =
        activeFile && activeFile.language === 'python'
          ? activeFile.id
          : 'local-code-py';
      setFiles((prev) =>
        prev.map((f) =>
          f.id === targetId ? { ...f, content: generated, dirty: false } : f,
        ),
      );
    },
    [activeFile],
  );

  const handleResyncFromBlocks = () => {
    if (!lastGeneratedCode) return;
    setCodeManuallyEdited(false);
    const targetId =
      activeFile && activeFile.language === 'python'
        ? activeFile.id
        : 'local-code-py';
    setFiles((prev) =>
      prev.map((f) =>
        f.id === targetId
          ? { ...f, content: lastGeneratedCode, dirty: false }
          : f,
      ),
    );
    appendLog('system', t.syncNotice);
  };

  const handleConvertActiveFileToBlocks = () => {
    if (!activeFile || activeFile.language !== 'python') return;
    convertCodeStringToBlocks(activeFile.content, {
      switchToSplit: true,
      logSummary: true,
    });
  };

  const handleOpenFile = async (id: string) => {
    setActiveFileId(id);
    setOpenTabIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    const target = files.find((f) => f.id === id);
    if (!target) {
      if (editorMode === 'blocks') setEditorMode('split');
      return;
    }

    if (target.path.startsWith('IdeaSense_Explorer/')) {
      setSimViewMode('explorer');
    } else if (target.path.startsWith('Sumobot_v2/')) {
      setSimViewMode('board');
    } else if (
      target.name === 'test_motores.py' ||
      target.name === 'retroceso.py' ||
      target.name === 'code_4IR.py' ||
      target.name === 'code_boton0.py' ||
      target.name === 'code_line_follow.py'
    ) {
      const nextScenario: TestBenchScenario =
        target.name === 'code_line_follow.py' ? 'white_line' : 'center';
      setSimRunning(false);
      vmRef.current = null;
      setActiveDebugLine(null);
      setDebugVariables([]);
      setSimViewMode('dojo');
      setSimPurpose('test');
      setTestScenario(nextScenario);
      const freshHw = createTestBenchHardwareState(nextScenario);
      hardwareRef.current = freshHw;
      setHardware(freshHw);
    }

    let resolvedTarget = target;
    if (
      target.origin === 'device' &&
      target.needsFetch &&
      isConnected &&
      serialRef.current
    ) {
      const client = serialRef.current;
      const wasRunning = boardRunningRef.current;
      try {
        const res = await client.readBoardFile(target.path);
        resolvedTarget = {
          ...target,
          content: res.content,
          isBinary: res.isBinary,
          needsFetch: false,
        };
        setFiles((prev) =>
          prev.map((f) => (f.id === id ? resolvedTarget : f)),
        );
        if (wasRunning) {
          await client.softReboot();
        }
      } catch (err) {
        appendLog(
          'error',
          err instanceof Error ? err.message : `Error al leer ${target.path}`,
        );
      }
    }

    if (
      resolvedTarget.language === 'python' &&
      !resolvedTarget.isBinary &&
      autoSyncToBlocks
    ) {
      convertCodeStringToBlocks(resolvedTarget.content, {
        preserveManualCode: resolvedTarget.origin === 'device',
      });
    }
    if (editorMode === 'blocks') {
      setEditorMode('split');
    }
  };

  const handleCloseTab = (id: string) => {
    setOpenTabIds((prev) => {
      const next = prev.filter((tId) => tId !== id);
      if (activeFileId === id && next.length > 0) {
        setActiveFileId(next[next.length - 1]);
      }
      return next;
    });
  };

  const handleChangeFileContent = (id: string, content: string) => {
    setCodeManuallyEdited(true);
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, content, dirty: true } : f)),
    );

    const target = files.find((f) => f.id === id);
    if (autoSyncToBlocks && target?.language === 'python') {
      if (codeToBlocksTimerRef.current) {
        window.clearTimeout(codeToBlocksTimerRef.current);
      }
      codeToBlocksTimerRef.current = window.setTimeout(() => {
        convertCodeStringToBlocks(content, { preserveManualCode: true });
      }, 450);
    }
  };

  const handleCreateFile = (customName?: string) => {
    const idx = files.length + 1;
    let rawName = (customName || `estrategia_${idx}.py`).trim();
    if (!/\.(py|md|txt|json)$/i.test(rawName)) {
      rawName = `${rawName}.py`;
    }
    const language: WorkspaceFile['language'] = rawName.endsWith('.md')
      ? 'markdown'
      : rawName.endsWith('.json')
        ? 'json'
        : 'python';
    const content =
      language === 'markdown'
        ? `# ${rawName}\n\nNotas del proyecto Sumobot.\n`
        : `# ${rawName}\nfrom ideaboard import IdeaBoard\nfrom time import sleep\n\nib = IdeaBoard()\nwhile True:\n    ib.pixel = (0, 180, 255)\n    sleep(0.2)\n`;

    const newFile: WorkspaceFile = {
      id: `local-custom-${Date.now()}`,
      name: rawName,
      path: `Sumobot/${rawName}`,
      origin: 'local',
      language,
      content,
      dirty: false,
    };
    setFiles((prev) => [...prev, newFile]);
    setOpenTabIds((prev) => [...prev, newFile.id]);
    setActiveFileId(newFile.id);
    if (editorMode === 'blocks') setEditorMode('split');
    if (language === 'python' && autoSyncToBlocks) {
      convertCodeStringToBlocks(content);
    }
  };

  const handleRenameFile = (id: string, rawNewName: string) => {
    const trimmed = rawNewName.trim();
    if (!trimmed) return;
    setFiles((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        const slashIdx = f.path.lastIndexOf('/');
        const folderPrefix = slashIdx >= 0 ? f.path.slice(0, slashIdx + 1) : '';
        const language: WorkspaceFile['language'] = trimmed.endsWith('.md')
          ? 'markdown'
          : trimmed.endsWith('.json')
            ? 'json'
            : 'python';
        return {
          ...f,
          name: trimmed,
          path: `${folderPrefix}${trimmed}`,
          language,
        };
      }),
    );
  };

  const handleDeleteFile = (id: string) => {
    if (files.length <= 1) return;
    const remaining = files.filter((f) => f.id !== id);
    setFiles(remaining);
    setOpenTabIds((prev) => prev.filter((tId) => tId !== id));
    if (activeFileId === id && remaining.length > 0) {
      const next = remaining[0];
      setActiveFileId(next.id);
      setOpenTabIds((prev) => (prev.includes(next.id) ? prev : [...prev, next.id]));
    }
  };

  const handleDownloadFile = (id: string) => {
    const target = files.find((f) => f.id === id);
    if (!target) return;
    const blob = new Blob([target.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = target.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFiles = async (fileList: FileList) => {
    const loaded: WorkspaceFile[] = [];
    for (const file of Array.from(fileList)) {
      if (!/\.(py|md|txt|json)$/i.test(file.name)) continue;
      const text = await file.text();
      loaded.push({
        id: `import-${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        path: `Sumobot/${file.name}`,
        origin: 'local',
        language: file.name.endsWith('.md')
          ? 'markdown'
          : file.name.endsWith('.json')
            ? 'json'
            : 'python',
        content: text,
      });
    }
    if (loaded.length > 0) {
      setFiles((prev) => [...loaded, ...prev]);
      setOpenTabIds((prev) => [loaded[0].id, ...prev]);
      setActiveFileId(loaded[0].id);
      if (editorMode === 'blocks') setEditorMode('split');
      if (loaded[0].language === 'python' && autoSyncToBlocks) {
        convertCodeStringToBlocks(loaded[0].content);
      }
      appendLog(
        'system',
        lang === 'es'
          ? `${loaded.length} archivo(s) importado(s) al Explorador.`
          : `${loaded.length} file(s) imported into Explorer.`,
      );
    }
  };

  const handleOpenLocalFolder = async (targetOrigin: 'local' | 'device' = 'local') => {
    type DirEntry = {
      kind: string;
      name: string;
      getFile?: () => Promise<File>;
      values?: () => AsyncIterable<DirEntry>;
    };
    type DirPickerHandle = {
      name?: string;
      values: () => AsyncIterable<DirEntry>;
      getFileHandle?: (
        name: string,
        opts?: { create?: boolean },
      ) => Promise<{
        createWritable: () => Promise<{
          write: (data: string) => Promise<void>;
          close: () => Promise<void>;
        }>;
      }>;
    };
    const win = window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<DirPickerHandle>;
    };
    if (!win.showDirectoryPicker) {
      appendLog(
        'system',
        lang === 'es'
          ? 'El selector nativo de carpetas requiere Chrome/Edge; puedes usar "Importar archivo" en el Explorador.'
          : 'Native folder picker requires Chrome/Edge; use "Import file" in Explorer.',
      );
      return;
    }
    try {
      const dir = await win.showDirectoryPicker(
        targetOrigin === 'device' ? { mode: 'readwrite' } : { mode: 'read' },
      );
      if (targetOrigin === 'device') {
        circuitPyDirHandleRef.current = dir;
      }
      const folderLabel =
        targetOrigin === 'device' ? 'CIRCUITPY' : dir.name || 'Local';
      const loaded: WorkspaceFile[] = [];

      const readEntry = async (entry: DirEntry, prefix: string) => {
        if (
          entry.kind === 'file' &&
          entry.getFile &&
          /\.(py|md|txt|toml|json)$/i.test(entry.name)
        ) {
          const file = await entry.getFile();
          const text = await file.text();
          const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
          loaded.push({
            id: `fs-${targetOrigin}-${relPath}-${Date.now()}`,
            name: entry.name,
            path: targetOrigin === 'device' ? relPath : `${folderLabel}/${relPath}`,
            origin: targetOrigin,
            language:
              entry.name.endsWith('.md') ||
              entry.name.endsWith('.txt') ||
              entry.name.endsWith('.toml')
                ? 'markdown'
                : entry.name.endsWith('.json')
                  ? 'json'
                  : 'python',
            content: text,
          });
        } else if (
          entry.kind === 'directory' &&
          entry.values &&
          entry.name === 'lib'
        ) {
          for await (const child of entry.values()) {
            await readEntry(child, prefix ? `${prefix}/${entry.name}` : entry.name);
          }
        }
      };

      for await (const entry of dir.values()) {
        await readEntry(entry, '');
      }

      if (loaded.length > 0) {
        setFiles((prev) =>
          targetOrigin === 'device'
            ? [...loaded, ...prev.filter((f) => f.origin !== 'device')]
            : [...loaded, ...prev],
        );
        const preferred = loaded.find((f) => f.name === 'code.py') ?? loaded[0];
        setOpenTabIds((prev) =>
          prev.includes(preferred.id) ? prev : [preferred.id, ...prev],
        );
        setActiveFileId(preferred.id);
        if (editorMode === 'blocks') setEditorMode('split');
        if (preferred.language === 'python' && autoSyncToBlocks) {
          convertCodeStringToBlocks(preferred.content, { preserveManualCode: true });
        }
        appendLog(
          'system',
          `${loaded.length} archivos cargados desde ${folderLabel}.`,
        );
      }
    } catch {
      // cancelled
    }
  };

  const syncConnectedBoardFiles = useCallback(async () => {
    const client = serialRef.current;
    if (!client || !client.isConnected()) return;
    setIsLoadingDeviceFiles(true);
    setConsoleCollapsed(false);
    setConsoleTab('console');
    try {
      const entries = await client.listBoardFiles();
      const sorted = [...entries].sort((a, b) => {
        const aInSub = a.path.includes('/') ? 1 : 0;
        const bInSub = b.path.includes('/') ? 1 : 0;
        if (aInSub !== bInSub) return aInSub - bInSub;
        const priority = (p: string) =>
          p === 'code.py' ? 0 : p === 'main.py' ? 1 : p === 'boot_out.txt' ? 2 : 3;
        const pa = priority(a.path);
        const pb = priority(b.path);
        if (pa !== pb) return pa - pb;
        return a.path.localeCompare(b.path);
      });

      const loaded: WorkspaceFile[] = [];
      for (const entry of sorted) {
        const name = entry.path.split('/').pop() || entry.path;
        const lower = name.toLowerCase();
        const language: WorkspaceFile['language'] =
          lower.endsWith('.md') || lower.endsWith('.txt') || lower.endsWith('.toml')
            ? 'markdown'
            : lower.endsWith('.json')
              ? 'json'
              : 'python';
        const isMpy = lower.endsWith('.mpy');
        const shouldPreload =
          !isMpy && !entry.path.includes('/') && entry.size <= 24576;

        let content = isMpy
          ? `# Archivo binario compilado (${entry.path})`
          : `# Selecciona este archivo para cargar su contenido desde la placa (${entry.path})`;
        let isBinary = isMpy;
        let needsFetch = !isMpy && !shouldPreload;

        if (shouldPreload) {
          try {
            const res = await client.readBoardFile(entry.path);
            content = res.content;
            isBinary = res.isBinary;
            needsFetch = false;
          } catch {
            needsFetch = true;
          }
        }

        loaded.push({
          id: `serial-device-${entry.path}`,
          name,
          path: entry.path,
          origin: 'device',
          language,
          content,
          dirty: false,
          needsFetch,
          isBinary,
        });
      }

      setFiles((prev) => [
        ...loaded,
        ...prev.filter((f) => !f.id.startsWith('serial-device-')),
      ]);

      const preferred =
        loaded.find((f) => f.path === 'code.py') ??
        loaded.find((f) => f.path === 'main.py') ??
        loaded[0];

      if (preferred) {
        setOpenTabIds((prev) =>
          prev.includes(preferred.id) ? prev : [preferred.id, ...prev],
        );
        setActiveFileId(preferred.id);
        if (
          preferred.language === 'python' &&
          !preferred.needsFetch &&
          autoSyncToBlocks
        ) {
          convertCodeStringToBlocks(preferred.content, { preserveManualCode: true });
        }
      }

      appendLog(
        'system',
        lang === 'es'
          ? `${loaded.length} archivo(s) leídos de la placa. Ejecutando programa para mostrar prints...`
          : `${loaded.length} file(s) read from board. Resuming program to stream prints...`,
      );

      await client.softReboot();
      boardRunningRef.current = true;
    } catch (err) {
      appendLog(
        'error',
        err instanceof Error
          ? err.message
          : lang === 'es'
            ? 'No se pudieron leer los archivos de la placa.'
            : 'Could not read files from board.',
      );
    } finally {
      setIsLoadingDeviceFiles(false);
    }
  }, [appendLog, autoSyncToBlocks, convertCodeStringToBlocks, lang]);

  const handleSaveActiveFile = async () => {
    if (!activeFile) return;
    if (activeFile.origin === 'device') {
      const dirHandle = circuitPyDirHandleRef.current;
      if (dirHandle?.getFileHandle && !activeFile.path.includes('/')) {
        try {
          const fh = await dirHandle.getFileHandle(activeFile.name, { create: true });
          const writable = await fh.createWritable();
          await writable.write(activeFile.content);
          await writable.close();
          setFiles((prev) =>
            prev.map((f) => (f.id === activeFile.id ? { ...f, dirty: false } : f)),
          );
          appendLog('system', `${lang === 'es' ? 'Guardado en CIRCUITPY' : 'Saved to CIRCUITPY'}: ${activeFile.name}`);
          return;
        } catch {
          // fallback to Web Serial write
        }
      }

      if (isConnected && serialRef.current) {
        const wasRunning = boardRunningRef.current;
        try {
          const res = await serialRef.current.writeBoardFile(
            activeFile.path,
            activeFile.content,
          );
          if (res.saved) {
            setFiles((prev) =>
              prev.map((f) => (f.id === activeFile.id ? { ...f, dirty: false } : f)),
            );
            appendLog(
              'system',
              `${lang === 'es' ? 'Guardado en placa' : 'Saved on board'}: ${activeFile.path}`,
            );
          } else if (res.readOnly) {
            appendLog(
              'system',
              lang === 'es'
                ? 'CIRCUITPY está protegido en solo-lectura por USB. Usa "Correr" para ejecutarlo directo en la placa o "Abrir CIRCUITPY" para guardar.'
                : 'CIRCUITPY drive is read-only over USB. Click "Run" to execute directly on board or "Open CIRCUITPY" to save.',
            );
          } else {
            appendLog('error', res.error || 'Error al guardar en la placa.');
          }
          if (wasRunning) {
            await serialRef.current.softReboot();
          }
          return;
        } catch (err) {
          appendLog(
            'error',
            err instanceof Error ? err.message : 'Error al guardar en la placa.',
          );
          return;
        }
      }
    }

    setFiles((prev) =>
      prev.map((f) => (f.id === activeFile.id ? { ...f, dirty: false } : f)),
    );
    appendLog(
      'system',
      `${lang === 'es' ? 'Guardado' : 'Saved'}: ${activeFile.name}`,
    );
  };

  const handleToggleConnect = async () => {
    const client = serialRef.current;
    if (!client) return;
    if (isConnected) {
      await client.disconnect();
      return;
    }
    try {
      setConnectionNotice(null);
      setConsoleCollapsed(false);
      setConsoleTab('console');
      await client.connect(true);
      await syncConnectedBoardFiles();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo conectar por Web Serial.';
      setConnectionNotice(msg);
      appendLog('error', msg);
    }
  };

  const handleUploadFileToBoard = async (id: string) => {
    const client = serialRef.current;
    const target = files.find((f) => f.id === id);
    if (!client || !isConnected || !target) return;
    setConsoleCollapsed(false);
    setConsoleTab('console');
    try {
      let codeToRun = target.content;
      if (target.origin === 'device' && target.needsFetch) {
        const res = await client.readBoardFile(target.path);
        codeToRun = res.content;
        setFiles((prev) =>
          prev.map((f) =>
            f.id === id
              ? { ...f, content: res.content, isBinary: res.isBinary, needsFetch: false }
              : f,
          ),
        );
      }
      boardRunningRef.current = true;
      appendLog(
        'system',
        lang === 'es'
          ? `Ejecutando ${target.name} en IdeaBoard...`
          : `Running ${target.name} on IdeaBoard...`,
      );
      await client.uploadAndRunCodePy(codeToRun, 'code.py');
    } catch (err) {
      boardRunningRef.current = false;
      appendLog(
        'error',
        err instanceof Error ? err.message : 'Error al ejecutar código en IdeaBoard.',
      );
    }
  };

  const handleRunOnDevice = async () => {
    const client = serialRef.current;
    if (!client || !isConnected) return;
    if (editorMode === 'blocks') {
      const code = lastGeneratedCode || activeFile?.content || '';
      setConsoleCollapsed(false);
      setConsoleTab('console');
      try {
        boardRunningRef.current = true;
        appendLog(
          'system',
          lang === 'es'
            ? 'Ejecutando bloques en IdeaBoard...'
            : 'Running blocks on IdeaBoard...',
        );
        await client.uploadAndRunCodePy(code, 'code.py');
      } catch (err) {
        boardRunningRef.current = false;
        appendLog(
          'error',
          err instanceof Error ? err.message : 'Error al ejecutar bloques en IdeaBoard.',
        );
      }
      return;
    }
    if (activeFile) {
      await handleUploadFileToBoard(activeFile.id);
    }
  };

  // Simulator start/stop/reset
  const getCodeToSimulate = useCallback(() => {
    if (editorMode === 'blocks') {
      return lastGeneratedCode || activeFile?.content || '';
    }
    if (activeFile?.language === 'python') {
      return activeFile.content;
    }
    return lastGeneratedCode || files[0]?.content || '';
  }, [editorMode, lastGeneratedCode, activeFile, files]);

  const evaluateAndRecordMissions = useCallback(
    (hw: SimulatorHardwareState, tour: TournamentMatchState, controlMode: SimControlMode) => {
      const res = evaluateDojoMissions(completedMissionsRef.current, {
        hardware: hw,
        tournament: tour,
        opponentMode,
        simControlMode: controlMode,
      });
      if (res.newlyCompleted.length > 0) {
        completedMissionsRef.current = res.completedIds;
        setCompletedMissions(res.completedIds);
        saveCompletedMissions(res.completedIds);
        res.newlyCompleted.forEach((m) => {
          appendLog(
            'system',
            lang === 'es'
              ? `🎯 ¡Misión completada: ${m.titleEs}!`
              : `🎯 Mission completed: ${m.titleEn}!`,
          );
        });
      }
    },
    [opponentMode, appendLog, lang],
  );

  const buildDojoInitialHardware = useCallback(
    (
      purpose: SimPurposeMode,
      oppMode: OpponentMode,
      startMode: StartingMode,
      scenario: TestBenchScenario,
    ) =>
      purpose === 'test'
        ? createTestBenchHardwareState(scenario)
        : createInitialHardwareState(oppMode, startMode),
    [],
  );

  const handleStartSim = useCallback(() => {
    // Resume if paused mid-step with a valid VM in program mode
    if (
      simControlMode === 'program' &&
      vmRef.current &&
      !vmRef.current.finished &&
      !vmRef.current.error &&
      (simPurpose === 'test' || tournamentRef.current.matchWinner === null) &&
      activeDebugLine !== null
    ) {
      setSimRunning(true);
      appendLog(
        'system',
        lang === 'es' ? 'Reanudando simulación...' : 'Resuming simulation...',
      );
      return;
    }

    let effectiveStartingMode = startingMode;
    if (simPurpose === 'battle' && tournamentRef.current.matchWinner !== null) {
      const freshTournament = createInitialTournamentState();
      tournamentRef.current = freshTournament;
      setTournament(freshTournament);
      effectiveStartingMode = getStartingModeForRound(1);
      setStartingMode(effectiveStartingMode);
    }

    const freshHw = buildDojoInitialHardware(
      simPurpose,
      opponentMode,
      effectiveStartingMode,
      testScenario,
    );
    hardwareRef.current = freshHw;

    if (simControlMode === 'manual') {
      vmRef.current = null;
      setActiveDebugLine(null);
      setDebugVariables([]);
      setHardware(freshHw);
      setSimRunning(true);
      appendLog(
        'system',
        lang === 'es'
          ? 'Modo manual activo — usa WASD, flechas o el D-Pad (+ Shift para turbo).'
          : 'Manual drive active — use WASD, arrow keys, or the D-Pad (+ Shift for turbo).',
      );
      return;
    }

    const code = getCodeToSimulate();
    const vm = new CircuitPythonSimVM(code, freshHw);
    vmRef.current = vm;
    setConsoleCollapsed(false);
    if (vm.error) {
      const errHw = vm.getHardwareState();
      hardwareRef.current = errHw;
      setHardware(errHw);
      setActiveDebugLine(vm.currentLine);
      setDebugVariables(vm.getVariablesSnapshot());
      appendLog('error', vm.error);
      setSimRunning(false);
      return;
    }

    appendLog(
      'system',
      lang === 'es'
        ? `Ejecutando ${activeFile?.name ?? 'código'}...`
        : `Running ${activeFile?.name ?? 'code'}...`,
    );
    vm.tick(0.001);
    const startHw = vm.getHardwareState();
    hardwareRef.current = startHw;
    setHardware(startHw);
    setActiveDebugLine(vm.currentLine);
    setDebugVariables(vm.getVariablesSnapshot());
    vm.drainOutputs().forEach((line) => appendLog('stdout', line));

    if (vm.error) {
      appendLog('error', vm.error);
      setSimRunning(false);
    } else if (vm.finished) {
      setSimRunning(false);
      appendLog(
        'system',
        lang === 'es' ? 'Ejecución finalizada.' : 'Execution finished.',
      );
    } else {
      setSimRunning(true);
    }
  }, [opponentMode, startingMode, simControlMode, activeDebugLine, getCodeToSimulate, appendLog, lang, activeFile?.name]);

  const handleStepSim = useCallback(() => {
    setSimRunning(false);
    if (simControlMode !== 'program') {
      setSimControlMode('program');
    }

    let effectiveStartingMode = startingMode;
    if (simPurpose === 'battle' && tournamentRef.current.matchWinner !== null) {
      const freshTournament = createInitialTournamentState();
      tournamentRef.current = freshTournament;
      setTournament(freshTournament);
      effectiveStartingMode = getStartingModeForRound(1);
      setStartingMode(effectiveStartingMode);
      const resetHw = createInitialHardwareState(opponentMode, effectiveStartingMode);
      hardwareRef.current = resetHw;
      setHardware(resetHw);
      vmRef.current = null;
    }

    if (!vmRef.current || vmRef.current.finished || vmRef.current.error) {
      const baseHw = buildDojoInitialHardware(
        simPurpose,
        opponentMode,
        effectiveStartingMode,
        testScenario,
      );
      const vm = new CircuitPythonSimVM(getCodeToSimulate(), baseHw);
      vmRef.current = vm;
      if (vm.error) {
        setActiveDebugLine(vm.currentLine);
        setDebugVariables([]);
        appendLog('error', vm.error);
        return;
      }
    }

    const vm = vmRef.current;
    const stepRes = vm.stepOnce();
    const nextHw = vm.getHardwareState();
    hardwareRef.current = nextHw;
    setHardware(nextHw);
    setActiveDebugLine(stepRes.line);
    setDebugVariables(vm.getVariablesSnapshot());
    vm.drainOutputs().forEach((line) => appendLog('stdout', line));

    if (stepRes.error) {
      appendLog('error', stepRes.error);
    } else if (stepRes.finished) {
      appendLog(
        'system',
        lang === 'es' ? 'Ejecución paso a paso finalizada.' : 'Step-by-step execution finished.',
      );
    }

    if (simViewMode === 'dojo' && simPurpose === 'battle') {
      const tRes = stepTournamentMatch(tournamentRef.current, nextHw, 1 / 30);
      tournamentRef.current = tRes.nextState;
      setTournament(tRes.nextState);
      evaluateAndRecordMissions(nextHw, tRes.nextState, 'program');
    }
  }, [
    simControlMode,
    simPurpose,
    testScenario,
    startingMode,
    opponentMode,
    buildDojoInitialHardware,
    getCodeToSimulate,
    appendLog,
    lang,
    simViewMode,
    evaluateAndRecordMissions,
  ]);

  const handleStopSim = useCallback(() => {
    setSimRunning(false);
    vmRef.current = null;
    setActiveDebugLine(null);
    setDebugVariables([]);
    pressedKeysRef.current.clear();
    const zeroInput: ManualDriveInput = { forward: 0, turn: 0, turbo: false };
    manualInputRef.current = zeroInput;
    setManualInput(zeroInput);
    setHardware((prev) => {
      const next = { ...prev, motor1: 0, motor2: 0 };
      hardwareRef.current = next;
      return next;
    });
    appendLog(
      'system',
      lang === 'es' ? 'Simulador detenido.' : 'Simulator stopped.',
    );
  }, [appendLog, lang]);

  const handleResetTournament = useCallback(() => {
    setSimRunning(false);
    vmRef.current = null;
    setActiveDebugLine(null);
    setDebugVariables([]);
    pressedKeysRef.current.clear();
    const zeroInput: ManualDriveInput = { forward: 0, turn: 0, turbo: false };
    manualInputRef.current = zeroInput;
    setManualInput(zeroInput);
    const freshTournament = createInitialTournamentState();
    tournamentRef.current = freshTournament;
    setTournament(freshTournament);
    const r1StartingMode = getStartingModeForRound(1);
    setStartingMode(r1StartingMode);
    const freshHw = buildDojoInitialHardware(
      simPurpose,
      opponentMode,
      r1StartingMode,
      testScenario,
    );
    hardwareRef.current = freshHw;
    setHardware(freshHw);
  }, [simPurpose, opponentMode, testScenario, buildDojoInitialHardware]);

  const handleSelectTournamentRound = useCallback(
    (round: 1 | 2 | 3) => {
      setSimRunning(false);
      vmRef.current = null;
      setActiveDebugLine(null);
      setDebugVariables([]);
      pressedKeysRef.current.clear();
      const zeroInput: ManualDriveInput = { forward: 0, turn: 0, turbo: false };
      manualInputRef.current = zeroInput;
      setManualInput(zeroInput);
      const nextTournament = selectTournamentRound(tournamentRef.current, round);
      tournamentRef.current = nextTournament;
      setTournament(nextTournament);
      const roundStartingMode = getStartingModeForRound(round);
      setStartingMode(roundStartingMode);
      const freshHw = createInitialHardwareState(opponentMode, roundStartingMode);
      hardwareRef.current = freshHw;
      setHardware(freshHw);
      const poseLabelEs =
        roundStartingMode === 0
          ? 'Frente a frente'
          : roundStartingMode === 1
            ? 'Lado a lado (opuestos)'
            : 'Espalda con espalda';
      const poseLabelEn =
        roundStartingMode === 0
          ? 'Head-On'
          : roundStartingMode === 1
            ? 'Side-by-Side (opposite)'
            : 'Back-to-Back';
      appendLog(
        'system',
        lang === 'es'
          ? `Ronda seleccionada: ${round}/3 · ${poseLabelEs}.`
          : `Selected Round ${round}/3 · ${poseLabelEn}.`,
      );
    },
    [opponentMode, appendLog, lang],
  );

  const handlePrepareMission = useCallback(
    (missionId: string) => {
      const mission = DOJO_MISSIONS.find((m) => m.id === missionId);
      if (!mission) return;
      setSimPurpose('battle');
      setSimRunning(false);
      vmRef.current = null;
      setActiveDebugLine(null);
      setDebugVariables([]);
      setSimControlMode('program');
      setSimViewMode('dojo');
      setOpponentMode(mission.recommendedOpponent);
      const nextTour = selectTournamentRound(
        createInitialTournamentState(),
        mission.recommendedRound,
      );
      tournamentRef.current = nextTour;
      setTournament(nextTour);
      const roundStart = getStartingModeForRound(mission.recommendedRound);
      setStartingMode(roundStart);
      const freshHw = createInitialHardwareState(mission.recommendedOpponent, roundStart);
      hardwareRef.current = freshHw;
      setHardware(freshHw);
      appendLog(
        'system',
        lang === 'es'
          ? `🎯 Misión lista: ${mission.titleEs} — Pulsa "Iniciar Simulador".`
          : `🎯 Mission ready: ${mission.titleEn} — Press "Start Simulator".`,
      );
    },
    [appendLog, lang],
  );

  const handleResetSim = useCallback(() => {
    handleResetTournament();
  }, [handleResetTournament]);

  const handleChangeSimPurpose = useCallback(
    (nextPurpose: SimPurposeMode) => {
      setSimRunning(false);
      vmRef.current = null;
      setActiveDebugLine(null);
      setDebugVariables([]);
      pressedKeysRef.current.clear();
      const zeroInput: ManualDriveInput = { forward: 0, turn: 0, turbo: false };
      manualInputRef.current = zeroInput;
      setManualInput(zeroInput);
      const freshTournament = createInitialTournamentState();
      tournamentRef.current = freshTournament;
      setTournament(freshTournament);
      setSimPurpose(nextPurpose);
      const freshHw = buildDojoInitialHardware(
        nextPurpose,
        opponentMode,
        startingMode,
        testScenario,
      );
      hardwareRef.current = freshHw;
      setHardware(freshHw);
      appendLog(
        'system',
        nextPurpose === 'test'
          ? lang === 'es'
            ? 'Modo Prueba Libre activo: prueba motores, luces o sensores sin reglas de torneo.'
            : 'Free Test mode active: test motors, LEDs, or sensors without tournament rules.'
          : lang === 'es'
            ? 'Modo Batalla activo: torneo Nihon-senbo 1v1 al mejor de 3 rondas.'
            : 'Battle mode active: Best-of-3 Nihon-senbo 1v1 tournament.',
      );
    },
    [opponentMode, startingMode, testScenario, buildDojoInitialHardware, appendLog, lang],
  );

  const handleChangeTestScenario = useCallback(
    (nextScenario: TestBenchScenario) => {
      setSimRunning(false);
      vmRef.current = null;
      setActiveDebugLine(null);
      setDebugVariables([]);
      pressedKeysRef.current.clear();
      const zeroInput: ManualDriveInput = { forward: 0, turn: 0, turbo: false };
      manualInputRef.current = zeroInput;
      setManualInput(zeroInput);
      setTestScenario(nextScenario);
      const freshHw = createTestBenchHardwareState(nextScenario);
      hardwareRef.current = freshHw;
      setHardware(freshHw);
    },
    [],
  );

  const handleChangeSimControlMode = useCallback(
    (mode: SimControlMode) => {
      setSimControlMode(mode);
      setSimRunning(false);
      vmRef.current = null;
      setActiveDebugLine(null);
      setDebugVariables([]);
      pressedKeysRef.current.clear();
      const zeroInput: ManualDriveInput = { forward: 0, turn: 0, turbo: false };
      manualInputRef.current = zeroInput;
      setManualInput(zeroInput);
      if (simPurpose === 'test') {
        const freshHw = createTestBenchHardwareState(testScenario);
        hardwareRef.current = freshHw;
        setHardware(freshHw);
        return;
      }
      const currentRound = (
        tournamentRef.current.roundNumber === 2 || tournamentRef.current.roundNumber === 3
          ? tournamentRef.current.roundNumber
          : 1
      ) as 1 | 2 | 3;
      const freshTournament = selectTournamentRound(createInitialTournamentState(), currentRound);
      tournamentRef.current = freshTournament;
      setTournament(freshTournament);
      const roundStartingMode = getStartingModeForRound(currentRound);
      setStartingMode(roundStartingMode);
      const freshHw = createInitialHardwareState(opponentMode, roundStartingMode);
      hardwareRef.current = freshHw;
      setHardware(freshHw);
    },
    [opponentMode, simPurpose, testScenario],
  );

  const handleManualControlChange = useCallback(
    (patch: Partial<ManualDriveInput>) => {
      const next: ManualDriveInput = { ...manualInputRef.current, ...patch };
      manualInputRef.current = next;
      setManualInput(next);
      if (
        (patch.forward !== undefined && patch.forward !== 0) ||
        (patch.turn !== undefined && patch.turn !== 0)
      ) {
        if (
          !simRunning &&
          (simPurpose === 'test' || tournamentRef.current.matchWinner === null)
        ) {
          setSimRunning(true);
        }
      }
    },
    [simRunning, simPurpose],
  );

  useEffect(() => {
    if (
      activeSection !== 'workspace' ||
      simViewMode !== 'dojo' ||
      simControlMode !== 'manual'
    ) {
      pressedKeysRef.current.clear();
      return;
    }

    const syncFromKeys = () => {
      const keys = pressedKeysRef.current;
      const forward =
        (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
        (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const turn =
        (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const turbo = keys.has('ShiftLeft') || keys.has('ShiftRight');
      const next: ManualDriveInput = { forward, turn, turbo };
      manualInputRef.current = next;
      setManualInput(next);
      if ((forward !== 0 || turn !== 0) && tournamentRef.current.matchWinner === null) {
        setSimRunning(true);
      }
    };

    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable ||
        Boolean(target.closest('.blocklyWidgetDiv'))
      );
    };

    const DRIVE_CODES = new Set([
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'ShiftLeft',
      'ShiftRight',
    ]);

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;
      if (!DRIVE_CODES.has(e.code)) return;
      if (e.code.startsWith('Arrow')) {
        e.preventDefault();
      }
      if (!pressedKeysRef.current.has(e.code)) {
        pressedKeysRef.current.add(e.code);
        syncFromKeys();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!DRIVE_CODES.has(e.code)) return;
      if (pressedKeysRef.current.has(e.code)) {
        pressedKeysRef.current.delete(e.code);
        syncFromKeys();
      }
    };

    const onBlur = () => {
      pressedKeysRef.current.clear();
      syncFromKeys();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [activeSection, simViewMode, simControlMode]);

  // Fixed-timestep simulation loop (30 Hz)
  useEffect(() => {
    if (!simRunning) return;
    const timer = window.setInterval(() => {
      let nextHw: SimulatorHardwareState;
      const inRoundTransition =
        simPurpose === 'battle' && tournamentRef.current.activeRoundOutcome !== null;

      if (simControlMode === 'manual') {
        if (inRoundTransition) {
          nextHw = { ...hardwareRef.current, motor1: 0, motor2: 0 };
        } else {
          const motors = mixManualDriveToMotors(manualInputRef.current);
          nextHw = stepPhysics(
            { ...hardwareRef.current, motor1: motors.motor1, motor2: motors.motor2 },
            1 / 30,
          );
        }
      } else {
        const vm = vmRef.current;
        if (!vm) return;
        if (!inRoundTransition) {
          vm.tick(1 / 30);
        }
        nextHw = inRoundTransition
          ? { ...vm.getHardwareState(), motor1: 0, motor2: 0 }
          : vm.getHardwareState();

        setActiveDebugLine(vm.currentLine);
        if (Math.round(nextHw.elapsedSeconds * 30) % 3 === 0) {
          setDebugVariables(vm.getVariablesSnapshot());
        }

        const outs = vm.drainOutputs();
        outs.forEach((line) => appendLog('stdout', line));

        if (outs.length === 0 && Math.round(nextHw.elapsedSeconds * 30) % 4 === 0) {
          setPlotHistory((prev) => [
            ...prev.slice(-180),
            {
              timestampMs: Date.now(),
              channels: {
                dist: nextHw.ultrasonicCm > 0 ? nextHw.ultrasonicCm : 0,
                m1: Number((nextHw.motor1 * 100).toFixed(0)),
                m2: Number((nextHw.motor2 * 100).toFixed(0)),
              },
            },
          ]);
        }

        if (vm.error) {
          hardwareRef.current = nextHw;
          setHardware(nextHw);
          appendLog('error', vm.error);
          setSimRunning(false);
          return;
        }
        if (vm.finished) {
          hardwareRef.current = nextHw;
          setHardware(nextHw);
          setSimRunning(false);
          appendLog(
            'system',
            lang === 'es' ? 'Ejecución finalizada.' : 'Execution finished.',
          );
          return;
        }
      }

      if (simViewMode === 'dojo' && simPurpose === 'battle') {
        const tRes = stepTournamentMatch(tournamentRef.current, nextHw, 1 / 30);
        tournamentRef.current = tRes.nextState;
        setTournament(tRes.nextState);
        evaluateAndRecordMissions(nextHw, tRes.nextState, simControlMode);

        if (tRes.roundEndedNow) {
          const scoreLine = `${tRes.nextState.playerScore} - ${tRes.nextState.rivalScore}`;
          if (tRes.roundEndedNow === 'player_ippon') {
            appendLog(
              'system',
              lang === 'es'
                ? `🥋 ¡IPPON! Punto para ti (${scoreLine}).`
                : `🥋 IPPON! Point scored (${scoreLine}).`,
            );
          } else if (tRes.roundEndedNow === 'rival_ippon') {
            appendLog(
              'system',
              lang === 'es'
                ? `⚠️ ¡FUWA! Punto para el rival (${scoreLine}).`
                : `⚠️ FUWA! Point for rival (${scoreLine}).`,
            );
          } else {
            appendLog(
              'system',
              lang === 'es'
                ? `⏱ ¡HIKIWAKE! Empate en la ronda (${scoreLine}).`
                : `⏱ HIKIWAKE! Round draw (${scoreLine}).`,
            );
          }
        }

        if (tRes.nextState.matchWinner !== null) {
          nextHw = { ...nextHw, motor1: 0, motor2: 0 };
          hardwareRef.current = nextHw;
          setHardware(nextHw);
          setSimRunning(false);
          const w = tRes.nextState.matchWinner;
          appendLog(
            'system',
            w === 'player'
              ? lang === 'es'
                ? `🏆 ¡Ganaste el torneo al mejor de 3 (${tRes.nextState.playerScore}-${tRes.nextState.rivalScore})!`
                : `🏆 You won the Best-of-3 tournament (${tRes.nextState.playerScore}-${tRes.nextState.rivalScore})!`
              : w === 'rival'
                ? lang === 'es'
                  ? `💥 El rival ganó el torneo (${tRes.nextState.playerScore}-${tRes.nextState.rivalScore}).`
                  : `💥 Rival won the tournament (${tRes.nextState.playerScore}-${tRes.nextState.rivalScore}).`
                : lang === 'es'
                  ? `🤝 Torneo empatado (${tRes.nextState.playerScore}-${tRes.nextState.rivalScore}).`
                  : `🤝 Tournament draw (${tRes.nextState.playerScore}-${tRes.nextState.rivalScore}).`,
          );
          return;
        }

        if (tRes.shouldResetArena) {
          const nextStartingMode = getStartingModeForRound(tRes.nextState.roundNumber);
          setStartingMode(nextStartingMode);
          const roundHw = createInitialHardwareState(opponentMode, nextStartingMode);
          nextHw = roundHw;
          if (simControlMode === 'program') {
            const nextVm = new CircuitPythonSimVM(getCodeToSimulate(), roundHw);
            vmRef.current = nextVm;
          }
          const poseLabelEs =
            nextStartingMode === 0
              ? 'Frente a frente'
              : nextStartingMode === 1
                ? 'Lado a lado (opuestos)'
                : 'Espalda con espalda';
          const poseLabelEn =
            nextStartingMode === 0
              ? 'Head-On'
              : nextStartingMode === 1
                ? 'Side-by-Side (opposite)'
                : 'Back-to-Back';
          appendLog(
            'system',
            lang === 'es'
              ? `🥋 Ronda ${tRes.nextState.roundNumber}/3 · Salida: ${poseLabelEs}.`
              : `🥋 Round ${tRes.nextState.roundNumber}/3 · Start: ${poseLabelEn}.`,
          );
        }
      }

      hardwareRef.current = nextHw;
      setHardware(nextHw);
    }, 33);
    return () => window.clearInterval(timer);
  }, [simRunning, simControlMode, simPurpose, testScenario, simViewMode, opponentMode, startingMode, getCodeToSimulate, appendLog, lang, evaluateAndRecordMissions]);

  const handleSendReplCommand = async (cmd: string) => {
    setConsoleCollapsed(false);
    setConsoleTab('console');
    appendLog('repl', `>>> ${cmd}`);
    if (isConnected && serialRef.current) {
      try {
        boardRunningRef.current = false;
        await serialRef.current.sendReplCommand(cmd);
      } catch (err) {
        appendLog(
          'error',
          err instanceof Error
            ? err.message
            : lang === 'es'
              ? 'Error al enviar comando al REPL.'
              : 'Failed to send command to REPL.',
        );
      }
      return;
    }
    // Evaluate single snippet in simulator VM if not USB-connected
    const snippetError = checkReplSnippetError(cmd);
    if (snippetError) {
      appendLog('error', snippetError);
      return;
    }
    const tempVm = new CircuitPythonSimVM(cmd, hardware);
    tempVm.tick(0.02);
    if (tempVm.error) {
      appendLog('error', tempVm.error);
    } else {
      tempVm.drainOutputs().forEach((line) => appendLog('stdout', line));
      setHardware(tempVm.getHardwareState());
    }
  };

  const handleEnterRepl = async () => {
    const client = serialRef.current;
    if (!client || !isConnected) return;
    setConsoleCollapsed(false);
    setConsoleTab('console');
    boardRunningRef.current = false;
    try {
      const ok = await client.enterNormalRepl();
      appendLog(
        ok ? 'system' : 'error',
        ok
          ? lang === 'es'
            ? 'REPL interactivo listo (>>>).'
            : 'Interactive REPL ready (>>>).'
          : lang === 'es'
            ? 'La placa no mostró el prompt >>>. Prueba Reiniciar (Ctrl+D) o reconecta el USB.'
            : 'Board did not show >>> prompt. Try Reboot (Ctrl+D) or reconnect USB.',
      );
    } catch (err) {
      appendLog(
        'error',
        err instanceof Error ? err.message : 'Error al entrar al REPL.',
      );
    }
  };

  const handleSoftRebootDevice = async () => {
    const client = serialRef.current;
    if (!client || !isConnected) return;
    setConsoleCollapsed(false);
    setConsoleTab('console');
    boardRunningRef.current = true;
    try {
      await client.softReboot();
      appendLog(
        'system',
        lang === 'es' ? 'Reinicio suave enviado (Ctrl+D).' : 'Soft reboot sent (Ctrl+D).',
      );
    } catch (err) {
      appendLog(
        'error',
        err instanceof Error ? err.message : 'Error al reiniciar la placa.',
      );
    }
  };

  const handleLoadBlocklyPreset = (presetId: string) => {
    const found = BLOCKLY_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSimRunning(false);
    vmRef.current = null;
    setActiveDebugLine(null);
    setDebugVariables([]);
    setCodeManuallyEdited(false);
    setEmitOnLoad(true);
    setPresetState(found.state);
    setPresetVersion((v) => v + 1);
    setActiveFileId('local-code-py');
    const freshTournament = createInitialTournamentState();
    tournamentRef.current = freshTournament;
    setTournament(freshTournament);
    if (
      presetId === 'iss_simple' ||
      presetId === 'iss_weather' ||
      presetId === 'iss_textDemo' ||
      presetId === 'iss_accelPointer'
    ) {
      setSimViewMode('explorer');
    } else if (presetId.startsWith('iss_sumov2')) {
      setSimViewMode('board');
    } else if (
      presetId === 'sumo_test_motores' ||
      presetId === 'sumo_monitor_4ir' ||
      presetId === 'ideaboard_rainbow_button' ||
      presetId === 'ideaboard_retroceso_seguro'
    ) {
      setSimViewMode('dojo');
      setSimPurpose('test');
      setTestScenario('center');
      const freshHw = createTestBenchHardwareState('center');
      hardwareRef.current = freshHw;
      setHardware(freshHw);
    } else if (presetId === 'sumo_line_follow') {
      setSimViewMode('dojo');
      setSimPurpose('test');
      setTestScenario('white_line');
      const freshHw = createTestBenchHardwareState('white_line');
      hardwareRef.current = freshHw;
      setHardware(freshHw);
    } else if (presetId.startsWith('sumo') || presetId.startsWith('iss_sumo')) {
      setSimViewMode('dojo');
      setSimPurpose('battle');
    }
    if (editorMode === 'code') setEditorMode('split');
    setExamplesOpen(false);
  };

  const handleNewProject = () => {
    setCodeManuallyEdited(false);
    setEmitOnLoad(true);
    setPresetState({
      blocks: {
        languageVersion: 0,
        blocks: [{ type: 'ib_forever', id: 'empty_forever', x: 40, y: 40 }],
      },
    });
    setPresetVersion((v) => v + 1);
    setActiveFileId('local-code-py');
  };

  const handleOpenDocSnippet = (code: string, title: string) => {
    const docFile: WorkspaceFile = {
      id: `doc-snippet-${Date.now()}`,
      name: title,
      path: `Snippets/${title}`,
      origin: 'local',
      language: 'python',
      content: code,
    };
    setFiles((prev) => [docFile, ...prev]);
    setOpenTabIds((prev) => [docFile.id, ...prev]);
    setActiveFileId(docFile.id);
    setActiveSection('workspace');
    setEditorMode('split');
    if (autoSyncToBlocks) {
      convertCodeStringToBlocks(code);
    }
  };

  const handleStopDevice = async () => {
    const client = serialRef.current;
    if (client && isConnected) {
      boardRunningRef.current = false;
      try {
        await client.sendInterrupt();
        appendLog('system', 'Se envió interrupción (Ctrl+C) al IdeaBoard.');
      } catch (err) {
        appendLog(
          'error',
          err instanceof Error ? err.message : 'No se pudo detener la placa.',
        );
      }
    } else {
      setSimRunning(false);
      appendLog('system', 'Simulador detenido.');
    }
  };

  const handleSelectSection = useCallback((next: AppSection) => {
    setActiveSection((prev) => {
      if (prev !== next && next === 'ideaplay') {
        setPreviousSection(prev);
      }
      return next;
    });
  }, []);

  return (
    <div
      className={`${
        activeSection === 'ideaplay'
          ? 'h-[100dvh] overflow-hidden'
          : 'min-h-[100dvh] lg:h-screen overflow-x-hidden lg:overflow-hidden'
      } w-full flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100`}
    >
      <TopBar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        onSelectPreset={handleLoadBlocklyPreset}
        onSelectDoc={(docId) => {
          setRequestedDocId(docId);
          handleSelectSection('docs');
        }}
        lang={lang}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
      />

      {connectionNotice && (() => {
        const friendly = explainFriendlyError(connectionNotice, lang);
        return (
          <div
            role="status"
            className="shrink-0 px-6 py-2.5 bg-amber-50 border-b border-amber-200 text-amber-900 dark:bg-amber-950/60 dark:border-amber-900 dark:text-amber-200 flex items-start justify-between gap-4 text-xs"
          >
            <div className="space-y-0.5">
              <div className="font-semibold">
                {friendly ? friendly.title : connectionNotice}
              </div>
              {friendly ? (
                <div className="text-[11px] opacity-90">{friendly.hint}</div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setConnectionNotice(null)}
              className="font-semibold underline hover:no-underline shrink-0"
            >
              {lang === 'es' ? 'Cerrar' : 'Dismiss'}
            </button>
          </div>
        );
      })()}

      {activeSection === 'home' && (
        <HomeView
          onSelectSection={handleSelectSection}
          lang={lang}
        />
      )}

      {activeSection === 'workspace' && (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Unified Workspace Toolbar */}
          <div className="relative z-30 min-h-12 shrink-0 px-3 sm:px-4 py-1.5 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 overflow-hidden">
            <CircuitAccentLine position="bottom" />
            <div className="flex flex-wrap items-center gap-2 relative z-10">
              {/* Profile Switcher: Básico (solo bloques + simulador) | Completo */}
              <div
                role="group"
                aria-label={lang === 'es' ? 'Nivel de vista' : 'View level'}
                className="flex items-center gap-1 p-1 rounded-lg bg-sky-50 border border-sky-200/80 dark:bg-sky-950/40 dark:border-sky-900"
              >
                <button
                  type="button"
                  onClick={() => {
                    setBeginnerMode(true);
                    setShowExplorer(false);
                    setEditorMode('blocks');
                    setConsoleCollapsed(true);
                    setShowSimulator(true);
                  }}
                  title={
                    lang === 'es'
                      ? 'Muestra solo Bloques + Simulador (ideal para empezar)'
                      : 'Show only Blocks + Simulator (ideal for beginners)'
                  }
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    beginnerMode
                      ? 'bg-sky-600 text-white shadow-xs'
                      : 'text-sky-800 hover:bg-sky-100/70 dark:text-sky-300 dark:hover:bg-sky-900/50'
                  }`}
                >
                  {lang === 'es' ? 'Básico' : 'Basic'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBeginnerMode(false);
                    setShowExplorer(true);
                    setEditorMode('split');
                    setConsoleCollapsed(false);
                    setShowSimulator(true);
                  }}
                  title={
                    lang === 'es'
                      ? 'Muestra Bloques, Código Python, Explorador, Consola y Simulador'
                      : 'Show Blocks, Python Code, Explorer, Console, and Simulator'
                  }
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    !beginnerMode
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-sky-800 hover:bg-sky-100/70 dark:text-sky-300 dark:hover:bg-sky-900/50'
                  }`}
                >
                  {lang === 'es' ? 'Completo' : 'Full'}
                </button>
              </div>

              <button
                type="button"
                aria-pressed={showExplorer}
                onClick={() => {
                  const next = !showExplorer;
                  setShowExplorer(next);
                  if (next) setBeginnerMode(false);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  showExplorer
                    ? 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <FolderTree className="w-3.5 h-3.5" />
                <span>{t.showExplorer}</span>
              </button>

              {/* Mode Switcher: Blocks | Split | Code */}
              <div
                role="group"
                aria-label="Editor Mode"
                className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800"
              >
                {(['blocks', 'split', 'code'] as EditorMode[]).map((mode) => {
                  const label =
                    mode === 'blocks'
                      ? t.modeBlocks
                      : mode === 'split'
                        ? t.modeSplit
                        : t.modeCode;
                  const active = editorMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setEditorMode(mode);
                        if (mode !== 'blocks') setBeginnerMode(false);
                      }}
                      className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleNewProject}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.newProject}</span>
              </button>

              {/* Examples Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={examplesOpen}
                  onClick={() => setExamplesOpen((v) => !v)}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <span>{t.examples}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {examplesOpen && (
                  <div className="absolute left-0 mt-1.5 w-96 max-h-[70vh] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 z-50 p-1.5">
                    <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 mb-1">
                      {lang === 'es'
                        ? `Biblioteca de Ejemplos Sumobot CENFOTEC (${BLOCKLY_PRESETS.length})`
                        : `CENFOTEC Sumobot Examples Library (${BLOCKLY_PRESETS.length})`}
                    </div>
                    {BLOCKLY_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleLoadBlocklyPreset(preset.id)}
                        className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {lang === 'es' ? preset.titleEs : preset.titleEn}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {lang === 'es' ? preset.summaryEs : preset.summaryEn}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleSaveActiveFile}
                title={lang === 'es' ? 'Guardar archivo (Ctrl+S)' : 'Save file (Ctrl+S)'}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5 text-sky-600" />
                <span>{lang === 'es' ? 'Guardar' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={isConnected ? handleRunOnDevice : handleStartSim}
                title={
                  isConnected
                    ? lang === 'es'
                      ? 'Cargar y ejecutar en IdeaBoard (Ctrl+R)'
                      : 'Upload & run on IdeaBoard (Ctrl+R)'
                    : lang === 'es'
                      ? 'Iniciar simulador (Ctrl+R)'
                      : 'Start simulator (Ctrl+R)'
                }
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{lang === 'es' ? 'Correr' : 'Run'}</span>
              </button>

              <button
                type="button"
                onClick={handleStopDevice}
                title={lang === 'es' ? 'Detener ejecución (Ctrl+C)' : 'Stop execution (Ctrl+C)'}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>{lang === 'es' ? 'Parar' : 'Stop'}</span>
              </button>

              <button
                type="button"
                onClick={handleToggleConnect}
                title={
                  isConnected
                    ? lang === 'es'
                      ? 'Desconectar placa IdeaBoard'
                      : 'Disconnect IdeaBoard'
                    : lang === 'es'
                      ? 'Conectar placa IdeaBoard por USB'
                      : 'Connect IdeaBoard via USB'
                }
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  isConnected
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-sky-600 text-white hover:bg-sky-700'
                }`}
              >
                <Usb className="w-3.5 h-3.5" />
                <span>
                  {isConnected
                    ? lang === 'es'
                      ? 'Desconectar'
                      : 'Disconnect'
                    : lang === 'es'
                      ? 'Conectar'
                      : 'Connect'}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={showSimulator}
                onClick={() => setShowSimulator((v) => !v)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  showSimulator
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>{t.showSim}</span>
              </button>
            </div>
          </div>

          {/* Main Workbench Body: Explorer (left) | Blocks/Code + Console (center) | Simulator (right) */}
          <div className="flex-1 flex flex-col lg:flex-row min-h-0 lg:overflow-hidden">
            {/* Left Sidebar: IdeaCode File Explorer */}
            {showExplorer && (
              <div className="w-full lg:w-56 h-56 lg:h-auto shrink-0 overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 flex flex-col min-h-0">
                <FileExplorerPanel
                  files={files}
                  activeFileId={activeFileId}
                  isConnected={isConnected}
                  isLoadingDeviceFiles={isLoadingDeviceFiles}
                  onRefreshDeviceFiles={() => void syncConnectedBoardFiles()}
                  onSelectFile={(id) => void handleOpenFile(id)}
                  onCreateFile={handleCreateFile}
                  onRenameFile={handleRenameFile}
                  onDeleteFile={handleDeleteFile}
                  onDownloadFile={handleDownloadFile}
                  onUploadFileToBoard={handleUploadFileToBoard}
                  onImportFiles={handleImportFiles}
                  onOpenLocalFolder={handleOpenLocalFolder}
                  onConnectDevice={handleToggleConnect}
                  lang={lang}
                />
              </div>
            )}

            {/* Center Editor + Bottom Console/Plotter */}
            <div className="flex-1 flex flex-col min-w-0 min-h-0">
              <div className="flex-none lg:flex-1 flex flex-col md:flex-row lg:min-h-0 overflow-hidden">
                {(editorMode === 'blocks' || editorMode === 'split') && (
                  <div
                    className={`${
                      editorMode === 'split'
                        ? 'w-full md:w-[52%] h-[360px] md:h-[420px] lg:h-full border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800'
                        : 'w-full h-[400px] md:h-[460px] lg:h-full'
                    } min-h-0`}
                  >
                    <BlocklyCanvas
                      lang={lang}
                      darkMode={darkMode}
                      presetState={presetState}
                      presetVersion={presetVersion}
                      emitOnLoad={emitOnLoad}
                      activeBlockId={
                        activeDebugLine && !codeManuallyEdited
                          ? (lineToBlockMap[activeDebugLine] ?? null)
                          : null
                      }
                      onCodeGenerated={handleBlocklyCodeGenerated}
                      onCodeWithMapGenerated={(_, map) => setLineToBlockMap(map)}
                    />
                  </div>
                )}

                {(editorMode === 'split' || editorMode === 'code') && (
                  <div
                    className={`${
                      editorMode === 'split'
                        ? 'w-full md:w-[48%] h-[320px] md:h-[420px] lg:h-full'
                        : 'w-full h-[380px] md:h-[460px] lg:h-full'
                    } min-h-0`}
                  >
                    <PythonCodeEditor
                      files={openTabs.length > 0 ? openTabs : [files[0]]}
                      activeFileId={activeFileId}
                      onSelectFile={(id) => void handleOpenFile(id)}
                      onCloseFile={handleCloseTab}
                      onChangeContent={handleChangeFileContent}
                      onSaveFile={handleSaveActiveFile}
                      onRunCode={isConnected ? handleRunOnDevice : handleStartSim}
                      isSplitMode={editorMode === 'split'}
                      codeManuallyEdited={codeManuallyEdited}
                      onResyncFromBlocks={handleResyncFromBlocks}
                      onConvertToBlocks={handleConvertActiveFileToBlocks}
                      autoSyncToBlocks={autoSyncToBlocks}
                      onToggleAutoSyncToBlocks={() =>
                        setAutoSyncToBlocks((v) => !v)
                      }
                      activeDebugLine={activeDebugLine}
                      lang={lang}
                    />
                  </div>
                )}
              </div>

              <ConsolePlotterPanel
                logs={logs}
                plotHistory={plotHistory}
                debugVariables={debugVariables}
                hardware={hardware}
                activeDebugLine={activeDebugLine}
                onClear={() => {
                  setLogs([]);
                  setPlotHistory([]);
                }}
                onSendReplCommand={handleSendReplCommand}
                isConnected={isConnected}
                inRepl={inRepl}
                onEnterRepl={() => void handleEnterRepl()}
                onSoftReboot={() => void handleSoftRebootDevice()}
                activeTab={consoleTab}
                onChangeActiveTab={setConsoleTab}
                collapsed={consoleCollapsed}
                onChangeCollapsed={setConsoleCollapsed}
                lang={lang}
                darkMode={darkMode}
              />
            </div>

            {/* Right Sidebar: Sumobot Dojo & IdeaBoard Simulator */}
            {showSimulator && (
              <aside className="w-full lg:w-[292px] shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 flex flex-col min-h-0">
                <div className="h-9 shrink-0 px-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {t.tabSimulator}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                      Sumobot · IdeaBoard
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSimulator(false)}
                    title={t.hideSim}
                    aria-label={t.hideSim}
                    className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <SimulatorPanel
                  hardware={hardware}
                  simRunning={simRunning}
                  opponentMode={opponentMode}
                  startingMode={startingMode}
                  viewMode={simViewMode}
                  onChangeViewMode={setSimViewMode}
                  tournament={tournament}
                  simPurpose={simPurpose}
                  onChangeSimPurpose={handleChangeSimPurpose}
                  testScenario={testScenario}
                  onChangeTestScenario={handleChangeTestScenario}
                  simControlMode={simControlMode}
                  manualInput={manualInput}
                  onChangeSimControlMode={handleChangeSimControlMode}
                  onManualControlChange={handleManualControlChange}
                  onResetTournament={handleResetTournament}
                  onSelectTournamentRound={handleSelectTournamentRound}
                  activeDebugLine={activeDebugLine}
                  onStepSim={handleStepSim}
                  completedMissions={completedMissions}
                  onPrepareMission={handlePrepareMission}
                  onStartSim={handleStartSim}
                  onStopSim={handleStopSim}
                  onResetSim={handleResetSim}
                  onChangeOpponentMode={(m) => {
                    setOpponentMode(m);
                    vmRef.current?.setOpponentMode(m);
                    setHardware((prev) => {
                      const next = {
                        ...prev,
                        opponent: {
                          ...prev.opponent,
                          active: m !== 'none',
                          mode: m,
                        },
                      };
                      hardwareRef.current = next;
                      return next;
                    });
                  }}
                  onChangeStartingMode={(m) => {
                    setStartingMode(m);
                    const fresh = createInitialHardwareState(opponentMode, m);
                    hardwareRef.current = fresh;
                    setHardware(fresh);
                  }}
                  onBootPressChange={(pressed) => {
                    vmRef.current?.setBootPressed(pressed);
                    setHardware((prev) => ({ ...prev, bootPressed: pressed }));
                  }}
                  onExplorerButtonChange={(idx, pressed) => {
                    vmRef.current?.setExplorerButton(idx, pressed);
                    setHardware((prev) => {
                      const nextBtns = [...prev.explorer.buttons] as [boolean, boolean, boolean];
                      nextBtns[idx] = pressed;
                      return {
                        ...prev,
                        explorer: { ...prev.explorer, buttons: nextBtns },
                      };
                    });
                  }}
                  onExplorerSensorChange={(key, val) => {
                    vmRef.current?.setExplorerSensor(key, val);
                    setHardware((prev) => ({
                      ...prev,
                      explorer: { ...prev.explorer, [key]: val },
                    }));
                  }}
                  onAccelChange={(axis, val) => {
                    vmRef.current?.setAccelAxis(axis, val);
                    setHardware((prev) => {
                      const next = [...prev.accel] as [number, number, number];
                      next[axis] = val;
                      return { ...prev, accel: next };
                    });
                  }}
                  onGyroChange={(axis, val) => {
                    vmRef.current?.setGyroAxis(axis, val);
                    setHardware((prev) => {
                      const next = [...prev.gyro] as [number, number, number];
                      next[axis] = val;
                      return { ...prev, gyro: next };
                    });
                  }}
                  onSumoV2IrChange={(idx, val) => {
                    vmRef.current?.setSumoV2Ir(idx, val);
                    setHardware((prev) => {
                      const next = [...prev.sumov2.ir] as [number, number, number, number];
                      next[idx] = val;
                      return { ...prev, sumov2: { ...prev.sumov2, ir: next } };
                    });
                  }}
                  onSumoV2ColorChange={(changedIdx, val) => {
                    vmRef.current?.setSumoV2Color(changedIdx, val);
                    setHardware((prev) => {
                      const clamped = Math.max(0, Math.min(1, val));
                      const cur = [...prev.sumov2.color] as [number, number, number];
                      const others = ([0, 1, 2] as const).filter((i) => i !== changedIdx);
                      const rest = cur[others[0]] + cur[others[1]];
                      const rem = 1 - clamped;
                      cur[changedIdx] = clamped;
                      if (rest > 0) {
                        cur[others[0]] = rem * (cur[others[0]] / rest);
                        cur[others[1]] = rem * (cur[others[1]] / rest);
                      } else {
                        cur[others[0]] = rem / 2;
                        cur[others[1]] = rem / 2;
                      }
                      return { ...prev, sumov2: { ...prev.sumov2, color: cur } };
                    });
                  }}
                  onSumoV2DetectorChange={(val) => {
                    vmRef.current?.setSumoV2Detector(val);
                    setHardware((prev) => ({
                      ...prev,
                      sumov2: { ...prev.sumov2, detector: val },
                    }));
                  }}
                  lang={lang}
                />
              </aside>
            )}
          </div>
        </div>
      )}

      {activeSection === 'lab' && (
        <LabView
          lang={lang}
          onOpenSnippetInEditor={handleOpenDocSnippet}
          requestedDocId={requestedDocId}
        />
      )}

      {activeSection === 'ideaplay' && (
        <IdeaPlayView
          lang={lang}
          onBack={() => handleSelectSection(previousSection)}
        />
      )}

      {activeSection === 'docs' && (
        <DocumentsView
          lang={lang}
          onOpenSnippetInEditor={handleOpenDocSnippet}
          requestedDocId={requestedDocId}
        />
      )}

      {activeSection !== 'ideaplay' && (
        <Footer
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
          onOpenGuide={() => setQuickStartOpen(true)}
          onOpenTournamentCheck={() => setTournamentCheckOpen(true)}
          lang={lang}
        />
      )}

      <QuickStartModal
        open={quickStartOpen}
        onClose={() => setQuickStartOpen(false)}
        onActivateBasicMode={() => {
          setActiveSection('workspace');
          setBeginnerMode(true);
          setShowExplorer(false);
          setEditorMode('blocks');
          setConsoleCollapsed(true);
          setShowSimulator(true);
        }}
        onOpenAiTrainer={() => setActiveSection('lab')}
        lang={lang}
      />

      <TournamentCheckModal
        open={tournamentCheckOpen}
        onClose={() => setTournamentCheckOpen(false)}
        lang={lang}
      />

      <OfflineIndicator lang={lang} />
    </div>
  );
}
