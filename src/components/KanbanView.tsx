import React, { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Plus, Search } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AppRoute, TaskItem, TaskPriority, TaskStatus } from '../types';
import {
  formatMinutes,
  isTaskOverdue,
  PRIORITY_LABELS,
  STATUS_LABELS,
  STATUS_ORDER,
} from '../utils/taskMetrics';

interface KanbanViewProps {
  onNavigate: (route: AppRoute, taskId?: string) => void;
}

function KanbanCard({
  task,
  todayIso,
  isAdmin,
  teamMembers,
  onOpenDetail,
  onChangePriority,
  onChangeAssignee,
  onMoveStatus,
  isOverlay,
}: {
  task: TaskItem;
  todayIso: string;
  isAdmin: boolean;
  teamMembers: Array<{ userId: string; displayName: string }>;
  onOpenDetail: (id: string) => void;
  onChangePriority: (taskId: string, priority: TaskPriority) => void;
  onChangeAssignee: (taskId: string, userId: string, name: string) => void;
  onMoveStatus: (taskId: string, status: TaskStatus) => void;
  isOverlay?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { status: task.status, task },
    disabled: !isAdmin && task.status === 'completed',
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const overdue = isTaskOverdue(task, todayIso);

  return (
    <article
      ref={setNodeRef}
      style={style}
      data-testid={`kanban-card-${task.id}`}
      className={`rounded-lg border bg-white dark:bg-slate-900 p-3.5 transition-shadow ${
        isOverlay
          ? 'border-[#EA580C] shadow-lg'
          : isDragging
            ? 'opacity-40 border-slate-300 dark:border-slate-700'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            {task.ticketId && (
              <>
                <span className="font-mono font-semibold text-[#EA580C]">{task.ticketId}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="truncate">{task.category}</span>
          </div>
          <button
            type="button"
            onClick={() => onOpenDetail(task.id)}
            className="mt-1 text-left text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-[#EA580C] transition-colors leading-snug block w-full"
          >
            {task.title}
          </button>
        </div>

        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag task "${task.title}"`}
          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
        >
          <GripVertical className="w-4 h-4" />
        </button>
      </div>

      {task.clientName && (
        <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
          {task.clientName}
          {task.serviceType ? ` · ${task.serviceType}` : ''}
        </div>
      )}

      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] tabular-nums">
        <span className="font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
          {formatMinutes(task.actualTime)} / {formatMinutes(task.estimatedTime)}
        </span>
        {task.dueDate && (
          <span
            className={`font-mono whitespace-nowrap ${
              overdue
                ? 'text-red-600 dark:text-red-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {overdue ? `Overdue ${task.dueDate}` : task.dueDate}
          </span>
        )}
      </div>

      {/* Inline controls for Priority, Assignee, and touch-friendly Status move */}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        <select
          value={task.priority}
          aria-label={`Priority for ${task.title}`}
          disabled={!isAdmin && task.status === 'completed'}
          onChange={(e) => onChangePriority(task.id, e.target.value as TaskPriority)}
          className="h-7 px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-[11px] font-medium text-slate-700 dark:text-slate-200 disabled:opacity-60"
        >
          {(['low', 'medium', 'high', 'urgent'] as TaskPriority[]).map((p) => (
            <option key={p} value={p} className="dark:bg-slate-900">
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </select>

        {isAdmin ? (
          <select
            value={task.assigneeId}
            aria-label={`Assign ${task.title}`}
            onChange={(e) => {
              const member = teamMembers.find((m) => m.userId === e.target.value);
              if (member) onChangeAssignee(task.id, member.userId, member.displayName);
            }}
            className="h-7 px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate"
          >
            {teamMembers.map((m) => (
              <option key={m.userId} value={m.userId} className="dark:bg-slate-900">
                {m.displayName}
              </option>
            ))}
          </select>
        ) : (
          <div className="h-7 px-1.5 flex items-center text-[11px] text-slate-600 dark:text-slate-300 truncate">
            {task.assigneeName}
          </div>
        )}
      </div>

      {/* Touch & keyboard accessible status mover */}
      <div className="mt-1.5">
        <select
          value={task.status}
          aria-label={`Move "${task.title}" to column`}
          disabled={!isAdmin && task.status === 'completed'}
          onChange={(e) => onMoveStatus(task.id, e.target.value as TaskStatus)}
          className="w-full h-7 px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-[11px] text-slate-600 dark:text-slate-300 disabled:opacity-60"
        >
          {STATUS_ORDER.map((st) => (
            <option key={st} value={st} className="dark:bg-slate-900">
              Column: {STATUS_LABELS[st]}
            </option>
          ))}
        </select>
      </div>
    </article>
  );
}

function KanbanColumn({
  status,
  tasks,
  todayIso,
  isAdmin,
  teamMembers,
  onOpenDetail,
  onChangePriority,
  onChangeAssignee,
  onMoveStatus,
}: {
  status: TaskStatus;
  tasks: TaskItem[];
  todayIso: string;
  isAdmin: boolean;
  teamMembers: Array<{ userId: string; displayName: string }>;
  onOpenDetail: (id: string) => void;
  onChangePriority: (taskId: string, priority: TaskPriority) => void;
  onChangeAssignee: (taskId: string, userId: string, name: string) => void;
  onMoveStatus: (taskId: string, status: TaskStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `col-${status}`,
    data: { status },
  });

  return (
    <section
      ref={setNodeRef}
      data-testid={`kanban-col-${status}`}
      aria-label={`${STATUS_LABELS[status]} column`}
      className={`flex flex-col rounded-xl border p-3 min-w-[275px] w-[275px] lg:w-auto lg:min-w-0 transition-colors ${
        isOver
          ? 'border-[#EA580C] bg-orange-50/40 dark:bg-orange-950/20'
          : 'border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50'
      }`}
    >
      <div className="flex items-center justify-between px-1 pb-3 mb-2 border-b border-slate-200/80 dark:border-slate-800">
        <h3 className="font-display text-sm font-bold text-slate-800 dark:text-slate-100">
          {STATUS_LABELS[status]}
        </h3>
        <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
          {tasks.length}
        </span>
      </div>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2.5 flex-1 min-h-[140px]">
          {tasks.length === 0 ? (
            <div className="h-24 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
              Drop tasks here
            </div>
          ) : (
            tasks.map((task) => (
              <KanbanCard
                key={task.id}
                task={task}
                todayIso={todayIso}
                isAdmin={isAdmin}
                teamMembers={teamMembers}
                onOpenDetail={onOpenDetail}
                onChangePriority={onChangePriority}
                onChangeAssignee={onChangeAssignee}
                onMoveStatus={onMoveStatus}
              />
            ))
          )}
        </div>
      </SortableContext>
    </section>
  );
}

export function KanbanView({ onNavigate }: KanbanViewProps) {
  const { isAdmin, tasks, teamMembers, settings, updateTask, moveTaskKanban } = useWorkspace();
  const [search, setSearch] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('all');
  const [activeDragId, setActiveDragId] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (assigneeFilter !== 'all' && t.assigneeId !== assigneeFilter) return false;
      if (!q) return true;
      return `${t.title} ${t.ticketId} ${t.clientName} ${t.assigneeName}`
        .toLowerCase()
        .includes(q);
    });
  }, [tasks, search, assigneeFilter]);

  const columns = useMemo(() => {
    const map: Record<TaskStatus, TaskItem[]> = {
      todo: [],
      in_progress: [],
      review: [],
      completed: [],
      on_hold: [],
    };
    filteredTasks.forEach((task) => {
      map[task.status].push(task);
    });
    STATUS_ORDER.forEach((st) => {
      map[st].sort((a, b) => a.orderIndex - b.orderIndex || b.updatedAt.localeCompare(a.updatedAt));
    });
    return map;
  }, [filteredTasks]);

  const activeTask = activeDragId ? tasks.find((t) => t.id === activeDragId) : null;

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragId(null);
    const { active, over } = event;
    if (!over) return;

    const draggedTaskId = String(active.id);
    const draggedTask = tasks.find((t) => t.id === draggedTaskId);
    if (!draggedTask) return;

    const overId = String(over.id);
    let targetStatus: TaskStatus = draggedTask.status;
    let targetOrderIndex = draggedTask.orderIndex;

    if (overId.startsWith('col-')) {
      targetStatus = overId.replace('col-', '') as TaskStatus;
      targetOrderIndex = columns[targetStatus].length;
    } else {
      const overTask = tasks.find((t) => t.id === overId);
      if (overTask) {
        targetStatus = overTask.status;
        const colTasks = columns[targetStatus];
        const overIndex = colTasks.findIndex((t) => t.id === overId);
        targetOrderIndex = overIndex >= 0 ? overIndex : colTasks.length;
      }
    }

    if (targetStatus !== draggedTask.status || targetOrderIndex !== draggedTask.orderIndex) {
      void moveTaskKanban(draggedTaskId, targetStatus, targetOrderIndex);
    }
  };

  const canCreate = isAdmin || settings.allowEmployeeTaskCreation;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Kanban Board
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Drag cards across columns or use the column selector on touch devices. Changes sync in real time.
          </p>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter board..."
              aria-label="Filter Kanban board"
              className="h-10 pl-9 pr-3 w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100"
            />
          </div>

          <select
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            aria-label="Filter board by team member"
            className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-700 dark:text-slate-200"
          >
            <option value="all">All Members</option>
            {teamMembers.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.displayName}
              </option>
            ))}
          </select>

          {canCreate && (
            <button
              type="button"
              onClick={() => onNavigate('task-form')}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Task</span>
            </button>
          )}
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="kanban-scroll flex lg:grid lg:grid-cols-5 gap-4 overflow-x-auto pb-4">
          {STATUS_ORDER.map((status) => (
            <KanbanColumn
              key={status}
              status={status}
              tasks={columns[status]}
              todayIso={todayIso}
              isAdmin={isAdmin}
              teamMembers={teamMembers}
              onOpenDetail={(id) => onNavigate('task-detail', id)}
              onChangePriority={(taskId, priority) => void updateTask(taskId, { priority })}
              onChangeAssignee={(taskId, userId, name) =>
                void updateTask(taskId, { assigneeId: userId, assigneeName: name })
              }
              onMoveStatus={(taskId, nextStatus) =>
                void moveTaskKanban(taskId, nextStatus, columns[nextStatus].length)
              }
            />
          ))}
        </div>

        <DragOverlay>
          {activeTask ? (
            <KanbanCard
              task={activeTask}
              todayIso={todayIso}
              isAdmin={isAdmin}
              teamMembers={teamMembers}
              onOpenDetail={() => {}}
              onChangePriority={() => {}}
              onChangeAssignee={() => {}}
              onMoveStatus={() => {}}
              isOverlay
            />
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
