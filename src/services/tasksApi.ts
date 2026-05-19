import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:6000';

async function authedFetch(path: string, init?: RequestInit) {
  const token = await SecureStore.getItemAsync('hrms_token');
  return fetch(`${API_URL}/api/v1${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'in_review' | 'done' | 'cancelled';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface Task {
  _id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string;
  assignee?: { _id: string; name: string; empId: string };
  createdBy?: { _id: string; name: string };
  tags?: string[];
  project?: string;
}

export async function fetchMyTasks(employeeId?: string, status?: TaskStatus): Promise<Task[]> {
  const params = new URLSearchParams();
  if (employeeId) params.set('assignee', employeeId);
  if (status) params.set('status', status);
  params.set('limit', '100');
  const res = await authedFetch(`/tasks?${params.toString()}`);
  if (!res.ok) return [];
  const json = await res.json();
  return (json.tasks || []) as Task[];
}

export async function updateTaskStatus(id: string, status: TaskStatus): Promise<{ ok: boolean }> {
  const res = await authedFetch(`/tasks/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });
  return { ok: res.ok };
}

export interface CreateTaskPayload {
  title: string;
  description?: string;
  priority?: TaskPriority;
  dueDate?: string;
  assignee?: string;
}

export async function createTask(payload: CreateTaskPayload): Promise<{ ok: boolean; body: any }> {
  const res = await authedFetch('/tasks/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  return { ok: res.ok, body };
}
