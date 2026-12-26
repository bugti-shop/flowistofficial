import i18n from '@/i18n';
import { useState, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronRight, Folder as FolderIcon, Plus, Edit2, Trash2, FolderOpen, FolderPlus, FolderMinus, MoreHorizontal, Star, ArrowUpDown, Clock, FileText, StickyNote, CheckSquare, Filter, Code, Palette, Receipt, Archive, LayoutGrid, List, PenTool, Upload, Download } from 'lucide-react';
import { ImportDataSheet } from '@/components/ImportDataSheet';
import { toast } from 'sonner';
import { loadNotesFromDB } from '@/utils/noteStorage';
import { exportNotesCsv } from '@/utils/csvExport';
import { cn } from '@/lib/utils';
import { Folder, Note, NoteType } from '@/types/note';
import { Button } from '@/components/ui/button';
import { HeaderActionsPortal } from '@/components/HeaderActionsPortal';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

interface FolderManagerProps {
  folders: Folder[];
  selectedFolderId: string | null;
  onSelectFolder: (folderId: string | null) => void;
  onCreateFolder: (name: string, color: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onEditFolder: (folderId: string, name: string) => void;
  onDropOnFolder?: (e: React.DragEvent, folderId: string | null) => void;
  notes?: Note[];
  onAddNotesToFolder?: (noteIds: string[], folderId: string) => void;
  onRemoveNoteFromFolder?: (noteId: string) => void;
  // New props for options menu
  showFavoritesOnly?: boolean;
  onToggleFavoritesOnly?: () => void;
  sortBy?: 'date' | 'title' | 'type';
  onSortByChange?: (sortBy: 'date' | 'title' | 'type') => void;
  // Note type filter
  filterByType?: NoteType | null;
  onFilterByTypeChange?: (type: NoteType | null) => void;
  // Bulk selection mode
  onEnterSelectionMode?: () => void;
  // View mode (notes, trash, archive)
  viewMode?: 'notes' | 'trash' | 'archive';
  onViewModeChange?: (mode: 'notes' | 'trash' | 'archive') => void;
  trashedNotesCount?: number;
  archivedNotesCount?: number;
  // Grid view toggle
  isGridView?: boolean;
  onToggleGridView?: () => void;
  // Open unified manage folders sheet
  onOpenManageFolders?: () => void;
  plainHeader?: boolean;
}

import { FOLDER_COLOR_PALETTE as folderColors } from '@/utils/folderColorPalette';

const CLICKS_TO_SHOW_ACTIONS = 3;

export const FolderManager = ({
  folders,
  selectedFolderId,
  onSelectFolder,
  onCreateFolder,
  onDeleteFolder,
  onEditFolder,
  onDropOnFolder,
  notes = [],
  onAddNotesToFolder,
  onRemoveNoteFromFolder,
  showFavoritesOnly = false,
  onToggleFavoritesOnly,
  sortBy = 'date',
  onSortByChange,
  filterByType = null,
  onFilterByTypeChange,
  onEnterSelectionMode,
  viewMode = 'notes',
  onViewModeChange,
  trashedNotesCount = 0,
  archivedNotesCount = 0,
  isGridView = false,
  onToggleGridView,
  onOpenManageFolders,
  plainHeader = false,
}: FolderManagerProps) => {
  const { t } = useTranslation();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isAddNotesOpen, setIsAddNotesOpen] = useState(false);
  const [isRemoveNotesOpen, setIsRemoveNotesOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [selectedColor, setSelectedColor] = useState(folderColors[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [folderClickCounts, setFolderClickCounts] = useState<Record<string, number>>({});
  const [showActionsForFolder, setShowActionsForFolder] = useState<string | null>(null);
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);
  const [selectedRemoveNoteIds, setSelectedRemoveNoteIds] = useState<string[]>([]);
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [menuView, setMenuView] = useState<'main' | 'switchFolder'>('main');

  const availableNotesCount = useMemo(() => {
    let count = 0;
    for (const note of notes) if (note.folderId !== selectedFolderId) count++;
    return count;
  }, [notes, selectedFolderId]);
  const folderNotesCount = useMemo(() => {
    let count = 0;
    for (const note of notes) if (note.folderId === selectedFolderId) count++;
    return count;
  }, [notes, selectedFolderId]);
  const availableNotes = useMemo(
    () => (isAddNotesOpen ? notes.filter(note => note.folderId !== selectedFolderId) : []),
    [isAddNotesOpen, notes, selectedFolderId],
  );
  const folderNotes = useMemo(
    () => (isRemoveNotesOpen ? notes.filter(note => note.folderId === selectedFolderId) : []),
    [isRemoveNotesOpen, notes, selectedFolderId],
  );
  const selectedNoteIdSet = useMemo(() => new Set(selectedNoteIds), [selectedNoteIds]);
  const selectedRemoveNoteIdSet = useMemo(() => new Set(selectedRemoveNoteIds), [selectedRemoveNoteIds]);

  const handleCreate = () => {
    if (newFolderName.trim()) {
      onCreateFolder(newFolderName.trim(), selectedColor);
      setNewFolderName('');
      setSelectedColor(folderColors[0]);
      setIsCreateOpen(false);
    }
  };

  const handleEdit = (folderId: string) => {
    if (editName.trim()) {
      onEditFolder(folderId, editName.trim());
      setEditingId(null);
      setEditName('');
      setShowActionsForFolder(null);
      setFolderClickCounts(prev => ({ ...prev, [folderId]: 0 }));
    }
  };

  const handleDelete = (folderId: string) => {
    onDeleteFolder(folderId);
    setShowActionsForFolder(null);
    setFolderClickCounts(prev => ({ ...prev, [folderId]: 0 }));
  };

  const handleFolderClick = (folderId: string) => {
    // Immediate folder selection - no delay for instant response
    onSelectFolder(folderId);
  };

  // Long press to show actions (separate from click)
  const handleFolderLongPress = (folderId: string) => {
    setShowActionsForFolder(folderId);
    // Auto-hide after 3 seconds
    if (clickTimeoutRef.current) {
      clearTimeout(clickTimeoutRef.current);
    }
    clickTimeoutRef.current = setTimeout(() => {
      setShowActionsForFolder(null);
    }, 3000);
  };

  const handleSelectAllNotes = () => {
    onSelectFolder(null);
    setShowActionsForFolder(null);
    setFolderClickCounts({});
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent, folderId: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    if (onDropOnFolder) {
      onDropOnFolder(e, folderId);
    }
  };

  const handleToggleNoteSelection = (noteId: string) => {
    setSelectedNoteIds(prev =>
      prev.includes(noteId)
        ? prev.filter(id => id !== noteId)
        : [...prev, noteId]
    );
  };

  const handleAddSelectedNotes = () => {
    if (selectedFolderId && onAddNotesToFolder && selectedNoteIds.length > 0) {
      onAddNotesToFolder(selectedNoteIds, selectedFolderId);
      setSelectedNoteIds([]);
      setIsAddNotesOpen(false);
    }
  };

  const handleToggleRemoveNoteSelection = (noteId: string) => {
    setSelectedRemoveNoteIds(prev =>
      prev.includes(noteId)
        ? prev.filter(id => id !== noteId)
        : [...prev, noteId]
    );
  };

  const handleRemoveSelectedNotes = () => {
    if (onRemoveNoteFromFolder && selectedRemoveNoteIds.length > 0) {
      selectedRemoveNoteIds.forEach(noteId => {
        onRemoveNoteFromFolder(noteId);
      });
      setSelectedRemoveNoteIds([]);
      setIsRemoveNotesOpen(false);
    }
  };

  const selectedFolder = folders.find(f => f.id === selectedFolderId);
  const isCustomFolder = selectedFolder && !selectedFolder.isDefault;

  return (
    <div className={plainHeader ? 'flex-1 min-w-0' : 'mb-2 xs:mb-3'} data-tour="folders-section">
      <HeaderActionsPortal targetId="notes-header-options">
        <DropdownMenu onOpenChange={(open) => { if (!open) setMenuView('main'); }}>
          <DropdownMenuTrigger asChild>
            <Button size="icon" variant="ghost" className="dashboard-glass-action" title={t('common.moreOptions', 'More options')} aria-label={t('common.moreOptions', 'More options')}>
              <MoreHorizontal className="dashboard-glass-icon" strokeWidth={2.1} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent 
            align="end" 
            className="w-52 bg-card z-50 max-h-[70vh] overflow-y-auto overscroll-contain"
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            {menuView === 'switchFolder' ? (
              <>
                <DropdownMenuItem onSelect={(event) => { event.preventDefault(); setMenuView('main'); }} className="font-medium">
                  <ChevronRight className="h-4 w-4 mr-2 rotate-180" />
                  {t('menu.switchFolder', 'Switch Folder')}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {folders.map((folder) => (
                  <DropdownMenuItem key={folder.id} onSelect={() => onSelectFolder(folder.id)} className={cn(selectedFolderId === folder.id && 'bg-accent')}>
                    <FolderIcon className="h-4 w-4 mr-2 shrink-0" />
                    <span className="flex-1 truncate">{folder.name}</span>
                    {selectedFolderId === folder.id && <Check className="h-4 w-4 ml-2 shrink-0" />}
                  </DropdownMenuItem>
                ))}
              </>
            ) : (
            <>
            {/* Switch Folder: in-place chooser, never a side flyout */}
              <DropdownMenuItem onSelect={(event) => { event.preventDefault(); setMenuView('switchFolder'); }}>
                <FolderIcon className="h-4 w-4 mr-2" />
                <span className="flex-1">{t('menu.switchFolder', 'Switch Folder')}</span>
                <ChevronRight className="h-4 w-4 ml-auto" />
              </DropdownMenuItem>
            {/* Manage Folders (create/edit/delete including Inbox) */}
            <DropdownMenuItem onClick={() => (onOpenManageFolders ? onOpenManageFolders() : setIsCreateOpen(true))}>
              <FolderOpen className="h-4 w-4 mr-2" />
              {t('folders.manageFolders', 'Manage Folders')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />

            
            {/* Bulk Selection Mode */}
            {onEnterSelectionMode && (
              <DropdownMenuItem onClick={onEnterSelectionMode}>
                <CheckSquare className="h-4 w-4 mr-2" />
                {t('notesMenu.selectNotes')}
              </DropdownMenuItem>
            )}
            
            {/* Favorites Toggle */}
            {onToggleFavoritesOnly && (
              <DropdownMenuItem onClick={onToggleFavoritesOnly}>
                <Star className={cn("h-4 w-4 mr-2", showFavoritesOnly && "fill-current text-yellow-500")} />
                {showFavoritesOnly ? t('notesMenu.allNotes') : t('notesMenu.showFavoritesOnly')}
              </DropdownMenuItem>
            )}
            
            {/* Note Type Filter */}
            {onFilterByTypeChange && (
              <>
                <DropdownMenuSeparator />
                <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                  <Filter className="h-3 w-3 inline mr-1" />
                  {t('notesMenu.filterByType')}
                </div>
                <DropdownMenuItem 
                  onClick={() => onFilterByTypeChange(null)}
                  className={cn(filterByType === null && "bg-accent")}
                >
                  {t('notesMenu.allTypes')}
                </DropdownMenuItem>


                <DropdownMenuItem 
                  onClick={() => onFilterByTypeChange('regular')}
                  className={cn(filterByType === 'regular' && "bg-accent")}
                >
                  <FileText className="h-4 w-4 mr-2" />
                  {t('notesMenu.regularNotes')}
                </DropdownMenuItem>

                <DropdownMenuItem 
                  onClick={() => onFilterByTypeChange('sketch')}
                  className={cn(filterByType === 'sketch' && "bg-accent")}
                >
                  <PenTool className="h-4 w-4 mr-2" />
                  {t('notesMenu.sketchNotes', 'Sketch Notes')}
                </DropdownMenuItem>
              </>
            )}
            
            {/* Sorting Options */}
            {onSortByChange && (
              <>
                <DropdownMenuSeparator />
                <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
                  <ArrowUpDown className="h-3 w-3 inline mr-1" />
                  {t('notesMenu.sortBy')}
                </div>
                <DropdownMenuItem 
                  onClick={() => onSortByChange('date')}
                  className={cn(sortBy === 'date' && "bg-accent")}
                >
                  <Clock className="h-4 w-4 mr-2" />
                  {t('notesMenu.byDate')}
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => onSortByChange('title')}
                  className={cn(sortBy === 'title' && "bg-accent")}
                >
                  <FileText className="h-4 w-4 mr-2" />
                  {t('notesMenu.byTitle')}
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => onSortByChange('type')}
                  className={cn(sortBy === 'type' && "bg-accent")}
                >
                  <StickyNote className="h-4 w-4 mr-2" />
                  {t('notesMenu.byType')}
                </DropdownMenuItem>
              </>
            )}
            
            <DropdownMenuSeparator />

            {/* Import Notes */}
            <DropdownMenuItem onClick={() => setIsImportOpen(true)}>
              <Upload className="h-4 w-4 mr-2" />
              {i18n.t("auto.importNotes_6d3d1", "Import Notes")}
            </DropdownMenuItem>

            {/* Export Notes (CSV) */}
            <DropdownMenuItem
              onClick={async () => {
                try {
                  const notes = await loadNotesFromDB();
                  if (!notes || notes.length === 0) {
                    toast.info(i18n.t("auto.noNotesToExport_28fa3", "No notes to export"));
                    return;
                  }
                  const { filename, count } = exportNotesCsv(notes);
                  toast.success(`Exported ${count} notes → ${filename}`);
                } catch (err) {
                  console.error('[ExportNotes] failed', err);
                  toast.error(i18n.t("auto.exportFailed_d6c17", "Export failed"));
                }
              }}
            >
              <Download className="h-4 w-4 mr-2" />
              {i18n.t("auto.exportNotesCsv_0bc14", "Export Notes (CSV)")}
            </DropdownMenuItem>
            
            
            {/* Add Notes to Folder */}
            {isCustomFolder && onAddNotesToFolder && availableNotesCount > 0 && (
              <DropdownMenuItem onClick={() => setIsAddNotesOpen(true)}>
                <FolderPlus className="h-4 w-4 mr-2" />
                {t('notesMenu.addNotesToFolder')}
              </DropdownMenuItem>
            )}
            
            {/* Remove Notes from Folder */}
            {isCustomFolder && onRemoveNoteFromFolder && folderNotesCount > 0 && (
              <DropdownMenuItem onClick={() => setIsRemoveNotesOpen(true)}>
                <FolderMinus className="h-4 w-4 mr-2" />
                {t('notesMenu.removeNotesFromFolder')}
              </DropdownMenuItem>
            )}
            
            {/* Trash and Archive Views */}
            {onViewModeChange && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => onViewModeChange(viewMode === 'trash' ? 'notes' : 'trash')}
                  className={cn(viewMode === 'trash' && "bg-accent")}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {viewMode === 'trash' ? t('notesMenu.backToNotes') : `${t('notes.trash')}${trashedNotesCount > 0 ? ` (${trashedNotesCount})` : ''}`}
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => onViewModeChange(viewMode === 'archive' ? 'notes' : 'archive')}
                  className={cn(viewMode === 'archive' && "bg-accent")}
                >
                  <Archive className="h-4 w-4 mr-2" />
                  {viewMode === 'archive' ? t('notesMenu.backToNotes') : `${t('notes.archived')}${archivedNotesCount > 0 ? ` (${archivedNotesCount})` : ''}`}
                </DropdownMenuItem>
              </>
            )}
            </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </HeaderActionsPortal>

      <ImportDataSheet isOpen={isImportOpen} onClose={() => setIsImportOpen(false)} />



      {/* Add Notes Dialog */}
      <Dialog open={isAddNotesOpen} onOpenChange={setIsAddNotesOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{i18n.t("auto.addNotesTo_5ff55", "Add Notes to \"{{v0}}\"", { v0: selectedFolder?.name })}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-sm text-muted-foreground">
              {i18n.t("auto.selectNotesToAddTo_fd000", "Select notes to add to this folder:")}
            </p>
            <ScrollArea className="h-[300px] pr-4">
              <div className="space-y-2">
                {availableNotes.map((note) => (
                  <div
                    key={note.id}
                    className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer"
                    onClick={() => handleToggleNoteSelection(note.id)}
                  >
                    <Checkbox
                      checked={selectedNoteIdSet.has(note.id)}
                      onCheckedChange={() => handleToggleNoteSelection(note.id)}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{note.title || i18n.t("auto.untitled_62152", "Untitled")}</p>
                      <p className="text-xs text-muted-foreground capitalize">{note.type} note</p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <Button
              onClick={handleAddSelectedNotes}
              className="w-full"
              disabled={selectedNoteIds.length === 0}
            >
              {i18n.t("auto.add_61cc5", "Add")} {selectedNoteIds.length} {i18n.t("auto.note_2c924", "Note")}{selectedNoteIds.length !== 1 ? 's' : ''} {i18n.t("auto.toFolder_6a64e", "to Folder")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Remove Notes Dialog */}
      <Dialog open={isRemoveNotesOpen} onOpenChange={setIsRemoveNotesOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{i18n.t("auto.removeNotesFrom_cd5a5", "Remove Notes from \"{{v0}}\"", { v0: selectedFolder?.name })}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <p className="text-sm text-muted-foreground">
              {i18n.t("auto.selectNotesToMoveBack_46ca0", "Select notes to move back to All Notes:")}
            </p>
            <ScrollArea className="h-[300px] pr-4">
              <div className="space-y-2">
                    {folderNotes.map((note) => (
                  <div
                    key={note.id}
                    className="flex items-center gap-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer"
                    onClick={() => handleToggleRemoveNoteSelection(note.id)}
                  >
                    <Checkbox
                      checked={selectedRemoveNoteIdSet.has(note.id)}
                      onCheckedChange={() => handleToggleRemoveNoteSelection(note.id)}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{note.title || i18n.t("auto.untitled_62152", "Untitled")}</p>
                      <p className="text-xs text-muted-foreground capitalize">{note.type} note</p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <Button
              onClick={handleRemoveSelectedNotes}
              className="w-full"
              disabled={selectedRemoveNoteIds.length === 0}
              variant="destructive"
            >
              {t('folderManager.removeNotesFromFolder', { count: selectedRemoveNoteIds.length })}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Folder Dialog */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('folderManager.createNewFolder')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <Input
              placeholder={t('folderManager.folderName')}
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            />
            <div>
              <label className="text-sm font-medium mb-2 block">{t('folderManager.color')}</label>
              <div className="flex gap-2">
                {folderColors.map((color) => (
                  <button
                    key={color}
                    onClick={() => setSelectedColor(color)}
                    className="w-10 h-10 rounded-full border-2 transition-transform hover:scale-110"
                    style={{
                      backgroundColor: color,
                      borderColor: selectedColor === color ? color : 'transparent',
                      transform: selectedColor === color ? 'scale(1.1)' : 'scale(1)',
                    }}
                  />
                ))}
              </div>
            </div>
            <Button onClick={handleCreate} className="w-full">
              {t('folderManager.createFolder')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className={cn('flex gap-1.5 xs:gap-2 overflow-x-auto overflow-y-visible scrollbar-hide', plainHeader ? 'py-0' : 'pt-2 pb-2')}>


        {(plainHeader ? folders.filter(f => f.id === selectedFolderId).slice(0, 1) : folders).map((folder) => (
          <div key={folder.id} className="relative">
            {editingId === folder.id ? (
              <div className="flex items-center gap-1 px-2 py-2 rounded-full bg-muted">
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleEdit(folder.id);
                    if (e.key === 'Escape') {
                      setEditingId(null);
                      setShowActionsForFolder(null);
                      setFolderClickCounts(prev => ({ ...prev, [folder.id]: 0 }));
                    }
                  }}
                  className="h-6 text-sm w-24"
                  autoFocus
                />
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 w-6 p-0"
                  onClick={() => handleEdit(folder.id)}
                >
                  ✓
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                aria-pressed={selectedFolderId === folder.id}
                onClick={() => handleFolderClick(folder.id)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  handleFolderLongPress(folder.id);
                }}
                onTouchStart={(e) => {
                  const timer = setTimeout(() => handleFolderLongPress(folder.id), 500);
                  (e.currentTarget as any)._longPressTimer = timer;
                }}
                onTouchEnd={(e) => {
                  if ((e.currentTarget as any)._longPressTimer) {
                    clearTimeout((e.currentTarget as any)._longPressTimer);
                  }
                }}
                onTouchMove={(e) => {
                  if ((e.currentTarget as any)._longPressTimer) {
                    clearTimeout((e.currentTarget as any)._longPressTimer);
                  }
                }}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, folder.id)}
                className={plainHeader
                  ? 'section-header-title h-10 rounded-none bg-transparent px-0 gap-2 whitespace-nowrap hover:bg-transparent text-foreground'
                  : 'flex items-center gap-2 px-4 py-2 rounded-full whitespace-nowrap text-primary-foreground'}
                style={plainHeader ? undefined : {
                  backgroundColor: folder.color?.toLowerCase() === '#db252d' ? 'hsl(var(--primary))' : folder.color,
                }}
              >
                {!plainHeader && <FolderIcon className="w-4 h-4" />}
                {folder.name}
              </Button>
            )}

            {!folder.isDefault && editingId !== folder.id && showActionsForFolder === folder.id && (
              <div className="absolute -top-2 -right-2 flex gap-1 animate-fade-in">
                <button
                  onClick={() => {
                    setEditingId(folder.id);
                    setEditName(folder.name);
                  }}
                  className="w-6 h-6 rounded-full bg-background border shadow-sm flex items-center justify-center hover:bg-muted"
                >
                  <Edit2 className="w-3 h-3" />
                </button>
                <button
                  onClick={() => handleDelete(folder.id)}
                  className="w-6 h-6 rounded-full bg-background border shadow-sm flex items-center justify-center hover:bg-destructive hover:text-destructive-foreground"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
