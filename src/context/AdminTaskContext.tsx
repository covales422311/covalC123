import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Loader2,
  StopCircle,
  X,
} from 'lucide-react';

export type AdminTaskStatus = 'running' | 'completed' | 'failed' | 'cancelled';

export type AdminTaskKind = 'extraction' | 'bulk_import' | 'cleanup' | 'generic';

export interface AdminTaskItem {
  id: string;
  kind: AdminTaskKind;
  label: string;
  status: AdminTaskStatus;
  progress: number | null;
  detail: string;
  startedAt: number;
  finishedAt?: number;
}

export interface RegisterTaskOptions {
  id?: string;
  kind: AdminTaskKind;
  label: string;
  detail?: string;
  progress?: number | null;
  onCancel?: () => Promise<void> | void;
}

interface AdminTaskContextValue {
  tasks: AdminTaskItem[];
  startTask: (opts: RegisterTaskOptions) => {
    id: string;
    signal: AbortSignal;
  };
  updateTask: (
    id: string,
    patch: Partial<Pick<AdminTaskItem, 'label' | 'detail' | 'progress' | 'status'>>
  ) => void;
  setTaskCancelHandler: (id: string, handler: () => Promise<void> | void) => void;
  finishTask: (id: string, status: Exclude<AdminTaskStatus, 'running'>, detail: string) => void;
  cancelTask: (id: string) => Promise<void>;
  dismissTask: (id: string) => void;
  clearFinishedTasks: () => void;
  isTaskCancelled: (id: string) => boolean;
}

const AdminTaskContext = createContext<AdminTaskContextValue | null>(null);

export function AdminTaskProvider({ children }: { children: ReactNode }) {
  const [tasks, setTasks] = useState<AdminTaskItem[]>([]);
  const abortControllersRef = useRef<Record<string, AbortController>>({});
  const cancelHandlersRef = useRef<Record<string, (() => Promise<void> | void) | undefined>>({});
  const cancelledIdsRef = useRef<Set<string>>(new Set());

  const startTask = useCallback((opts: RegisterTaskOptions) => {
    const id =
      opts.id || `task-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const controller = new AbortController();
    abortControllersRef.current[id] = controller;
    cancelledIdsRef.current.delete(id);
    if (opts.onCancel) {
      cancelHandlersRef.current[id] = opts.onCancel;
    }

    const newItem: AdminTaskItem = {
      id,
      kind: opts.kind,
      label: opts.label,
      status: 'running',
      progress: opts.progress ?? null,
      detail: opts.detail || 'Exécution en cours…',
      startedAt: Date.now(),
    };

    setTasks((prev) => {
      const withoutDup = prev.filter((t) => t.id !== id);
      return [newItem, ...withoutDup].slice(0, 12);
    });

    return { id, signal: controller.signal };
  }, []);

  const updateTask = useCallback(
    (
      id: string,
      patch: Partial<Pick<AdminTaskItem, 'label' | 'detail' | 'progress' | 'status'>>
    ) => {
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          // Do not resurrect a cancelled task back to running
          if (cancelledIdsRef.current.has(id) && patch.status === 'running') {
            return t;
          }
          return { ...t, ...patch };
        })
      );
    },
    []
  );

  const setTaskCancelHandler = useCallback(
    (id: string, handler: () => Promise<void> | void) => {
      cancelHandlersRef.current[id] = handler;
    },
    []
  );

  const finishTask = useCallback(
    (id: string, status: Exclude<AdminTaskStatus, 'running'>, detail: string) => {
      delete abortControllersRef.current[id];
      delete cancelHandlersRef.current[id];
      setTasks((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                status,
                progress: status === 'completed' ? 100 : t.progress,
                detail,
                finishedAt: Date.now(),
              }
            : t
        )
      );
    },
    []
  );

  const cancelTask = useCallback(async (id: string) => {
    cancelledIdsRef.current.add(id);
    const controller = abortControllersRef.current[id];
    if (controller && !controller.signal.aborted) {
      controller.abort();
    }
    const customCancel = cancelHandlersRef.current[id];
    delete abortControllersRef.current[id];
    delete cancelHandlersRef.current[id];

    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status: 'cancelled',
              detail: 'Annulation en cours / tâche interrompue.',
              finishedAt: Date.now(),
            }
          : t
      )
    );

    if (customCancel) {
      try {
        await customCancel();
      } catch {
        // Ignore remote cancel network errors; local task is already stopped
      }
    }

    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              status: 'cancelled',
              detail: 'Tâche annulée par l’administrateur.',
              finishedAt: Date.now(),
            }
          : t
      )
    );
  }, []);

  const dismissTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    cancelledIdsRef.current.delete(id);
  }, []);

  const clearFinishedTasks = useCallback(() => {
    setTasks((prev) => prev.filter((t) => t.status === 'running'));
  }, []);

  const isTaskCancelled = useCallback(
    (id: string) => cancelledIdsRef.current.has(id),
    []
  );

  return (
    <AdminTaskContext.Provider
      value={{
        tasks,
        startTask,
        updateTask,
        setTaskCancelHandler,
        finishTask,
        cancelTask,
        dismissTask,
        clearFinishedTasks,
        isTaskCancelled,
      }}
    >
      {children}
    </AdminTaskContext.Provider>
  );
}

export function useAdminTasks(): AdminTaskContextValue {
  const ctx = useContext(AdminTaskContext);
  if (!ctx) {
    throw new Error('useAdminTasks must be used within AdminTaskProvider');
  }
  return ctx;
}

/**
 * Persistent floating task bar rendered across ALL Admin tabs.
 * Shows active background jobs with progress + 1-click Cancel button.
 */
export function AdminTaskBar() {
  const { tasks, cancelTask, dismissTask, clearFinishedTasks } = useAdminTasks();

  if (tasks.length === 0) return null;

  const runningCount = tasks.filter((t) => t.status === 'running').length;
  const finishedCount = tasks.length - runningCount;

  return (
    <div
      className="fixed bottom-4 right-4 z-40 w-[min(420px,calc(100vw-2rem))] bg-[#0F172A] text-white border border-slate-700 rounded-xl shadow-2xl overflow-hidden"
      role="region"
      aria-label="Tâches administrateur en arrière-plan"
    >
      <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-slate-900 border-b border-slate-700/80 text-xs">
        <div className="flex items-center gap-2 font-semibold">
          {runningCount > 0 ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981]" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          )}
          <span>
            {runningCount > 0
              ? `${runningCount} tâche(s) en cours en arrière-plan`
              : 'Tâches terminées'}
          </span>
        </div>
        {finishedCount > 0 && (
          <button
            type="button"
            onClick={clearFinishedTasks}
            className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
          >
            Effacer terminées
          </button>
        )}
      </div>

      <div className="divide-y divide-slate-800 max-h-60 overflow-y-auto">
        {tasks.map((task) => {
          const isRunning = task.status === 'running';
          return (
            <div key={task.id} className="px-3.5 py-2.5 space-y-1.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {task.status === 'running' && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981] shrink-0" />
                    )}
                    {task.status === 'completed' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}
                    {task.status === 'failed' && (
                      <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                    {task.status === 'cancelled' && (
                      <Ban className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    )}
                    <p className="font-semibold text-white truncate">
                      {task.label}
                    </p>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-snug break-words">
                    {task.detail}
                  </p>
                </div>

                {isRunning ? (
                  <button
                    type="button"
                    onClick={() => void cancelTask(task.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shrink-0 cursor-pointer transition-colors"
                    title="Annuler cette tâche immédiatement"
                  >
                    <StopCircle className="w-3.5 h-3.5" />
                    <span>Annuler</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => dismissTask(task.id)}
                    className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white shrink-0 cursor-pointer"
                    aria-label="Fermer la notification"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {isRunning && task.progress !== null && (
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-[#10B981] transition-all duration-300"
                    style={{
                      width: `${Math.max(4, Math.min(100, task.progress))}%`,
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
