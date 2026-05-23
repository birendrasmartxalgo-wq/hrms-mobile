import { api } from '../api/client';

export type { TaskStatus, TaskPriority, Task, CreateTaskPayload } from '../types/tasks';
import type { TaskStatus, Task, CreateTaskPayload } from '../types/tasks';

type TaskListResponse = { tasks: Task[]; total: number; page: number; pages: number };

export async function fetchMyTasks(employeeId?: string, status?: TaskStatus): Promise<Task[]> {
  const { data, error } = await api.get<TaskListResponse>('/tasks/list', {
    query: { assignee: employeeId, status, limit: 100 },
  });
  if (error || !data) return [];
  return (data as TaskListResponse).tasks ?? [];
}

export async function updateTaskStatus(id: string, status: TaskStatus): Promise<{ ok: boolean }> {
  const { error } = await api.put(`/tasks/${id}`, { status });
  return { ok: !error };
}

export async function createTask(payload: CreateTaskPayload): Promise<{ ok: boolean; body: any }> {
  const { data, error } = await api.post('/tasks/', payload);
  if (error) return { ok: false, body: error.value };
  return { ok: true, body: data };
}
