import React, { useState } from 'react';
import type { Conversation, ConversationGroup } from '../types/assistant.ts';

interface LeftSidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  filterTab: 'all' | 'saved';
  searchQuery: string;
  isDesktopCollapsed: boolean;
  isMobileOpen: boolean;
  onFilterTabChange: (tab: 'all' | 'saved') => void;
  onSearchChange: (q: string) => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onToggleSave: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  onCollapseLeft: () => void;
  onOpenSettings: () => void;
}

const GROUPS: ConversationGroup[] = ['Today', 'Yesterday', 'Previous 7 Days'];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  conversations,
  activeConversationId,
  filterTab,
  searchQuery,
  isDesktopCollapsed,
  isMobileOpen,
  onFilterTabChange,
  onSearchChange,
  onNewChat,
  onSelectConversation,
  onToggleSave,
  onRenameConversation,
  onDeleteConversation,
  onCollapseLeft,
  onOpenSettings,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = conversations.filter((c) => {
    if (filterTab === 'saved' && !c.saved) return false;
    if (normalizedQuery && !c.title.toLowerCase().includes(normalizedQuery)) return false;
    return true;
  });

  const commitRename = (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onRenameConversation(id, trimmed);
    }
    setEditingId(null);
    setEditingTitle('');
  };

  return (
    <aside
      aria-label="Conversation history and settings"
      className={[
        'fixed lg:sticky top-0 left-0 z-40 h-screen w-[272px] shrink-0 bg-light-surface-container-low border-r border-light-outline-variant flex flex-col justify-between transition-transform duration-panel-toggle ease-panel-toggle',
        isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        isDesktopCollapsed ? 'lg:hidden' : '',
      ].join(' ')}
    >
      {/* Top Header & New Chat */}
      <div className="p-gutter-lg flex flex-col gap-gutter-md border-b border-light-outline-variant">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <div className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                analytics
              </span>
            </div>
            <div className="min-w-0">
              <span className="font-title text-title-sm text-light-on-surface block truncate">
                Meridian AI
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant block truncate">
                Business Assistant
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCollapseLeft}
            aria-label="Collapse left sidebar"
            title="Collapse sidebar"
            className="inline-flex items-center justify-center w-8 h-8 rounded-sm text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              dock_to_right
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onNewChat}
          className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change shadow-sm"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span className="font-label text-label-lg whitespace-nowrap">New chat</span>
        </button>

        <label className="block w-full">
          <span className="sr-only">Search conversations</span>
          <div className="relative flex items-center">
            <span
              className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-2.5 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-9 pr-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-sm text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-1 focus:ring-light-primary outline-none transition-colors duration-state-change"
            />
          </div>
        </label>

        {/* Recent / Saved Tabs */}
        <div className="w-full">
          <div
            role="tablist"
            aria-label="Conversation filter"
            className="grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container border border-light-outline-variant gap-gutter-xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'all'}
              onClick={() => onFilterTabChange('all')}
              className={[
                'px-gutter-sm py-gutter-xs rounded-sm transition-colors duration-state-change text-center',
                filterTab === 'all'
                  ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface',
              ].join(' ')}
            >
              <span className="font-label text-label-md">Recent</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterTab === 'saved'}
              onClick={() => onFilterTabChange('saved')}
              className={[
                'px-gutter-sm py-gutter-xs rounded-sm transition-colors duration-state-change text-center',
                filterTab === 'saved'
                  ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface',
              ].join(' ')}
            >
              <span className="font-label text-label-md">Saved</span>
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Conversation Groups */}
      <nav
        aria-label="Recent conversations"
        className="flex-1 overflow-y-auto subtle-scroll p-gutter-md flex flex-col gap-gutter-lg"
      >
        {filtered.length === 0 ? (
          <div className="px-gutter-sm py-gutter-lg text-center">
            <p className="font-body text-body-sm text-light-on-surface-variant">
              No conversations match your filter.
            </p>
          </div>
        ) : (
          GROUPS.map((groupName) => {
            const items = filtered.filter((c) => c.group === groupName);
            if (items.length === 0) return null;
            return (
              <div key={groupName} className="flex flex-col gap-gutter-xs">
                <h3 className="px-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase tracking-wider">
                  {groupName}
                </h3>
                {items.map((c) => {
                  const isActive = c.id === activeConversationId;
                  const isEditing = editingId === c.id;
                  return (
                    <div
                      key={c.id}
                      className={[
                        'group flex items-center justify-between gap-gutter-xs px-gutter-sm py-gutter-xs rounded transition-colors duration-state-change',
                        isActive
                          ? 'bg-light-surface-container-lowest border border-light-outline-variant shadow-sm text-light-primary'
                          : 'hover:bg-light-surface-container text-light-on-surface',
                      ].join(' ')}
                    >
                      {isEditing ? (
                        <input
                          type="text"
                          autoFocus
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onBlur={() => commitRename(c.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(c.id);
                            if (e.key === 'Escape') {
                              setEditingId(null);
                              setEditingTitle('');
                            }
                          }}
                          className="flex-1 min-w-0 px-1.5 py-0.5 rounded-sm bg-light-surface-container-lowest border border-light-primary font-body text-body-sm text-light-on-surface outline-none"
                        />
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onSelectConversation(c.id)}
                            className="flex-1 min-w-0 text-left flex items-center gap-gutter-sm py-1"
                          >
                            <span
                              className={[
                                'material-symbols-outlined text-[16px] shrink-0',
                                isActive ? 'text-light-primary' : 'text-light-on-surface-variant',
                              ].join(' ')}
                              aria-hidden="true"
                            >
                              {c.saved ? 'bookmark' : 'chat_bubble_outline'}
                            </span>
                            <span className="font-body text-body-sm truncate">{c.title}</span>
                          </button>

                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-state-change shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleSave(c.id);
                              }}
                              title={c.saved ? 'Remove from saved' : 'Save conversation'}
                              aria-label={c.saved ? 'Remove from saved' : 'Save conversation'}
                              className="w-6 h-6 rounded-sm inline-flex items-center justify-center text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container-high"
                            >
                              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                {c.saved ? 'bookmark_remove' : 'bookmark_add'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingId(c.id);
                                setEditingTitle(c.title);
                              }}
                              title="Rename conversation"
                              aria-label="Rename conversation"
                              className="w-6 h-6 rounded-sm inline-flex items-center justify-center text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-high"
                            >
                              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                edit
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteConversation(c.id);
                              }}
                              title="Delete conversation"
                              aria-label="Delete conversation"
                              className="w-6 h-6 rounded-sm inline-flex items-center justify-center text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container"
                            >
                              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                                delete
                              </span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })
        )}
      </nav>

      {/* Bottom: Assistant Settings + Logged-in Business & Owner Profile */}
      <div className="p-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm bg-light-surface-container-low">
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change text-left"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            tune
          </span>
          <span className="font-label text-label-md">AI Assistant settings</span>
        </button>

        <div className="flex items-center gap-gutter-md p-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant">
          <div className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0 font-title text-title-sm">
            ER
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-title text-title-sm text-light-on-surface truncate">
              Northstar Retail Group
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant truncate">
              Elena Rostova · Owner
            </p>
          </div>
          <span className="w-2 h-2 rounded-full bg-success shrink-0" title="Authenticated session" />
        </div>
      </div>
    </aside>
  );
};
