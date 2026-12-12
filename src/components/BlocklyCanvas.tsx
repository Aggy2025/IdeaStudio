import React, { useEffect, useRef } from 'react';
import * as Blockly from 'blockly';
import {
  generateCircuitPythonWithBlockMap,
  getToolboxConfig,
  registerSumobotBlocks,
  type LangCode,
} from '../core/blockly/sumobotBlocks';

interface BlocklyCanvasProps {
  lang: LangCode;
  darkMode: boolean;
  presetState: Record<string, unknown> | null;
  presetVersion: number;
  emitOnLoad?: boolean;
  activeBlockId?: string | null;
  onCodeGenerated: (code: string) => void;
  onCodeWithMapGenerated?: (code: string, lineToBlockId: Record<number, string>) => void;
}

const DARK_BLOCKLY_THEME = Blockly.Theme.defineTheme('ideastudio_dark', {
  name: 'ideastudio_dark',
  base: Blockly.Themes.Classic,
  componentStyles: {
    workspaceBackgroundColour: '#0b1220',
    toolboxBackgroundColour: '#0f172a',
    toolboxForegroundColour: '#cbd5e1',
    flyoutBackgroundColour: '#1e293b',
    flyoutForegroundColour: '#e2e8f0',
    flyoutOpacity: 0.96,
    scrollbarColour: '#475569',
    insertionMarkerColour: '#38bdf8',
    insertionMarkerOpacity: 0.4,
  },
});

const LIGHT_BLOCKLY_THEME = Blockly.Theme.defineTheme('ideastudio_light', {
  name: 'ideastudio_light',
  base: Blockly.Themes.Classic,
  componentStyles: {
    workspaceBackgroundColour: '#f8fafc',
    toolboxBackgroundColour: '#f1f5f9',
    toolboxForegroundColour: '#334155',
    flyoutBackgroundColour: '#e2e8f0',
    flyoutForegroundColour: '#1e293b',
    flyoutOpacity: 0.96,
    scrollbarColour: '#cbd5e1',
    insertionMarkerColour: '#0284c7',
    insertionMarkerOpacity: 0.4,
  },
});

function loadWorkspaceData(
  data: Record<string, unknown>,
  ws: Blockly.WorkspaceSvg,
): void {
  if (typeof data.xml === 'string') {
    ws.clear();
    const dom = Blockly.utils.xml.textToDom(data.xml);
    Blockly.Xml.domToWorkspace(dom, ws);
  } else {
    Blockly.serialization.workspaces.load(data, ws);
  }
}

export const BlocklyCanvas: React.FC<BlocklyCanvasProps> = ({
  lang,
  darkMode,
  presetState,
  presetVersion,
  emitOnLoad = true,
  activeBlockId = null,
  onCodeGenerated,
  onCodeWithMapGenerated,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const workspaceRef = useRef<Blockly.WorkspaceSvg | null>(null);
  const onCodeRef = useRef(onCodeGenerated);
  const onCodeWithMapRef = useRef(onCodeWithMapGenerated);
  const lastStateRef = useRef<Record<string, unknown> | null>(null);
  const suppressEmitRef = useRef(false);

  useEffect(() => {
    onCodeRef.current = onCodeGenerated;
    onCodeWithMapRef.current = onCodeWithMapGenerated;
  }, [onCodeGenerated, onCodeWithMapGenerated]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    registerSumobotBlocks(lang);

    const ws = Blockly.inject(el, {
      media: `${import.meta.env.BASE_URL}blockly-media/`,
      toolbox: getToolboxConfig(lang),
      theme: darkMode ? DARK_BLOCKLY_THEME : LIGHT_BLOCKLY_THEME,
      grid: {
        spacing: 24,
        length: 2,
        colour: darkMode ? '#1e293b' : '#cbd5e1',
        snap: true,
      },
      zoom: {
        controls: true,
        wheel: true,
        startScale: 0.80,
        maxScale: 2,
        minScale: 0.45,
        scaleSpeed: 1.12,
      },
      trashcan: true,
      move: {
        scrollbars: true,
        drag: true,
        wheel: true,
      },
    });

    workspaceRef.current = ws;

    const initialData = lastStateRef.current ?? presetState;
    if (initialData) {
      suppressEmitRef.current = true;
      Blockly.Events.disable();
      try {
        loadWorkspaceData(initialData, ws);
      } finally {
        Blockly.Events.enable();
        suppressEmitRef.current = false;
      }
    }

    const emitCode = () => {
      if (suppressEmitRef.current) return;
      const { code, lineToBlockId } = generateCircuitPythonWithBlockMap(ws);
      lastStateRef.current = Blockly.serialization.workspaces.save(ws);
      onCodeRef.current(code);
      onCodeWithMapRef.current?.(code, lineToBlockId);
    };

    const listener = (event: Blockly.Events.Abstract) => {
      if (event.isUiEvent || suppressEmitRef.current) return;
      emitCode();
    };
    ws.addChangeListener(listener);

    if (emitOnLoad) {
      emitCode();
    }

    const ro = new ResizeObserver(() => {
      Blockly.svgResize(ws);
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      ws.removeChangeListener(listener);
      ws.dispose();
      workspaceRef.current = null;
    };
    // Re-inject when language switches so block labels & toolbox categories translate cleanly
  }, [lang]);

  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    ws.setTheme(darkMode ? DARK_BLOCKLY_THEME : LIGHT_BLOCKLY_THEME);
  }, [darkMode]);

  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws) return;
    ws.highlightBlock(activeBlockId ?? null);
  }, [activeBlockId]);

  useEffect(() => {
    const ws = workspaceRef.current;
    if (!ws || !presetState) return;
    lastStateRef.current = presetState;
    suppressEmitRef.current = true;
    Blockly.Events.disable();
    try {
      loadWorkspaceData(presetState, ws);
    } finally {
      Blockly.Events.enable();
      suppressEmitRef.current = false;
    }
    if (emitOnLoad) {
      const { code, lineToBlockId } = generateCircuitPythonWithBlockMap(ws);
      onCodeRef.current(code);
      onCodeWithMapRef.current?.(code, lineToBlockId);
    }
  }, [presetVersion, presetState, emitOnLoad]);

  return (
    <div
      ref={containerRef}
      data-testid="blockly-workspace"
      className="w-full h-full min-h-[300px]"
      aria-label="Blockly Workspace"
    />
  );
};
