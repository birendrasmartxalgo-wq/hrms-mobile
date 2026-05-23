import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  Pressable,
  Alert,
  Modal,
  TextInput,
  Platform,
} from 'react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { NativeButton } from '../src/components/core/NativeButton';
import { Icon } from '../src/components/core/Icon';
import { ChipGroup, Chip, EmptyState } from '../src/components/ui';
import type { AppTheme } from '../src/theme/tokens';
import { useAuthStore, getEmployeeId, getEmployee } from '../src/store/useAuthStore';
import {
  createTask,
  fetchMyTasks,
  updateTaskStatus,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../src/services/tasksApi';

/* ─── constants ─── */

type FilterKey = 'mine' | 'todo' | 'active' | 'done' | 'all';

const FILTER_CHIPS: Array<{ key: FilterKey; label: string }> = [
  { key: 'mine', label: 'Mine' },
  { key: 'todo', label: 'To do' },
  { key: 'active', label: 'Active' },
  { key: 'done', label: 'Done' },
  { key: 'all', label: 'All' },
];

const PRIORITY_COLOR: Record<string, string> = {
  urgent: '#EF4444',
  high: '#F97316',
  medium: '#5B5BF5',
  low: '#16A34A',
};

const PRIORITY_LABEL: Record<string, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

const STATUS_LABEL: Record<TaskStatus, string> = {
  backlog: 'Backlog',
  todo: 'To do',
  in_progress: 'In progress',
  in_review: 'In review',
  done: 'Done',
  cancelled: 'Cancelled',
};

const STATUS_FLOW: Record<TaskStatus, TaskStatus | null> = {
  backlog: 'todo',
  todo: 'in_progress',
  in_progress: 'in_review',
  in_review: 'done',
  done: null,
  cancelled: null,
};

function statusBadgeColors(status: TaskStatus, theme: AppTheme) {
  switch (status) {
    case 'in_progress':
      return { fg: theme.colors.primary, border: theme.colors.primary, bg: theme.colors.primary50 };
    case 'in_review':
      return { fg: theme.colors.violet, border: theme.colors.violet, bg: theme.colors.violet50 };
    case 'done':
      return { fg: theme.colors.success, border: theme.colors.success, bg: theme.colors.success50 };
    case 'todo':
    case 'backlog':
    default:
      return { fg: theme.colors.textMuted, border: theme.colors.border, bg: theme.colors.surface2 };
  }
}

function formatDueDate(iso: string): string {
  const d = new Date(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `Due ${months[d.getMonth()]} ${d.getDate()}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0]?.[0] ?? '?').toUpperCase();
}

/* ─── main screen ─── */

export default function TasksScreen() {
  const user = useAuthStore((s) => s.user);
  const employeeId = getEmployeeId(user);
  const employee = getEmployee(user);
  const [allTasks, setAllTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterKey>('mine');
  const [showCreate, setShowCreate] = useState(false);
  const { theme } = useUnistyles();

  const load = useCallback(async () => {
    if (!employeeId) {
      setAllTasks([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      // Fetch all tasks (no status filter) so we can compute stats and filter client-side
      const list = await fetchMyTasks(
        typeof employeeId === 'string' ? employeeId : String(employeeId),
      );
      setAllTasks(list);
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    load();
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // --- Stats ---
  const stats = useMemo(() => {
    const total = allTasks.length;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const overdue = allTasks.filter((t) => {
      if (!t.dueDate) return false;
      if (t.status === 'done' || t.status === 'cancelled') return false;
      return new Date(t.dueDate) < now;
    }).length;
    const done = allTasks.filter((t) => t.status === 'done').length;
    return { total, overdue, done };
  }, [allTasks]);

  // --- Filtered tasks ---
  const tasks = useMemo(() => {
    switch (filter) {
      case 'mine':
        return allTasks.filter(
          (t) => t.assignee && t.assignee._id === employeeId,
        );
      case 'todo':
        return allTasks.filter((t) => t.status === 'todo' || t.status === 'backlog');
      case 'active':
        return allTasks.filter(
          (t) => t.status === 'in_progress' || t.status === 'in_review',
        );
      case 'done':
        return allTasks.filter((t) => t.status === 'done');
      case 'all':
      default:
        return allTasks;
    }
  }, [allTasks, filter, employeeId]);

  const advance = (task: Task) => {
    const next = STATUS_FLOW[task.status];
    if (!next) return;
    Alert.alert(
      'Move to next stage?',
      `${task.title}\n${STATUS_LABEL[task.status]} → ${STATUS_LABEL[next]}`,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes',
          onPress: async () => {
            const res = await updateTaskStatus(task._id, next);
            if (res.ok) load();
            else Alert.alert('Error', 'Could not update task');
          },
        },
      ],
    );
  };

  const currentUserName = employee?.name ?? user?.name ?? 'You';
  const userRole = user?.role;

  return (
    <View style={styles.container}>
      {/* ─── Header ─── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Tasks</Text>
          <Text style={styles.headerSubtitle}>
            {tasks.length} of {allTasks.length}
          </Text>
        </View>
        <View style={styles.headerBadges}>
          {(userRole === 'employee' || userRole === 'admin') && (
            <View style={styles.badgeEmp}>
              <Text style={styles.badgeEmpText}>EMP</Text>
            </View>
          )}
          {(userRole === 'hr' || userRole === 'admin') && (
            <View style={styles.badgeHr}>
              <Text style={styles.badgeHrText}>HR</Text>
            </View>
          )}
        </View>
      </View>

      {/* ─── Stats Row ─── */}
      <View style={styles.statsRow}>
        <View style={[styles.statCard, styles.statCardTotal]}>
          <Text style={styles.statLabel}>TOTAL</Text>
          <Text style={[styles.statValue, styles.statValueTotal]}>{stats.total}</Text>
        </View>
        <View style={[styles.statCard, styles.statCardOverdue]}>
          <Text style={styles.statLabel}>OVERDUE</Text>
          <Text style={[styles.statValue, styles.statValueOverdue]}>{stats.overdue}</Text>
        </View>
        <View style={[styles.statCard, styles.statCardDone]}>
          <Text style={styles.statLabel}>DONE</Text>
          <Text style={[styles.statValue, styles.statValueDone]}>{stats.done}</Text>
        </View>
      </View>

      {/* ─── Filter Chips ─── */}
      <View style={styles.chipsWrap}>
        <ChipGroup>
          {FILTER_CHIPS.map((f) => (
            <Chip
              key={f.key}
              label={f.label}
              active={filter === f.key}
              onPress={() => setFilter(f.key)}
            />
          ))}
        </ChipGroup>
      </View>

      {/* ─── FAB ─── */}
      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        onPress={() => setShowCreate(true)}
      >
        <Icon name="plus" size={28} color={theme.colors.onPrimary} stroke={2} />
      </Pressable>

      {/* ─── CreateTaskModal ─── */}
      <CreateTaskModal
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={() => {
          setShowCreate(false);
          load();
        }}
        defaultAssignee={employeeId ? String(employeeId) : undefined}
      />

      {/* ─── Task List ─── */}
      <ScrollView contentContainerStyle={styles.list}>
        {loading ? (
          <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 32 }} />
        ) : tasks.length === 0 ? (
          <EmptyState title={`No tasks${filter !== 'all' ? ` in "${filter}"` : ''}.`} />
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              currentUserName={currentUserName}
              currentUserId={employeeId}
              onPress={() => advance(task)}
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

/* ─── TaskCard component ─── */

function TaskCard({
  task,
  currentUserName,
  currentUserId,
  onPress,
}: {
  task: Task;
  currentUserName: string;
  currentUserId?: string;
  onPress: () => void;
}) {
  const { theme } = useUnistyles();
  const priority = task.priority ?? 'medium';
  const prioColor = PRIORITY_COLOR[priority] ?? PRIORITY_COLOR.medium;
  const statusColors = statusBadgeColors(task.status, theme);

  const assigneeName =
    task.assignee && task.assignee._id === currentUserId
      ? 'You'
      : task.assignee?.name ?? 'Unassigned';
  const initials = assigneeName === 'You'
    ? getInitials(currentUserName)
    : getInitials(assigneeName);

  // Progress simulation: use hours from task or derive from status
  const progressByStatus: Record<TaskStatus, number> = {
    backlog: 0,
    todo: 0,
    in_progress: 0.25,
    in_review: 0.5,
    done: 1,
    cancelled: 0,
  };
  const pct = progressByStatus[task.status] ?? 0;
  const totalHours = task.status === 'done' ? 2 : task.status === 'in_review' ? 3 : task.status === 'in_progress' ? 2 : 4;
  const doneHours = Math.round(pct * totalHours * 10) / 10;

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [pressed && styles.cardPressed]}>
      <View style={styles.card}>
        {/* Priority badge */}
        <View style={styles.prioRow}>
          <View style={[styles.prioDot, { backgroundColor: prioColor }]} />
          <Text style={[styles.prioText, { color: prioColor }]}>
            {PRIORITY_LABEL[priority] ?? 'Medium'}
          </Text>
        </View>

        {/* Title */}
        <Text style={styles.taskTitle} numberOfLines={2}>
          {task.title}
        </Text>

        {/* Project + due date */}
        <Text style={styles.taskMeta} numberOfLines={1}>
          {task.project ? `${task.project}` : ''}
          {task.project && task.dueDate ? ' · ' : ''}
          {task.dueDate ? formatDueDate(task.dueDate) : ''}
        </Text>

        {/* Assignee row */}
        <View style={styles.assigneeRow}>
          <View style={styles.assigneeLeft}>
            <View style={[styles.avatar, { backgroundColor: prioColor }]}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <Text style={styles.assigneeName}>{assigneeName}</Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              {
                borderColor: statusColors.border,
                backgroundColor: statusColors.bg,
              },
            ]}
          >
            <Text style={[styles.statusBadgeText, { color: statusColors.fg }]}>
              {STATUS_LABEL[task.status]}
            </Text>
          </View>
        </View>

        {/* Progress bar */}
        <View style={styles.progressRow}>
          <Text style={styles.progressHours}>
            {doneHours}h / {totalHours}h
          </Text>
          <View style={styles.progressBarBg}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${Math.round(pct * 100)}%`,
                  backgroundColor: pct >= 1 ? theme.colors.success : theme.colors.primary,
                },
              ]}
            />
          </View>
          <Text style={styles.progressPct}>{Math.round(pct * 100)}%</Text>
        </View>
      </View>
    </Pressable>
  );
}

/* ─── CreateTaskModal (unchanged) ─── */

const PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];

interface CreateTaskModalProps {
  visible: boolean;
  onClose: () => void;
  onCreated: () => void;
  defaultAssignee?: string;
}

function CreateTaskModal({ visible, onClose, onCreated, defaultAssignee }: CreateTaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [showDate, setShowDate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { theme } = useUnistyles();

  const reset = () => {
    setTitle('');
    setDescription('');
    setPriority('medium');
    setDueDate(null);
  };

  const onDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setShowDate(false);
    if (event.type === 'set' && selected) setDueDate(selected);
  };

  const submit = async () => {
    if (!title.trim()) {
      Alert.alert('Title required', 'Please enter a task title.');
      return;
    }
    setSubmitting(true);
    const { ok, body } = await createTask({
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      dueDate: dueDate ? dueDate.toISOString() : undefined,
      assignee: defaultAssignee,
    });
    setSubmitting(false);
    if (!ok) {
      Alert.alert('Failed', body?.message || 'Could not create task.');
      return;
    }
    reset();
    onCreated();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScrollView contentContainerStyle={modalStyles.scroll}>
        <Text style={modalStyles.title}>New Task</Text>

        <Text style={modalStyles.label}>Title</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="What needs doing?"
          placeholderTextColor={theme.colors.textSoft}
          style={modalStyles.input}
        />

        <Text style={modalStyles.label}>Description (optional)</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          multiline
          placeholder="Details"
          placeholderTextColor={theme.colors.textSoft}
          style={[modalStyles.input, modalStyles.multiline]}
        />

        <Text style={modalStyles.label}>Priority</Text>
        <ChipGroup>
          {PRIORITIES.map((p) => (
            <Chip key={p} label={p} active={priority === p} onPress={() => setPriority(p)} />
          ))}
        </ChipGroup>

        <Text style={modalStyles.label}>Due date (optional)</Text>
        <Pressable
          style={({ pressed }) => [modalStyles.dateBtn, pressed && modalStyles.dateBtnPressed]}
          onPress={() => setShowDate(true)}
        >
          <Text style={modalStyles.dateBtnText}>
            {dueDate ? dueDate.toISOString().slice(0, 10) : 'Select date'}
          </Text>
        </Pressable>
        {showDate && (
          <DateTimePicker
            value={dueDate || new Date()}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            onChange={onDateChange}
            minimumDate={new Date()}
          />
        )}

        <View style={modalStyles.actions}>
          <View style={modalStyles.btnWrap}>
            <NativeButton title="Cancel" onPress={onClose} disabled={submitting} />
          </View>
          <View style={modalStyles.btnWrap}>
            <NativeButton
              title={submitting ? 'Creating...' : 'Create'}
              onPress={submit}
              disabled={submitting}
            />
          </View>
        </View>
      </ScrollView>
    </Modal>
  );
}

/* ─── Modal styles ─── */

const modalStyles = StyleSheet.create((theme) => ({
  scroll: {
    padding: theme.spacing.lg,
    paddingTop: theme.spacing['3xl'],
    backgroundColor: theme.colors.bg,
    gap: theme.spacing.xs,
  },
  title: {
    fontSize: theme.typography.size['2xl'],
    fontWeight: '700',
    color: theme.colors.text,
    marginBottom: theme.spacing.md,
  },
  label: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.sm,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
    fontSize: theme.typography.size.lg,
    color: theme.colors.text,
  },
  multiline: {
    height: 96,
    paddingTop: theme.spacing.sm,
    textAlignVertical: 'top',
  },
  dateBtn: {
    height: 48,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.lg,
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
  },
  dateBtnPressed: {
    opacity: theme.opacity.pressed,
  },
  dateBtnText: {
    fontSize: theme.typography.size.lg,
    color: theme.colors.text,
  },
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    marginTop: theme.spacing.lg,
  },
  btnWrap: { flex: 1, height: 48 },
}));

/* ─── Main styles ─── */

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },

  /* Header */
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xs,
  },
  headerLeft: {
    gap: 2,
  },
  headerTitle: {
    fontSize: theme.typography.size['3xl'],
    fontWeight: theme.typography.weight.bold,
    letterSpacing: theme.typography.letterSpacing.tight,
    color: theme.colors.text,
  },
  headerSubtitle: {
    fontSize: theme.typography.size.base,
    color: theme.colors.textMuted,
  },
  headerBadges: {
    flexDirection: 'row',
    gap: theme.spacing.xs,
  },
  badgeEmp: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.border,
  },
  badgeEmpText: {
    fontSize: theme.typography.size.xs,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
  },
  badgeHr: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.primary,
  },
  badgeHrText: {
    fontSize: theme.typography.size.xs,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.onPrimary,
    letterSpacing: 0.5,
  },

  /* Stats Row */
  statsRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.lg,
    marginTop: theme.spacing.md,
  },
  statCard: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.md,
  },
  statCardTotal: {
    backgroundColor: theme.colors.primary50,
  },
  statCardOverdue: {
    backgroundColor: theme.colors.orange50,
  },
  statCardDone: {
    backgroundColor: theme.colors.success50,
  },
  statLabel: {
    fontSize: theme.typography.size.xs,
    fontWeight: theme.typography.weight.bold,
    letterSpacing: 0.5,
    color: theme.colors.textMuted,
  },
  statValue: {
    fontSize: theme.typography.size['2xl'],
    fontWeight: theme.typography.weight.bold,
    marginTop: 2,
    fontVariant: ['tabular-nums' as const],
  },
  statValueTotal: {
    color: theme.colors.primary,
  },
  statValueOverdue: {
    color: '#EF4444',
  },
  statValueDone: {
    color: theme.colors.success,
  },

  /* Filter chips */
  chipsWrap: {
    marginTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },

  /* FAB */
  fab: {
    position: 'absolute',
    bottom: theme.spacing.lg,
    right: theme.spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: theme.zIndex.dropdown,
    ...theme.shadow.primary,
  },
  fabPressed: {
    opacity: theme.opacity.pressed,
  },

  /* Task list */
  list: {
    padding: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
    paddingBottom: 80,
    gap: theme.spacing.md,
  },

  /* Task card */
  card: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.lg,
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.lg,
  },
  cardPressed: {
    opacity: theme.opacity.pressed,
  },

  /* Priority row */
  prioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: theme.spacing.xs,
  },
  prioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  prioText: {
    fontSize: theme.typography.size.sm,
    fontWeight: theme.typography.weight.semibold,
  },

  /* Task title */
  taskTitle: {
    fontSize: theme.typography.size.xl,
    fontWeight: theme.typography.weight.bold,
    color: theme.colors.text,
    marginBottom: 2,
  },

  /* Task meta: project + due */
  taskMeta: {
    fontSize: theme.typography.size.base,
    color: theme.colors.textMuted,
    marginBottom: theme.spacing.md,
  },

  /* Assignee row */
  assigneeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.sm,
  },
  assigneeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: theme.typography.size.xs,
    fontWeight: theme.typography.weight.bold,
    color: '#FFFFFF',
  },
  assigneeName: {
    fontSize: theme.typography.size.md,
    color: theme.colors.text,
  },

  /* Status badge */
  statusBadge: {
    borderWidth: 1,
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 3,
  },
  statusBadgeText: {
    fontSize: theme.typography.size.sm,
    fontWeight: theme.typography.weight.medium,
  },

  /* Progress bar */
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  progressHours: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
    fontVariant: ['tabular-nums' as const],
    minWidth: 60,
  },
  progressBarBg: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.bgAlt,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: 4,
    borderRadius: 2,
  },
  progressPct: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textMuted,
    fontVariant: ['tabular-nums' as const],
    minWidth: 32,
    textAlign: 'right',
  },
}));
