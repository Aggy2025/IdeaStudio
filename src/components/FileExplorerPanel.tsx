import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Cpu,
  Download,
  FileCode2,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  HardDrive,
  Pencil,
  RefreshCw,
  Trash2,
  Upload,
  UploadCloud,
} from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';
import { getCopy, type WorkspaceFile } from '../core/workspace/presets';

interface FileExplorerPanelProps {
  files: WorkspaceFile[];
  activeFileId: string;
  isConnected: boolean;
  isLoadingDeviceFiles?: boolean;
  onRefreshDeviceFiles?: () => void;
  onSelectFile: (id: string) => void;
  onCreateFile: (customName?: string) => void;
  onRenameFile: (id: string, newName: string) => void;
  onDeleteFile: (id: string) => void;
  onDownloadFile: (id: string) => void;
  onUploadFileToBoard: (id: string) => void;
  onImportFiles: (fileList: FileList) => void;
  onOpenLocalFolder: (origin?: 'local' | 'device') => void;
  onConnectDevice: () => void;
  lang: LangCode;
}

export const FileExplorerPanel: React.FC<FileExplorerPanelProps> = ({
  files,
  activeFileId,
  isConnected,
  isLoadingDeviceFiles = false,
  onRefreshDeviceFiles,
  onSelectFile,
  onCreateFile,
  onRenameFile,
  onDeleteFile,
  onDownloadFile,
  onUploadFileToBoard,
  onImportFiles,
  onOpenLocalFolder,
  onConnectDevice,
  lang,
}) => {
  const t = getCopy(lang);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [deviceSectionOpen, setDeviceSectionOpen] = useState(true);
  const [localSectionOpen, setLocalSectionOpen] = useState(true);
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    Sumobot: true,
    Snippets: true,
    'device:lib': false,
  });

  const [creatingNew, setCreatingNew] = useState(false);
  const [newFileName, setNewFileName] = useState('');

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const deviceFiles = useMemo(
    () => files.filter((f) => f.origin === 'device'),
    [files],
  );
  const localFiles = useMemo(
    () => files.filter((f) => f.origin === 'local'),
    [files],
  );

  const groupFiles = (list: WorkspaceFile[]) => {
    const folderMap = new Map<string, WorkspaceFile[]>();
    const roots: WorkspaceFile[] = [];

    for (const f of list) {
      const normalized = f.path.replace(/^\/+/, '');
      const slashIdx = normalized.lastIndexOf('/');
      if (slashIdx > 0) {
        const folderName = normalized.slice(0, slashIdx);
        const bucket = folderMap.get(folderName) ?? [];
        bucket.push(f);
        folderMap.set(folderName, bucket);
      } else {
        roots.push(f);
      }
    }

    return {
      folders: Array.from(folderMap.entries()),
      rootFiles: roots,
    };
  };

  const { folders: deviceFolders, rootFiles: deviceRootFiles } = useMemo(
    () => groupFiles(deviceFiles),
    [deviceFiles],
  );

  // Group local files by top-level folder (e.g. "Sumobot/code.py" -> folder "Sumobot")
  const { folders, rootFiles } = useMemo(
    () => groupFiles(localFiles),
    [localFiles],
  );

  const toggleFolder = (folder: string) => {
    setExpandedFolders((prev) => ({
      ...prev,
      [folder]: !(prev[folder] ?? true),
    }));
  };

  const commitNewFile = () => {
    const trimmed = newFileName.trim();
    if (trimmed) {
      onCreateFile(trimmed);
    }
    setCreatingNew(false);
    setNewFileName('');
  };

  const commitRename = () => {
    if (renamingId && renameValue.trim()) {
      onRenameFile(renamingId, renameValue.trim());
    }
    setRenamingId(null);
    setRenameValue('');
  };

  const renderFileRow = (file: WorkspaceFile, indentClass = '') => {
    const active = file.id === activeFileId;
    const isRenaming = renamingId === file.id;

    if (isRenaming) {
      return (
        <li key={file.id} className={`px-1.5 py-0.5 ${indentClass}`}>
          <input
            type="text"
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') {
                setRenamingId(null);
                setRenameValue('');
              }
            }}
            aria-label={t.renameFile}
            className="w-full px-1.5 py-1 text-xs rounded border border-sky-400 bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100 focus:outline-none"
          />
        </li>
      );
    }

    return (
      <li key={file.id} className={`group flex items-center gap-1 pr-1 rounded-md ${indentClass} ${
        active
          ? 'bg-sky-50 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200'
          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
      }`}>
        <button
          type="button"
          onClick={() => onSelectFile(file.id)}
          className="flex-1 min-w-0 flex items-center gap-1.5 px-2 py-1.5 text-xs text-left"
        >
          {file.language === 'markdown' ? (
            <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          ) : (
            <FileCode2
              className={`w-3.5 h-3.5 shrink-0 ${
                file.origin === 'device' ? 'text-sky-600' : 'text-emerald-600'
              }`}
            />
          )}
          <span className={`truncate ${active ? 'font-semibold' : ''}`}>
            {file.name}
          </span>
          {file.dirty && (
            <span
              aria-label="Unsaved"
              className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
            />
          )}
        </button>

        <div className="hidden group-hover:flex group-focus-within:flex items-center gap-0.5 shrink-0">
          {isConnected && file.language === 'python' && (
            <button
              type="button"
              onClick={() => onUploadFileToBoard(file.id)}
              title={t.uploadToBoard}
              aria-label={`${t.uploadToBoard} ${file.name}`}
              className="p-1 rounded hover:bg-sky-200/70 dark:hover:bg-sky-900/60 text-sky-600 dark:text-sky-400"
            >
              <UploadCloud className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setRenamingId(file.id);
              setRenameValue(file.name);
            }}
            title={t.renameFile}
            aria-label={`${t.renameFile} ${file.name}`}
            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400"
          >
            <Pencil className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onDownloadFile(file.id)}
            title={t.downloadFile}
            aria-label={`${t.downloadFile} ${file.name}`}
            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400"
          >
            <Download className="w-3 h-3" />
          </button>
          {files.length > 1 && (
            <button
              type="button"
              onClick={() => onDeleteFile(file.id)}
              title={t.deleteFile}
              aria-label={`${t.deleteFile} ${file.name}`}
              className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-500 hover:text-rose-600 dark:text-slate-400"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </li>
    );
  };

  return (
    <aside
      aria-label={t.explorerTitle}
      className="flex flex-col h-full min-h-0 bg-white dark:bg-slate-900 select-none"
    >
      {/* Explorer Header */}
      <div className="h-9 shrink-0 px-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t.explorerTitle}
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              setLocalSectionOpen(true);
              setCreatingNew(true);
              setNewFileName('');
            }}
            title={t.newFile}
            aria-label={t.newFile}
            className="p-1 rounded hover:bg-slate-100 text-slate-600 dark:hover:bg-slate-800 dark:text-slate-300"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title={t.importFiles}
            aria-label={t.importFiles}
            className="p-1 rounded hover:bg-slate-100 text-slate-600 dark:hover:bg-slate-800 dark:text-slate-300"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onOpenLocalFolder('local')}
            title={t.openLocalFolder}
            aria-label={t.openLocalFolder}
            className="p-1 rounded hover:bg-slate-100 text-slate-600 dark:hover:bg-slate-800 dark:text-slate-300"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".py,.md,.txt,.json"
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onImportFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />
      </div>

      {/* Scrollable Explorer Tree */}
      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-200/80 dark:divide-slate-800">
        {/* Device (CIRCUITPY / IdeaBoard) */}
        <div className="py-2 px-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDeviceSectionOpen((v) => !v)}
              className="flex-1 min-w-0 flex items-center justify-between gap-1 px-1 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
            >
              <span className="flex items-center gap-1.5 truncate">
                {deviceSectionOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
                <Cpu className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                <span className="truncate">{t.deviceFiles}</span>
              </span>
            </button>
            {isConnected && onRefreshDeviceFiles && (
              <button
                type="button"
                onClick={onRefreshDeviceFiles}
                disabled={isLoadingDeviceFiles}
                title={t.refreshBoard}
                aria-label={t.refreshBoard}
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-sky-600 dark:text-sky-400 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoadingDeviceFiles ? 'animate-spin' : ''}`}
                />
              </button>
            )}
          </div>

          {deviceSectionOpen && (
            <div className="mt-1.5 space-y-1.5">
              {isLoadingDeviceFiles && (
                <div className="px-2 py-1.5 text-[11px] text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 rounded-md">
                  {t.loadingBoard}
                </div>
              )}

              {deviceRootFiles.length > 0 && (
                <ul className="space-y-0.5">
                  {deviceRootFiles.map((file) => renderFileRow(file, 'pl-1'))}
                </ul>
              )}

              {deviceFolders.map(([folderName, folderFiles]) => {
                const key = `device:${folderName}`;
                const isOpen = expandedFolders[key] ?? false;
                return (
                  <div key={key}>
                    <button
                      type="button"
                      onClick={() => toggleFolder(key)}
                      className="w-full flex items-center gap-1.5 px-1.5 py-1 rounded text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      {isOpen ? (
                        <FolderOpen className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                      ) : (
                        <Folder className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                      )}
                      <span className="truncate">{folderName}</span>
                      <span className="ml-auto text-[10px] text-slate-400 tabular-nums">
                        {folderFiles.length}
                      </span>
                    </button>

                    {isOpen && (
                      <ul className="mt-0.5 space-y-0.5">
                        {folderFiles.map((file) => renderFileRow(file, 'pl-3'))}
                      </ul>
                    )}
                  </div>
                );
              })}

              <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/80 dark:bg-slate-950/60 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1.5">
                {deviceFiles.length === 0 && !isLoadingDeviceFiles && (
                  <p className="leading-snug">
                    {isConnected ? t.noBoardFiles : t.connectHint}
                  </p>
                )}
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={onConnectDevice}
                    className={`w-full py-1 text-[11px] font-semibold rounded text-white transition-colors ${
                      isConnected
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-sky-600 hover:bg-sky-700'
                    }`}
                  >
                    {isConnected ? t.disconnectDevice : t.connectDevice}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenLocalFolder('device')}
                    className="w-full py-1 text-[11px] font-medium rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 flex items-center justify-center gap-1 transition-colors"
                  >
                    <HardDrive className="w-3 h-3" />
                    <span>{t.openCircuitPy}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Local Workspace / Sumobot Tree */}
        <div className="py-2 px-2">
          <button
            type="button"
            onClick={() => setLocalSectionOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-1 px-1 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
          >
            <span className="flex items-center gap-1.5 truncate">
              {localSectionOpen ? (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
              <span className="truncate">{t.localFiles}</span>
            </span>
          </button>

          {localSectionOpen && (
            <div className="mt-1 space-y-1">
              {creatingNew && (
                <div className="px-1.5 py-1">
                  <input
                    type="text"
                    autoFocus
                    placeholder={t.newFilePlaceholder}
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    onBlur={commitNewFile}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitNewFile();
                      if (e.key === 'Escape') {
                        setCreatingNew(false);
                        setNewFileName('');
                      }
                    }}
                    className="w-full px-2 py-1 text-xs rounded border border-sky-400 bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              )}

              {folders.map(([folderName, folderFiles]) => {
                const isOpen = expandedFolders[folderName] ?? true;
                return (
                  <div key={folderName}>
                    <button
                      type="button"
                      onClick={() => toggleFolder(folderName)}
                      className="w-full flex items-center gap-1.5 px-1.5 py-1 rounded text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      {isOpen ? (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      {isOpen ? (
                        <FolderOpen className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      ) : (
                        <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      )}
                      <span className="truncate">{folderName}</span>
                      <span className="ml-auto text-[10px] text-slate-400 tabular-nums">
                        {folderFiles.length}
                      </span>
                    </button>

                    {isOpen && (
                      <ul className="mt-0.5 space-y-0.5">
                        {folderFiles.map((file) => renderFileRow(file, 'pl-3'))}
                      </ul>
                    )}
                  </div>
                );
              })}

              {rootFiles.length > 0 && (
                <ul className="space-y-0.5">
                  {rootFiles.map((file) => renderFileRow(file))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
