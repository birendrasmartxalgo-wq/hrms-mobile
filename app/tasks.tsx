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
import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { GlassContainer } from '../src/components/core/GlassContainer';
import { NativeButton } from '../src/components/core/NativeButton';
import { Icon } from '../src/components/core/Icon';
import { ChipGroup, Chip, EmptyState } from '../src/components/ui';
import type { AppTheme } from '../src/theme/tokens';
import { useAuthStore } from '../src/store/useAuthStore';
import {
  createTask,
  fetchMyTasks,
  updateTaskStatus,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../src/services/tasksApi';

const FILTERS: Array<{ key: TaskStatus | 'all'; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'todo', label: 'To Do' },
  { key: 'in_progress', label: 'Doing' },
  { key: 'in_review', label: 'Review' },
  { key: 'done', label: 'Done' },
];

function priorityColor(p: string, theme: AppTheme): string {
  const map: Record<string, string> = {
    urgent: theme.colors.danger,
    high: theme.colors.orange,
    medium: theme.colors.warn,
    low: theme.colors.textSoft,
  };
  return map[p] ?? theme.colors.textSoft;
}

const STATUS_LABEL: Record<TaskStatus, string> = {
  backlog: 'Backlog',
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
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

export default function TasksScreen() {
  const user = useAuthStore((s) => s.user);
  const employeeId = (user?.employee as any)?._id || user?.employee;
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<TaskStatus | 'all'>('all');
  const [showCreate, setShowCreate] = useState(false);
  const { theme } = useUnistyles();

  const load = useCallback(async () => {
    if (!employeeId) {
      setTasks([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await fetchMyTasks(
        typeof employeeId === 'string' ? employeeId : String(employeeId),
        filter === 'all' ? undefined : filter,
      );
      setTasks(list);
    } finally {
      setLoading(false);
    }
  }, [employeeId, filter]);

  useEffect(() => {
    load();
  }, [load]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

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

  return (
    <View style={styles.container}>
      <ChipGroup scrollable>
        {FILTERS.map((f) => (
          <Chip key={f.key} label={f.label} active={filter === f.key} onPress={() => setFilter(f.key)} />
        ))}
      </ChipGroup>

      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
        onPress={() => setShowCreate(true)}
      >
        <Icon name="plus" size={28} color={theme.colors.onPrimary} stroke={2} />
      </Pressable>

      <CreateTaskModal
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={() => {
          setShowCreate(false);
          load();
        }}
        defaultAssignee={employeeId ? String(employeeId) : undefined}
      />

      <ScrollView contentContainerStyle={styles.list}>
        {loading ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : tasks.length === 0 ? (
          <EmptyState title={`No tasks${filter !== 'all' ? ` in "${filter}"` : ''}.`} />
        ) : (
          tasks.map((task) => (
            <Pressable
              key={task._id}
              onPress={() => advance(task)}
              style={({ pressed }) => [pressed && styles.cardPressed]}
            >
              <GlassContainer style={styles.card}>
                <View style={styles.taskHeader}>
                  <Text style={styles.taskTitle} numberOfLines={2}>
                    {task.title}
                  </Text>
                  {task.priority && (
                    <View
                      style={[
                        styles.prioDot,
                        { backgroundColor: priorityColor(task.priority, theme) },
                      ]}
                    />
                  )}
                </View>
                {task.description ? (
                  <Text style={styles.taskDesc} numberOfLines={2}>
                    {task.description}
                  </Text>
                ) : null}
                <View style={styles.taskFooter}>
                  <Text style={styles.taskStatus}>{STATUS_LABEL[task.status]}</Text>
                  {task.dueDate && (
                    <Text style={styles.taskDue}>Due {task.dueDate.slice(0, 10)}</Text>
                  )}
                </View>
              </GlassContainer>
            </Pressable>
          ))
        )}
      </ScrollView>
    </View>
  );
}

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

const styles = StyleSheet.create((theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.bg },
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
  list: {
    padding: theme.spacing.lg,
    paddingTop: 0,
    gap: theme.spacing.md,
  },
  card: { padding: theme.spacing.lg },
  cardPressed: { opacity: theme.opacity.pressed },
  taskHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.sm,
  },
  taskTitle: {
    flex: 1,
    fontSize: theme.typography.size.lg,
    fontWeight: '600',
    color: theme.colors.text,
  },
  prioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 6,
  },
  taskDesc: {
    fontSize: theme.typography.size.md,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
  },
  taskFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.spacing.sm,
  },
  taskStatus: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.primary,
    fontWeight: '600',
  },
  taskDue: {
    fontSize: theme.typography.size.sm,
    color: theme.colors.textSoft,
  },
}));
