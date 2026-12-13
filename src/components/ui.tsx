import { useId, useRef, useState } from 'react';
import type { ComponentRef, ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput,
  View, useWindowDimensions,
} from 'react-native';
import type { PressableProps, StyleProp, TextInputProps, ViewStyle } from 'react-native';
import { colors } from '../theme';

type ScreenProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
};

export function Screen({ title, subtitle, action, children }: ScreenProps) {
  const { width } = useWindowDimensions();
  const compact = width < 640;

  return (
    <ScrollView style={styles.screen} keyboardShouldPersistTaps="handled">
      <View style={[styles.screenContent, compact ? styles.screenCompact : styles.screenWide]}>
        <View style={styles.screenHeader}>
          <View style={styles.screenHeading}>
            <Text accessibilityRole="header" aria-level={1} style={[styles.title, !compact && styles.titleWide]}>
              {title}
            </Text>
            {subtitle ? <Text style={styles.body}>{subtitle}</Text> : null}
          </View>
          {action ? <View style={styles.screenAction}>{action}</View> : null}
        </View>
        {children}
      </View>
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  testID?: string;
};

const buttonColors = {
  primary: { backgroundColor: colors.primary, borderColor: colors.primary, text: colors.surface },
  secondary: { backgroundColor: colors.primarySoft, borderColor: colors.border, text: colors.primary },
  danger: { backgroundColor: colors.danger, borderColor: colors.danger, text: colors.surface },
  ghost: { backgroundColor: 'transparent', borderColor: 'transparent', text: colors.primary },
};

export function Button({ label, onPress, variant = 'primary', disabled, loading, accessibilityLabel, testID }: ButtonProps) {
  const [focused, setFocused] = useState(false);
  const unavailable = Boolean(disabled || loading);
  const { text, ...palette } = buttonColors[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      aria-busy={Boolean(loading)}
      aria-disabled={unavailable}
      disabled={unavailable}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      testID={testID}
      style={({ pressed }) => [
        styles.button, palette, pressed && styles.pressed, unavailable && !loading && styles.disabled,
        focused && styles.buttonFocused,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={text} accessible={false} /> : null}
      <Text style={[styles.buttonLabel, { color: text }]}>{label}</Text>
    </Pressable>
  );
}

function FieldLabel({ label, id, required }: { label: string; id: string; required?: boolean }) {
  return (
    <Text nativeID={id} style={styles.label}>
      {label}
      {required ? <Text aria-hidden style={styles.required}> *</Text> : null}
    </Text>
  );
}

function FieldError({ error, id }: { error: string; id: string }) {
  return <Text nativeID={id} accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>;
}

type FieldProps = TextInputProps & { label: string; required?: boolean; error?: string };

export function Field({
  label, required, error, style, multiline, onFocus, onBlur,
  accessibilityLabel, accessibilityHint, nativeID, ...props
}: FieldProps) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  const webAccessibility = Platform.OS === 'web' ? {
    'aria-labelledby': accessibilityLabel || props['aria-label'] ? undefined : labelId,
    'aria-required': required || undefined,
    'aria-invalid': Boolean(error) || undefined,
    'aria-describedby': error ? errorId : undefined,
  } : {};
  const nativeHint = [accessibilityHint, required ? 'Campo obrigatório.' : undefined, error].filter(Boolean).join(' ');

  return (
    <View style={styles.field}>
      <FieldLabel label={label} id={labelId} required={required} />
      <TextInput
        {...props}
        {...webAccessibility}
        nativeID={nativeID ?? `${id}-input`}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityHint={Platform.OS === 'web' ? accessibilityHint : nativeHint || undefined}
        placeholderTextColor={props.placeholderTextColor ?? colors.muted}
        multiline={multiline}
        onFocus={(event) => { setFocused(true); onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); onBlur?.(event); }}
        style={[
          styles.input, multiline && styles.multiline, props.editable === false && styles.inputDisabled,
          focused && styles.inputFocused, error && styles.invalid, style,
        ]}
      />
      {error ? <FieldError error={error} id={errorId} /> : null}
    </View>
  );
}

type SelectProps<Value extends string | number> = {
  label: string;
  value: Value;
  options: readonly { label: string; value: Value }[];
  onChange: (value: Value) => void;
  required?: boolean;
  error?: string;
  disabled?: boolean;
};

export function Select<Value extends string | number>({
  label, value, options, onChange, required, error, disabled,
}: SelectProps<Value>) {
  const id = useId();
  const [focused, setFocused] = useState<Value | null>(null);
  const optionRefs = useRef(new Map<Value, ComponentRef<typeof Pressable>>());
  const selectedIndex = options.findIndex((option) => option.value === value);
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  const webAccessibility = Platform.OS === 'web' ? {
    'aria-labelledby': labelId,
    'aria-required': required || undefined,
    'aria-invalid': Boolean(error) || undefined,
    'aria-describedby': error ? errorId : undefined,
  } : {};
  const nativeHint = [required ? 'Seleção obrigatória.' : undefined, error].filter(Boolean).join(' ');

  return (
    <View style={styles.field}>
      <FieldLabel label={label} id={labelId} required={required} />
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        accessibilityHint={Platform.OS === 'web' ? undefined : nativeHint || undefined}
        {...webAccessibility}
        style={styles.wrap}
      >
        {options.map((option, index) => {
          const checked = index === selectedIndex;
          const select = () => { if (!checked) onChange(option.value); };
          const webKeyboard: Pick<PressableProps, 'tabIndex' | 'onKeyDown'> = Platform.OS === 'web' ? {
            tabIndex: disabled || index !== Math.max(selectedIndex, 0) ? -1 : 0,
            onKeyDown: (event) => {
              if (disabled) return;
              const key = 'key' in event && typeof event.key === 'string' ? event.key : event.nativeEvent.key;
              if (key === ' ') {
                event.preventDefault();
                select();
                return;
              }

              const forward = key === 'ArrowRight' || key === 'ArrowDown';
              const backward = key === 'ArrowLeft' || key === 'ArrowUp';
              if (!forward && !backward) return;

              event.preventDefault();
              const next = (index + (forward ? 1 : -1) + options.length) % options.length;
              const nextValue = options[next].value;
              optionRefs.current.get(nextValue)?.focus();
              if (nextValue !== value) onChange(nextValue);
            },
          } : {};

          return (
            <Pressable
              key={option.value}
              ref={(node) => {
                if (node) optionRefs.current.set(option.value, node);
                else optionRefs.current.delete(option.value);
              }}
              {...webKeyboard}
              onPress={select}
              onFocus={() => setFocused(option.value)}
              onBlur={() => setFocused(null)}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              aria-checked={checked}
              aria-disabled={disabled}
              style={({ pressed }) => [
                styles.option, checked && styles.optionChecked, error && styles.invalid,
                focused === option.value && styles.inputFocused, pressed && styles.pressed,
                disabled && styles.inputDisabled,
              ]}
            >
              <View style={[styles.radio, checked && styles.radioChecked]}>
                {checked ? <View style={styles.radioDot} /> : null}
              </View>
              <Text style={[styles.optionLabel, checked && styles.optionLabelChecked]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <FieldError error={error} id={errorId} /> : null}
    </View>
  );
}

type NoticeProps = {
  message: string;
  tone?: 'error' | 'success' | 'info';
  onRetry?: () => void;
};

const noticeColors = {
  error: { backgroundColor: colors.dangerSoft, text: colors.danger },
  success: { backgroundColor: colors.primarySoft, text: colors.success },
  info: { backgroundColor: '#eaf3f8', text: colors.info },
};

export function Notice({ message, tone = 'info', onRetry }: NoticeProps) {
  const { text, backgroundColor } = noticeColors[tone];

  return (
    <View style={[styles.notice, { backgroundColor, borderColor: text }]}>
      <Text
        role={tone === 'error' ? 'alert' : 'status'}
        accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
        style={[styles.noticeMessage, { color: text }]}
      >
        {message}
      </Text>
      {onRetry ? <Button label="Tentar novamente" variant="ghost" onPress={onRetry} /> : null}
    </View>
  );
}

type EmptyStateProps = { title: string; description?: string; onRetry?: () => void };

export function EmptyState({ title, description, onRetry }: EmptyStateProps) {
  return (
    <View style={styles.empty}>
      <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
      {description ? <Text style={[styles.body, styles.centered]}>{description}</Text> : null}
      {onRetry ? <Button label="Tentar novamente" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

type PaginationProps = {
  page: number;
  size: number;
  totalPages: number;
  totalElements: number;
  loading?: boolean;
  onPageChange: (page: number) => void;
  onSizeChange: (size: number) => void;
};

const pageSizes = [10, 20, 50, 100].map((value) => ({ value, label: String(value) }));

export function Pagination({ page, size, totalPages, totalElements, loading, onPageChange, onSizeChange }: PaginationProps) {
  const lastPage = Math.max(totalPages - 1, 0);
  const currentPage = Math.min(Math.max(page, 0), lastPage);

  return (
    <View style={styles.pagination}>
      <View style={styles.paginationControls}>
        <Text accessibilityLiveRegion="polite" style={styles.body}>
          {totalPages > 0 ? `Página ${currentPage + 1} de ${totalPages} · ` : ''}
          {totalElements} {totalElements === 1 ? 'resultado' : 'resultados'}
        </Text>
        <View style={styles.wrap}>
          <Button
            label="Anterior"
            variant="secondary"
            disabled={loading || currentPage === 0}
            onPress={() => onPageChange(currentPage - 1)}
          />
          <Button
            label="Próxima"
            variant="secondary"
            disabled={loading || currentPage >= lastPage}
            onPress={() => onPageChange(currentPage + 1)}
          />
        </View>
      </View>
      <Select label="Itens por página" value={size} options={pageSizes} onChange={onSizeChange} disabled={loading} />
    </View>
  );
}

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: (reason?: string) => void;
  onCancel: () => void;
  reasonRequired?: boolean;
};

export function ConfirmDialog({ visible, ...props }: ConfirmDialogProps) {
  return visible ? <OpenConfirmDialog {...props} /> : null;
}

function OpenConfirmDialog({
  title, message, confirmLabel = 'Confirmar', destructive, loading, onConfirm, onCancel, reasonRequired,
}: Omit<ConfirmDialogProps, 'visible'>) {
  const id = useId();
  const [reason, setReason] = useState('');
  const trimmedReason = reason.trim();
  const titleId = `${id}-title`;
  const messageId = `${id}-message`;
  const webAccessibility = Platform.OS === 'web' ? {
    'aria-labelledby': titleId,
    'aria-describedby': message ? messageId : undefined,
  } : {};
  const cancel = () => { if (!loading) onCancel(); };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={cancel} {...webAccessibility}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={styles.dialogScroll} keyboardShouldPersistTaps="handled">
          <Card style={styles.dialog}>
            <Text nativeID={titleId} accessibilityRole="header" style={styles.heading}>{title}</Text>
            {message ? <Text nativeID={messageId} style={styles.body}>{message}</Text> : null}
            {reasonRequired ? (
              <Field label="Motivo" required multiline value={reason} onChangeText={setReason} editable={!loading} />
            ) : null}
            <View style={styles.dialogActions}>
              <Button label="Cancelar" onPress={cancel} variant="ghost" disabled={loading} />
              <Button
                label={confirmLabel}
                onPress={() => {
                  if (!loading && (!reasonRequired || trimmedReason)) onConfirm(trimmedReason || undefined);
                }}
                variant={destructive ? 'danger' : 'primary'}
                loading={loading}
                disabled={reasonRequired && !trimmedReason}
              />
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  screenContent: { width: '100%', maxWidth: 1120, alignSelf: 'center', gap: 24, paddingBottom: 40 },
  screenCompact: { paddingHorizontal: 16, paddingTop: 24 },
  screenWide: { paddingHorizontal: 32, paddingTop: 36 },
  screenHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  screenHeading: { flexGrow: 1, flexBasis: 240, gap: 8 },
  screenAction: { maxWidth: '100%' },
  title: { color: colors.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.6 },
  titleWide: { fontSize: 36 },
  heading: { color: colors.text, fontSize: 21, fontWeight: '700' },
  body: { color: colors.muted, fontSize: 15, lineHeight: 23 },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 20, gap: 14 },
  button: {
    minHeight: 44, maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1,
    borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  buttonFocused: { borderColor: colors.text, outlineColor: colors.text, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 },
  buttonLabel: { flexShrink: 1, textAlign: 'center', fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.76 },
  disabled: { opacity: 0.5 },
  field: { minWidth: 0, gap: 6 },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  required: { color: colors.danger },
  input: {
    width: '100%', minHeight: 44, paddingVertical: 9, paddingHorizontal: 12, borderWidth: 1,
    borderColor: '#83978a', borderRadius: 8, color: colors.text, backgroundColor: colors.surface, fontSize: 16,
  },
  inputDisabled: { backgroundColor: colors.background, color: colors.muted },
  inputFocused: { borderColor: colors.primary, outlineColor: colors.primary, outlineStyle: 'solid', outlineWidth: 1 },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  invalid: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    minHeight: 44, maxWidth: '100%', borderWidth: 1, borderColor: '#83978a', borderRadius: 9,
    backgroundColor: colors.surface, paddingHorizontal: 11, paddingVertical: 7,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  optionChecked: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  optionLabel: { color: colors.text, fontSize: 15, flexShrink: 1 },
  optionLabelChecked: { fontWeight: '700', color: colors.primary },
  radio: {
    height: 16, width: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.muted,
    alignItems: 'center', justifyContent: 'center',
  },
  radioChecked: { borderColor: colors.primary },
  radioDot: { height: 8, width: 8, borderRadius: 4, backgroundColor: colors.primary },
  notice: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', borderLeftWidth: 3,
    borderRadius: 8, paddingHorizontal: 14, paddingVertical: 12, gap: 8,
  },
  noticeMessage: { flexGrow: 1, flexBasis: 200, fontSize: 15, lineHeight: 22 },
  empty: {
    minHeight: 144, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 18,
    borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.background,
  },
  centered: { textAlign: 'center' },
  pagination: { gap: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.border },
  paginationControls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  backdrop: { flex: 1, backgroundColor: 'rgba(13, 26, 19, 0.58)' },
  dialogScroll: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  dialog: { width: '100%', maxWidth: 480, gap: 16 },
  dialogActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 },
});
